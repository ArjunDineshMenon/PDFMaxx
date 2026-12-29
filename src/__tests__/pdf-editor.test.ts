import { describe, expect, it } from 'vitest';
import { layoutText } from '@/lib/editor-text';
import { degrees, PDFDocument, PDFArray, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import {
  classifyPdfFont,
  computeSafeCanvasScale,
  createReplaceTextAnnotation,
  mergeRawTextItemsToBlocks,
  type RawTextItem,
} from '@/lib/pdf-editor';
import { generateSamplePdfBytes } from '@/lib/pdf-engine';
import { processToolOnFiles } from '@/lib/processor';
import { getToolById } from '@/lib/tools-config';
import type { UploadedFileItem } from '@/store/useAppStore';

describe('pdf-editor font classification', () => {
  it('detects Times/serif, Courier/mono, and Helvetica/sans with bold/italic flags', () => {
    expect(classifyPdfFont('ABCDEF+TimesNewRomanPS-BoldItalicMT')).toEqual({
      fontFamily: 'Times',
      bold: true,
      italic: true,
    });
    expect(classifyPdfFont('CourierNewPS-BoldMT')).toEqual({
      fontFamily: 'Courier',
      bold: true,
      italic: false,
    });
    expect(classifyPdfFont('g_d0_f1', 'monospace', 'Consolas-Italic')).toEqual({
      fontFamily: 'Courier',
      bold: false,
      italic: true,
    });
    expect(classifyPdfFont('g_d0_f2', 'serif', 'Georgia')).toEqual({
      fontFamily: 'Times',
      bold: false,
      italic: false,
    });
    expect(classifyPdfFont('Helvetica-Oblique')).toEqual({
      fontFamily: 'Helvetica',
      bold: false,
      italic: true,
    });
    expect(classifyPdfFont('ArialMT', 'sans-serif')).toEqual({
      fontFamily: 'Helvetica',
      bold: false,
      italic: false,
    });
  });
});

describe('pdf-editor safe canvas scaling', () => {
  it('caps backing-store pixel dimensions on mobile at high zoom and DPR', () => {
    const mobile = computeSafeCanvasScale(612, 792, 3.5, 4, true);
    expect(mobile.cssW).toBe(Math.round(612 * 3.5));
    expect(mobile.cssH).toBe(Math.round(792 * 3.5));
    expect(612 * mobile.renderScale).toBeLessThanOrEqual(4096.5);
    expect(792 * mobile.renderScale).toBeLessThanOrEqual(4096.5);
    expect(612 * mobile.renderScale * 792 * mobile.renderScale).toBeLessThanOrEqual(10_050_000);
  });

  it('keeps crisp scale for normal desktop zoom', () => {
    const desktop = computeSafeCanvasScale(612, 792, 1.25, 2, false);
    expect(desktop.cssW).toBe(765);
    expect(desktop.cssH).toBe(990);
    expect(desktop.renderScale).toBeCloseTo(2.5, 3);
  });
});

describe('pdf-editor small text preservation', () => {
  it('does not enlarge small text or merge it into neighboring larger lines', () => {
    const items: RawTextItem[] = [
      {
        text: 'Heading',
        x: 40,
        y: 88,
        baselineY: 100,
        w: 60,
        h: 16.5,
        fontSize: 14,
        fontFamily: 'Times',
        bold: true,
        italic: false,
      },
      {
        text: '1',
        x: 101,
        y: 94,
        baselineY: 98.5,
        w: 4,
        h: 6.5,
        fontSize: 5.5,
        fontFamily: 'Times',
        bold: false,
        italic: false,
      },
      {
        text: 'tiny',
        x: 40,
        y: 120,
        baselineY: 125,
        w: 14,
        h: 7,
        fontSize: 5.8,
        fontFamily: 'Courier',
        bold: false,
        italic: true,
      },
      {
        text: 'note',
        x: 56,
        y: 120,
        baselineY: 125,
        w: 14,
        h: 7,
        fontSize: 5.8,
        fontFamily: 'Courier',
        bold: false,
        italic: true,
      },
    ];

    const blocks = mergeRawTextItemsToBlocks(items, 1);
    expect(blocks).toHaveLength(3);

    const tinyNote = blocks.find((b) => b.text.includes('tiny'));
    expect(tinyNote).toBeDefined();
    expect(tinyNote?.text).toBe('tiny note');
    expect(tinyNote?.fontSize).toBeCloseTo(5.8, 1);
    expect(tinyNote?.fontFamily).toBe('Courier');
    expect(tinyNote?.italic).toBe(true);

    const footnote = blocks.find((b) => b.text === '1');
    expect(footnote).toBeDefined();
    expect(footnote?.fontSize).toBeCloseTo(5.5, 1);
  });

  it('creates a tightly sized replace-text annotation preserving font family, style, colors, and small size', () => {
    const ann = createReplaceTextAnnotation(
      {
        id: 'orig_1_0',
        baselineY: 125,
        x: 40,
        y: 120,
        w: 12,
        h: 7,
        fontSize: 5.5,
        fontFamily: 'Times',
        bold: true,
        italic: true,
        text: 'No.',
      },
      '#f8fafc',
      '#b91c1c',
      612,
      792
    );

    expect(ann.type).toBe('replace-text');
    expect(ann.fontSize).toBe(5.5);
    expect(ann.fontFamily).toBe('Times');
    expect(ann.bold).toBe(true);
    expect(ann.italic).toBe(true);
    expect(ann.bgColor).toBe('#F8FAFC');
    expect(ann.color).toBe('#B91C1C');
    // Must stay tightly fitted, NOT inflated to 70x20
    expect(ann.w!).toBeLessThan(25);
    expect(ann.h!).toBeLessThan(12);
  });
});

describe('edit-pdf visual annotation export', () => {
  it('exports replace-text (Times/Courier bold-italic + tiny font) and shapes cleanly', async () => {
    const sample = await generateSamplePdfBytes('appendix');
    const file: UploadedFileItem = {
      id: 'ed_test_1',
      name: 'edited.pdf',
      size: sample.bytes.length,
      type: 'application/pdf',
      ext: 'pdf',
      bytes: sample.bytes,
      pageCount: sample.pageCount,
      extractedText: sample.extractedText,
      pagesData: [],
      tables: [],
      pagesMeta: Array.from({ length: sample.pageCount }, (_, i) => ({
        num: i + 1,
        rotation: 0,
        deleted: false,
      })),
    };

    const res = await processToolOnFiles(getToolById('edit-pdf')!, [file], {
      options: {},
      signatureDataUrl: null,
      formFields: [],
      visualEdits: {
        [file.id]: {
          1: [
            {
              id: 'a1',
              type: 'replace-text',
              x: 40,
              y: 120,
              w: 22,
              h: 9,
              bgColor: '#FFFFFF',
              text: 'No.',
              fontFamily: 'Times',
              fontSize: 5.5,
              bold: true,
              italic: true,
              color: '#B91C1C',
            },
            {
              id: 'a2',
              type: 'text',
              x: 100,
              y: 200,
              w: 140,
              h: 24,
              text: 'Courier Bold Italic',
              fontFamily: 'Courier',
              fontSize: 10,
              bold: true,
              italic: true,
              color: '#0F172A',
            },
            {
              id: 'a3',
              type: 'rect',
              x: 50,
              y: 300,
              w: 100,
              h: 50,
              color: '#7C3AED',
              fillColor: '#FEF08A',
              strokeWidth: 2,
            },
          ],
        },
      },
    });

    expect(res.ext).toBe('pdf');
    const outDoc = await PDFDocument.load(res.bytes);
    expect(outDoc.getPageCount()).toBe(sample.pageCount);
  });
});

describe('Visual Studio layout and saved PDF contents', () => {
  it('wraps words, long tokens and explicit newlines in document units', () => {
    const ann = { id: '1', type: 'text', w: 6, text: 'one two\n\nabcdef' };
    expect(layoutText(ann, text => text.length)).toEqual(['one', 'two', '', 'abcde', 'f']);
  });

  it('limits the backing canvas even for very large engineering sheets', () => {
    const { renderScale } = computeSafeCanvasScale(50000, 30000, 3, 3, true);
    expect(50000 * renderScale).toBeLessThanOrEqual(4096);
  });

  async function exportContent(annotations: unknown[], banner = false) {
    const source = await PDFDocument.create();
    const page = source.addPage([400, 600]);
    page.setCropBox(10, 20, 350, 500);
    page.setRotation(degrees(90));
    const bytes = await source.save();
    const file: UploadedFileItem = {
      name: 'test.pdf', id: 'test', ext: 'pdf', type: 'application/pdf', bytes, size: bytes.length,
      pageCount: 1, extractedText: '', pagesData: [], tables: [],
      pagesMeta: [{ num: 1, deleted: false, rotation: 0 }],
    };
    const result = await processToolOnFiles(getToolById('edit-pdf')!, [file], {
      options: { editUseFallback: banner }, signatureDataUrl: null, formFields: [],
      visualEdits: { test: { 1: annotations } },
    });
    const doc = await PDFDocument.load(result.bytes);
    const contents = doc.getPage(0).node.Contents();
    const streams = contents instanceof PDFArray ? contents.asArray() : [contents];
    return streams.map(ref => {
      const stream = doc.context.lookup(ref);
      return stream instanceof PDFRawStream
        ? new TextDecoder().decode(decodePDFRawStream(stream).decode()) : '';
    }).join('\n');
  }

  it('adds the quick banner only when explicitly requested', async () => {
    expect(await exportContent([])).not.toContain('Tj');
    expect(await exportContent([], true)).toContain('415050524F564544');
  });

  it('keeps the source mask in place and encodes accented text on cropped rotated pages', async () => {
    const content = await exportContent([{
      type: 'replace-text', mask: { x: 15, y: 30, w: 100, h: 20 },
      x: 90, y: 100, w: 80, h: 20, text: 'Caf\u00e9', fontSize: 10,
    }]);
    expect(content).toContain('0 1 -1 0 360 20 cm');
    expect(content).toContain('1 0 0 1 15 300 cm');
    expect(content).toContain('91 241.4 Tm');
    expect(content).toContain('<436166E9> Tj');
  });
});
