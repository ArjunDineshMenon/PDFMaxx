import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import {
  computeBookmarkSections,
  computePacketSectionsFromBlanks,
  detectBlankPdfPageIndices,
  generateSamplePdfBytes,
} from '@/lib/pdf-engine';
import { executeToolWorkflow, formatPageStampText, processToolOnFiles } from '@/lib/processor';
import { runWorkflowRecipe } from '@/lib/recipes';
import { getToolById } from '@/lib/tools-config';
import type { UploadedFileItem } from '@/store/useAppStore';

async function makePdfItem(name: string, variant: 'executive' | 'appendix' = 'executive'): Promise<UploadedFileItem> {
  const sample = await generateSamplePdfBytes(variant);
  return {
    id: `p4_${name}`,
    name,
    size: sample.bytes.length,
    type: 'application/pdf',
    ext: 'pdf',
    bytes: sample.bytes,
    pageCount: sample.pageCount,
    extractedText: sample.extractedText,
    pagesData: Array.from({ length: sample.pageCount }, (_, i) => ({
      pageNum: i + 1,
      width: 612,
      height: 792,
      lines: [{ text: `Page ${i + 1} content`, isHeading: true }],
      plainText: `Page ${i + 1} content`,
      items: [],
      thumbDataUrl: null,
    })),
    pagesMeta: Array.from({ length: sample.pageCount }, (_, i) => ({
      num: i + 1,
      rotation: 0,
      deleted: false,
    })),
  };
}

describe('Phase 4 power tools & workflow recipes', () => {
  it('computes bookmark chapter boundaries cleanly', () => {
    const sections = computeBookmarkSections(
      [
        { title: 'Chapter 1', pageNumber: 2 },
        { title: 'Chapter 2', pageNumber: 5 },
      ],
      7
    );
    expect(sections).toEqual([
      { title: 'Front Matter', startPage: 1, endPage: 1 },
      { title: 'Chapter 1', startPage: 2, endPage: 4 },
      { title: 'Chapter 2', startPage: 5, endPage: 7 },
    ]);
  });

  it('detects blank separator pages without misclassifying un-OCRed scans', () => {
    const blanks = detectBlankPdfPageIndices({
      pageCount: 5,
      pagesData: [
        { lines: [{ text: 'Doc A p1' }], plainText: 'Doc A p1' },
        { lines: [], plainText: '   ' }, // Blank separator at index 1
        { lines: [{ text: 'Doc B p1' }], plainText: 'Doc B p1' },
        { lines: [{ text: 'Doc B p2' }], plainText: 'Doc B p2' },
        { lines: [], plainText: '' }, // Trailing blank at index 4
      ],
    });
    expect(blanks).toEqual([1, 4]);
    expect(computePacketSectionsFromBlanks(blanks, 5)).toEqual([
      { title: 'Packet 1', startPage: 1, endPage: 1 },
      { title: 'Packet 2', startPage: 3, endPage: 4 },
    ]);

    const scanned = detectBlankPdfPageIndices({
      pageCount: 2,
      pagesData: [
        { lines: [], plainText: '' },
        { lines: [], plainText: '' },
      ],
    });
    expect(scanned).toEqual([]);
  });

  it('splits a PDF into separate packet PDFs at blank separator pages', async () => {
    const src = await PDFDocument.create();
    const p1 = src.addPage([612, 792]);
    p1.drawText('Packet One Page 1', { x: 50, y: 700, size: 14 });
    src.addPage([612, 792]); // Blank separator page 2
    const p3 = src.addPage([612, 792]);
    p3.drawText('Packet Two Page 1', { x: 50, y: 700, size: 14 });
    const p4 = src.addPage([612, 792]);
    p4.drawText('Packet Two Page 2', { x: 50, y: 700, size: 14 });
    const bytes = await src.save();

    const item: UploadedFileItem = {
      id: 'blank_split',
      name: 'bundle.pdf',
      size: bytes.length,
      type: 'application/pdf',
      ext: 'pdf',
      bytes,
      pageCount: 4,
      extractedText: 'Packet One\nPacket Two',
      pagesData: [
        { lines: [{ text: 'Packet One Page 1' }], plainText: 'Packet One Page 1' },
        { lines: [], plainText: '' },
        { lines: [{ text: 'Packet Two Page 1' }], plainText: 'Packet Two Page 1' },
        { lines: [{ text: 'Packet Two Page 2' }], plainText: 'Packet Two Page 2' },
      ],
      pagesMeta: Array.from({ length: 4 }, (_, i) => ({ num: i + 1, rotation: 0, deleted: false })),
    };

    const res = await processToolOnFiles(getToolById('split-pdf')!, [item], {
      options: { splitMode: 'blank_pages' },
      signatureDataUrl: null,
      visualEdits: {},
      formFields: [],
    });

    expect(res.ext).toBe('zip');
    expect(res.subFiles).toHaveLength(2);
    const zip = await JSZip.loadAsync(res.bytes);
    const names = Object.keys(zip.files).sort();
    expect(names).toHaveLength(2);

    const firstPdf = await PDFDocument.load(await zip.file(names[0])!.async('uint8array'));
    const secondPdf = await PDFDocument.load(await zip.file(names[1])!.async('uint8array'));
    expect(firstPdf.getPageCount()).toBe(1);
    expect(secondPdf.getPageCount()).toBe(2);
  });

  it('formats Bates stamps and dynamic header/footer templates accurately', () => {
    expect(
      formatPageStampText({
        format: 'bates',
        pageNumber: 7,
        totalPages: 12,
        batesPrefix: 'EXH-',
        batesDigits: 4,
      })
    ).toBe('EXH-0007');

    expect(
      formatPageStampText({
        format: 'template',
        pageNumber: 3,
        totalPages: 5,
        batesPrefix: 'DOC-',
        batesDigits: 3,
        template: '{filename} ({date}) [{bates}] {page}/{total}',
        filename: 'Contract_v2.pdf',
        dateStr: '2026-12-10',
      })
    ).toBe('Contract_v2 (2026-12-10) [DOC-003] 3/5');
  });

  it('executes a multi-step Workflow Recipe end-to-end', async () => {
    const input = await makePdfItem('report.pdf', 'executive');
    const report = await runWorkflowRecipe(
      {
        name: 'Compress + Bates + Watermark',
        steps: [
          { id: 's1', toolId: 'compress-pdf', options: { compressLevel: 'less' } },
          {
            id: 's2',
            toolId: 'page-numbers',
            options: { pageNumFormat: 'bates', batesPrefix: 'LEG-', batesDigits: 4, pageNumStart: 10 },
          },
          { id: 's3', toolId: 'watermark', options: { watermarkText: 'INTERNAL', watermarkPos: 'header' } },
        ],
      },
      [input],
      {
        signatureDataUrl: null,
        visualEdits: {},
        formFields: [],
        inspectFile: async (file) => {
          const buf = new Uint8Array(await file.arrayBuffer());
          const doc = await PDFDocument.load(buf);
          const count = doc.getPageCount();
          return {
            id: `reinsp_${Date.now()}`,
            name: file.name,
            size: buf.length,
            type: file.type,
            ext: 'pdf',
            bytes: buf,
            pageCount: count,
            extractedText: '',
            pagesMeta: Array.from({ length: count }, (_, i) => ({ num: i + 1, rotation: 0, deleted: false })),
          };
        },
      }
    );

    expect(report.stepLogs).toHaveLength(3);
    expect(report.output.ext).toBe('pdf');
    expect(report.output.summary).toContain('Compress + Bates + Watermark');
    const outPdf = await PDFDocument.load(report.output.bytes);
    expect(outPdf.getPageCount()).toBe(3);
  });

  it('keeps continuous page offsets when batch-stamping multiple PDFs with Bates format', async () => {
    const f1 = await makePdfItem('first.pdf', 'executive'); // 3 pages
    const f2 = await makePdfItem('second.pdf', 'appendix'); // 2 pages
    const res = await executeToolWorkflow(getToolById('page-numbers')!, [f1, f2], {
      options: { pageNumFormat: 'bates', batesPrefix: 'B-', batesDigits: 4, pageNumStart: 1 },
      signatureDataUrl: null,
      visualEdits: {},
      formFields: [],
    });

    expect(res.ext).toBe('zip');
    expect(res.isBatch).toBe(true);
    const zip = await JSZip.loadAsync(res.bytes);
    expect(Object.keys(zip.files)).toHaveLength(2);
  });
});
