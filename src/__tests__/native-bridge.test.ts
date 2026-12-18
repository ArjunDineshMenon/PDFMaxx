import { describe, expect, it, vi } from 'vitest';
import { downloadOrSaveOutputFile, normalizeStaticPath } from '@/lib/native-bridge';

describe('native-bridge static path normalization', () => {
  it('adds trailing slashes to internal Next.js static export routes', () => {
    expect(normalizeStaticPath('/')).toBe('/');
    expect(normalizeStaticPath('/app')).toBe('/app/');
    expect(normalizeStaticPath('/privacy')).toBe('/privacy/');
    expect(normalizeStaticPath('/terms')).toBe('/terms/');
    expect(normalizeStaticPath('/tools/merge-pdf')).toBe('/tools/merge-pdf/');
    expect(normalizeStaticPath('/tools/split-pdf/?foo=bar#top')).toBe('/tools/split-pdf/?foo=bar#top');
    expect(normalizeStaticPath('/tools/split-pdf?foo=bar#top')).toBe('/tools/split-pdf/?foo=bar#top');
  });

  it('leaves file extensions and external URLs unchanged', () => {
    expect(normalizeStaticPath('/icons/icon-192.png')).toBe('/icons/icon-192.png');
    expect(normalizeStaticPath('https://rzp.io/l/test')).toBe('https://rzp.io/l/test');
  });

  it('downloads via anchor fallback in standard web environments', async () => {
    const click = vi.fn();
    const remove = vi.fn();
    const mockAnchor = { href: '', download: '', click, remove };
    const createElement = vi.fn(() => mockAnchor);
    const appendChild = vi.fn(() => mockAnchor);

    vi.stubGlobal('document', {
      createElement,
      body: { appendChild },
    });

    try {
      const outcome = await downloadOrSaveOutputFile({
        filename: 'test.pdf',
        bytes: new Uint8Array([1, 2, 3]),
        mimeType: 'application/pdf',
        blobUrl: 'blob:http://localhost/mock',
      });

      expect(outcome).toBe('download');
      expect(mockAnchor.download).toBe('test.pdf');
      expect(mockAnchor.href).toBe('blob:http://localhost/mock');
      expect(click).toHaveBeenCalledTimes(1);
      expect(remove).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
