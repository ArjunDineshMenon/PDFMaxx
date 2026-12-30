import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  checkForAppUpdate,
  compareSemver,
  getAutoUpdateEnabled,
  getSkippedUpdateVersion,
  setAutoUpdateEnabled,
  setSkippedUpdateVersion,
  shouldThrottleBackgroundCheck,
} from '@/lib/updater';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
}

describe('updater version comparison and release checks', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('compares semantic versions accurately', () => {
    expect(compareSemver('2.0.1', '2.0.0')).toBe(1);
    expect(compareSemver('v2.1.0', '2.0.9')).toBe(1);
    expect(compareSemver('3.0.0', '2.99.99')).toBe(1);
    expect(compareSemver('2.0.0', 'v2.0.0')).toBe(0);
    expect(compareSemver('1.9.9', '2.0.0')).toBe(-1);
  });

  it('persists auto-check toggle, skipped version, and check throttle', () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', ls);

    expect(getAutoUpdateEnabled()).toBe(true);
    setAutoUpdateEnabled(false);
    expect(getAutoUpdateEnabled()).toBe(false);

    expect(getSkippedUpdateVersion()).toBeNull();
    setSkippedUpdateVersion('2.0.2');
    expect(getSkippedUpdateVersion()).toBe('2.0.2');
    setSkippedUpdateVersion(null);
    expect(getSkippedUpdateVersion()).toBeNull();

    expect(shouldThrottleBackgroundCheck(Date.now())).toBe(false);
  });

  it('detects newer tagged release from manifest and respects skipped versions', async () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          version: '2.1.0',
          tag: 'v2.1.0',
          notes: 'Auto-update support',
          androidUrl: 'https://github.com/ArjunDineshMenon/PDFMaxx/releases/download/v2.1.0/pdfmaxx.apk',
          windowsUrl: 'https://github.com/ArjunDineshMenon/PDFMaxx/releases/download/v2.1.0/pdfmaxx-setup.exe',
        }),
      })),
    );

    const found = await checkForAppUpdate({ force: true });
    expect(found).not.toBeNull();
    expect(found?.latestVersion).toBe('2.1.0');
    expect(found?.source).toBe('manifest');

    // Background check should throttle right after a check and also honor skip version
    expect(shouldThrottleBackgroundCheck(Date.now())).toBe(true);
    setSkippedUpdateVersion('2.1.0');
    ls.setItem('pdfmaxx_last_update_check_ts', '0');

    const skipped = await checkForAppUpdate({ force: false });
    expect(skipped).toBeNull();

    // Force check ignores skip preference
    const forced = await checkForAppUpdate({ force: true });
    expect(forced?.latestVersion).toBe('2.1.0');
  });

  it('parses CORS-safe GitHub Releases REST API response when direct manifest is unavailable', async () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).includes('api.github.com')) {
          return {
            ok: true,
            json: async () => ({
              tag_name: 'v2.2.0',
              body: 'CORS-safe release test',
              published_at: '2026-12-30T00:00:00Z',
              assets: [
                { name: 'pdfmaxx.apk', browser_download_url: 'https://github.com/ArjunDineshMenon/PDFMaxx/releases/download/v2.2.0/pdfmaxx.apk' },
                { name: 'pdfmaxx-setup.exe', browser_download_url: 'https://github.com/ArjunDineshMenon/PDFMaxx/releases/download/v2.2.0/pdfmaxx-setup.exe' },
              ],
            }),
          };
        }
        return { ok: false, json: async () => ({}) };
      }),
    );

    const found = await checkForAppUpdate({ force: true });
    expect(found?.latestVersion).toBe('2.2.0');
    expect(found?.androidUrl).toContain('v2.2.0/pdfmaxx.apk');
  });
});
