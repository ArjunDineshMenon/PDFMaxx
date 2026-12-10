import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { generateSamplePdfBytes } from '@/lib/pdf-engine';
import { processToolOnFiles, type ProcessContext } from '@/lib/processor';
import { getToolById } from '@/lib/tools-config';
import type { UploadedFileItem } from '@/store/useAppStore';

async function createTestFileItem(name: string, variant: 'executive' | 'appendix' = 'executive'): Promise<UploadedFileItem> {
  const sample = await generateSamplePdfBytes(variant);
  return {
    id: `test_${name}`,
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
      lines: [
        { text: `Section ${i + 1} Overview`, isHeading: true, fontSize: 14 },
        { text: `Detailed operations report line on page ${i + 1} with metrics and summary data.` },
      ],
      plainText: `Section ${i + 1} Overview\nDetailed operations report line on page ${i + 1} with metrics and summary data.`,
      items: [],
      thumbDataUrl: null,
    })),
    tables: sample.tables,
    pagesMeta: Array.from({ length: sample.pageCount }, (_, i) => ({
      num: i + 1,
      rotation: 0,
      deleted: false,
    })),
  };
}

function makeCtx(overrides: Partial<ProcessContext> = {}): ProcessContext {
  return {
    options: {},
    signatureDataUrl: null,
    visualEdits: {},
    formFields: [],
    ...overrides,
  };
}

describe('processor core workflows', () => {
  it('merges multiple PDFs preserving all pages', async () => {
    const f1 = await createTestFileItem('a.pdf', 'executive');
    const f2 = await createTestFileItem('b.pdf', 'appendix');
    const tool = getToolById('merge-pdf')!;
    const res = await processToolOnFiles(tool, [f1, f2], makeCtx({ options: { mergeTitle: 'MergedTest' } }));

    expect(res.ext).toBe('pdf');
    expect(res.filename).toBe('MergedTest.pdf');
    const merged = await PDFDocument.load(res.bytes);
    expect(merged.getPageCount()).toBe(5);
  });

  it('splits a PDF by range and into a ZIP archive of individual pages', async () => {
    const f1 = await createTestFileItem('split_src.pdf', 'executive');
    const tool = getToolById('split-pdf')!;

    const rangeRes = await processToolOnFiles(tool, [f1], makeCtx({ options: { splitMode: 'range', splitRange: '1-2' } }));
    const rangeDoc = await PDFDocument.load(rangeRes.bytes);
    expect(rangeDoc.getPageCount()).toBe(2);

    const zipRes = await processToolOnFiles(tool, [f1], makeCtx({ options: { splitMode: 'zip_all' } }));
    expect(zipRes.ext).toBe('zip');
    const zip = await JSZip.loadAsync(zipRes.bytes);
    expect(Object.keys(zip.files)).toHaveLength(3);
  });

  it('applies watermark, page numbers, and crop box to PDF pages', async () => {
    const f1 = await createTestFileItem('ops.pdf', 'appendix');

    const wmRes = await processToolOnFiles(
      getToolById('watermark')!,
      [f1],
      makeCtx({ options: { watermarkText: 'DRAFT', watermarkOpacity: 40, watermarkPos: 'diagonal', watermarkColor: '#E11D48' } })
    );
    expect((await PDFDocument.load(wmRes.bytes)).getPageCount()).toBe(2);

    const numRes = await processToolOnFiles(
      getToolById('page-numbers')!,
      [f1],
      makeCtx({ options: { pageNumStart: 5, pageNumFormat: 'simple', pageNumPos: 'bottom-right' } })
    );
    expect((await PDFDocument.load(numRes.bytes)).getPageCount()).toBe(2);

    const cropRes = await processToolOnFiles(
      getToolById('crop-pdf')!,
      [f1],
      makeCtx({ options: { cropTop: 30, cropBottom: 30, cropLeft: 20, cropRight: 20, cropScope: 'all' } })
    );
    const croppedDoc = await PDFDocument.load(cropRes.bytes);
    const { width, height } = croppedDoc.getPage(0).getSize();
    expect(width).toBeCloseTo(572, 1);
    expect(height).toBeCloseTo(732, 1);
  });

  it('converts PDF to Markdown with YAML frontmatter', async () => {
    const f1 = await createTestFileItem('notes.pdf', 'executive');
    const res = await processToolOnFiles(
      getToolById('pdf-to-markdown')!,
      [f1],
      makeCtx({ options: { mdFrontmatter: true } })
    );

    expect(res.ext).toBe('md');
    expect(res.mime).toBe('text/markdown');
    const md = new TextDecoder().decode(res.bytes);
    expect(md).toContain('title: "notes"');
    expect(md).toContain('# notes');
  });

  it('generates AI summary PDF and comparison report PDF', async () => {
    const f1 = await createTestFileItem('v1.pdf', 'executive');
    const f2 = await createTestFileItem('v2.pdf', 'appendix');

    const sumRes = await processToolOnFiles(getToolById('ai-summarizer')!, [f1], makeCtx());
    expect(sumRes.filename).toBe('v1_AI_Summary.pdf');
    expect((await PDFDocument.load(sumRes.bytes)).getPageCount()).toBeGreaterThanOrEqual(1);

    const cmpRes = await processToolOnFiles(getToolById('compare-pdf')!, [f1, f2], makeCtx());
    expect(cmpRes.filename).toBe('v1_comparison_report.pdf');
    expect(cmpRes.richText).toContain('SIDE-BY-SIDE DOCUMENT COMPARISON REPORT');
  });

  it('compresses a PDF cleanly under Target Size (< KB) when stream optimization meets target', async () => {
    const f1 = await createTestFileItem('target.pdf', 'executive');
    const res = await processToolOnFiles(
      getToolById('compress-pdf')!,
      [f1],
      makeCtx({ options: { compressLevel: 'target', compressTargetKb: 200 } })
    );

    expect(res.ext).toBe('pdf');
    expect(res.bytes.length).toBeLessThanOrEqual(200 * 1024);
    expect(res.summary).toContain('200 KB target');
    expect((await PDFDocument.load(res.bytes)).getPageCount()).toBe(3);
  });
});
