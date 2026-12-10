import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { extractSupportedFilesFromZip, parseAllowedExtensions } from '@/lib/zip-extractor';

describe('zip-extractor utilities', () => {
  it('parses accept strings into normalized extension sets', () => {
    const pdfOnly = parseAllowedExtensions('.pdf');
    expect(pdfOnly?.has('pdf')).toBe(true);
    expect(pdfOnly?.has('png')).toBe(false);

    const imgMime = parseAllowedExtensions('.jpg,.jpeg,.png,.webp');
    expect(imgMime?.has('png')).toBe(true);
    expect(imgMime?.has('jpg')).toBe(true);
    expect(imgMime?.has('webp')).toBe(true);
    expect(imgMime?.has('pdf')).toBe(false);

    const wildcard = parseAllowedExtensions('*/*');
    expect(wildcard?.has('pdf')).toBe(true);
    expect(wildcard?.has('png')).toBe(true);
    expect(wildcard?.has('docx')).toBe(true);
  });

  it('extracts only supported files from ZIP while skipping metadata and macOS artifacts', async () => {
    const zip = new JSZip();
    zip.file('doc1.pdf', new Uint8Array([37, 80, 68, 70]));
    zip.file('nested/doc2.PDF', new Uint8Array([37, 80, 68, 70, 45]));
    zip.file('photo.png', new Uint8Array([137, 80, 78, 71]));
    zip.file('__MACOSX/._doc1.pdf', new Uint8Array([1, 2, 3]));
    zip.file('.DS_Store', new Uint8Array([0]));
    zip.file('notes.txt', 'ignored for pdf-only tool');

    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    const zipFile = new File([new Uint8Array(zipBytes)], 'bundle.zip', { type: 'application/zip' });

    const extractedPdfs = await extractSupportedFilesFromZip(zipFile, '.pdf');
    expect(extractedPdfs.map((f) => f.name)).toEqual(['doc1.pdf', 'doc2.PDF']);
    expect(extractedPdfs[0].type).toBe('application/pdf');

    const extractedImages = await extractSupportedFilesFromZip(zipFile, '.jpg,.png,.webp');
    expect(extractedImages.map((f) => f.name)).toEqual(['photo.png']);
    expect(extractedImages[0].type).toBe('image/png');
  });

  it('respects maxFiles limit', async () => {
    const zip = new JSZip();
    zip.file('a.pdf', new Uint8Array([1]));
    zip.file('b.pdf', new Uint8Array([2]));
    zip.file('c.pdf', new Uint8Array([3]));

    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    const zipFile = new File([new Uint8Array(zipBytes)], 'many.zip', { type: 'application/zip' });

    const limited = await extractSupportedFilesFromZip(zipFile, '.pdf', 2);
    expect(limited).toHaveLength(2);
  });
});
