import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { buildMinimalValidPdfBytes, formatBytes, generateSamplePdfBytes, getPdfDocumentInit } from '@/lib/pdf-engine';

describe('pdf-engine', () => {
  it('formats byte counts cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.5 MB');
  });

  it('builds a valid parseable fallback PDF from plain text lines', async () => {
    const bytes = buildMinimalValidPdfBytes(['Hello PDFMaxx', 'Second Page']);
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.endsWith('%%EOF')).toBe(true);

    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
  });

  it('generates multi-page executive and appendix sample PDFs via pdf-lib', async () => {
    const exec = await generateSamplePdfBytes('executive');
    expect(exec.pageCount).toBe(3);
    expect(exec.bytes.length).toBeGreaterThan(1000);
    const doc = await PDFDocument.load(exec.bytes);
    expect(doc.getPageCount()).toBe(3);

    const app = await generateSamplePdfBytes('appendix');
    expect(app.pageCount).toBe(2);
  });

  it('builds local cMapUrl and standardFontDataUrl without external CDNs', () => {
    const init = getPdfDocumentInit(new Uint8Array([1, 2, 3]));
    expect(init.cMapUrl).toContain('/workers/cmaps/');
    expect(init.standardFontDataUrl).toContain('/workers/standard_fonts/');
    expect(init.cMapUrl.startsWith('http')).toBe(false);
  });
});
