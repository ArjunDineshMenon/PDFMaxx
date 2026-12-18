import { describe, expect, it } from 'vitest';
import { normalizeStaticPath } from '@/lib/native-bridge';

describe('native-bridge static path normalization', () => {
  it('adds trailing slashes to internal Next.js static export routes', () => {
    expect(normalizeStaticPath('/')).toBe('/');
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
});
