'use client';

import { registerPlugin } from '@capacitor/core';
import { isNativeMobile, isTauriDesktop } from '@/lib/native-bridge';
import type { AvailableAppUpdate } from '@/store/useAppStore';

export const CURRENT_APP_VERSION = (process.env.NEXT_PUBLIC_APP_VERSION || '2.0.0').replace(/^v/i, '');
export const UPDATE_MANIFEST_URL =
  'https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest/download/version.json';
export const GITHUB_RELEASES_API_URL =
  'https://api.github.com/repos/ArjunDineshMenon/PDFMaxx/releases/latest';
export const FALLBACK_ANDROID_APK_URL =
  'https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest/download/pdfmaxx.apk';

const AUTO_UPDATE_KEY = 'pdfmaxx_auto_update_check';
const SKIP_VERSION_KEY = 'pdfmaxx_skip_update_version';
const LAST_CHECK_KEY = 'pdfmaxx_last_update_check_ts';
const CHECK_COOLDOWN_MS = 15 * 60 * 1000;

interface ReleaseManifest {
  version: string;
  tag?: string;
  androidVersionCode?: number;
  releasedAt?: string;
  windowsUrl?: string;
  windowsPortableUrl?: string;
  androidUrl?: string;
  notes?: string;
}

interface TauriUpdateLike {
  currentVersion: string;
  version: string;
  body?: string;
  date?: string;
  downloadAndInstall: (
    onEvent?: (event: { event: string; data?: { contentLength?: number; chunkLength?: number } }) => void,
  ) => Promise<void>;
  close?: () => Promise<void>;
}

interface AndroidAppUpdaterPlugin {
  downloadAndInstallApk: (opts: { url: string; version: string }) => Promise<{ started?: boolean; status?: string }>;
  getAppVersionCode: () => Promise<{ versionCode: number; versionName: string }>;
  fetchUpdateManifest: (opts: { url: string }) => Promise<ReleaseManifest>;
}

const AndroidAppUpdater = registerPlugin<AndroidAppUpdaterPlugin>('AppUpdater');

/** Compare two dot-separated semver strings (ignoring pre-release/build suffixes). Returns 1, 0, or -1. */
export function compareSemver(remote: string, current: string): number {
  const clean = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split(/[-+]/)[0]
      .split('.')
      .map((part) => {
        const n = Number.parseInt(part, 10);
        return Number.isFinite(n) && n >= 0 ? n : 0;
      });

  const a = clean(remote);
  const b = clean(current);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

export function getAutoUpdateEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = localStorage.getItem(AUTO_UPDATE_KEY);
    return val !== 'false';
  } catch {
    return true;
  }
}

export function setAutoUpdateEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTO_UPDATE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage error
  }
}

export function getSkippedUpdateVersion(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(SKIP_VERSION_KEY);
  } catch {
    return null;
  }
}

export function setSkippedUpdateVersion(version: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!version) localStorage.removeItem(SKIP_VERSION_KEY);
    else localStorage.setItem(SKIP_VERSION_KEY, version);
  } catch {
    // Ignore storage error
  }
}

export function shouldThrottleBackgroundCheck(now = Date.now()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(LAST_CHECK_KEY);
    const prev = raw ? Number(raw) : 0;
    return Number.isFinite(prev) && prev > 0 && now - prev < CHECK_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function recordLastCheckTimestamp(now = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_CHECK_KEY, String(now));
  } catch {
    // Ignore storage error
  }
}

async function fetchReleaseManifest(): Promise<ReleaseManifest | null> {
  // 1. On Capacitor Android, fetch natively via Java HttpURLConnection to bypass WebView CORS on GitHub redirects.
  if (isNativeMobile()) {
    try {
      const nativeManifest = await AndroidAppUpdater.fetchUpdateManifest({ url: UPDATE_MANIFEST_URL });
      if (nativeManifest?.version) return nativeManifest;
    } catch (err) {
      console.warn('Native Android manifest fetch failed, trying GitHub Releases API:', err);
    }
  }

  // 2. Try CORS-enabled GitHub Releases REST API (works from WebView, Tauri fallback, and browser).
  try {
    const apiRes = await fetch(GITHUB_RELEASES_API_URL, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (apiRes.ok) {
      const release = (await apiRes.json()) as {
        tag_name?: string;
        body?: string;
        published_at?: string;
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };
      if (release?.tag_name) {
        const version = release.tag_name.replace(/^v/i, '');
        const findAsset = (name: string) =>
          release.assets?.find((a) => (a.name || '').toLowerCase() === name.toLowerCase())?.browser_download_url;
        return {
          version,
          tag: release.tag_name,
          releasedAt: release.published_at,
          notes: release.body || `PDFMaxx ${release.tag_name} is available.`,
          androidUrl: findAsset('pdfmaxx.apk') || FALLBACK_ANDROID_APK_URL,
          windowsUrl: findAsset('pdfmaxx-setup.exe'),
          windowsPortableUrl: findAsset('pdfmaxx.exe'),
        };
      }
    }
  } catch {
    // Fall through to direct manifest fetch
  }

  // 3. Direct version.json fallback (e.g., same-origin or non-CORS environments / unit tests).
  const res = await fetch(UPDATE_MANIFEST_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const manifest = (await res.json()) as ReleaseManifest;
  return manifest?.version ? manifest : null;
}

/**
 * Checks GitHub Releases (`latest`) for a newer tagged PDFMaxx release.
 * Desktop uses Tauri's signed updater first; Android & fallback read native manifest / GitHub API.
 */
export async function checkForAppUpdate(options?: {
  force?: boolean;
}): Promise<AvailableAppUpdate | null> {
  const force = Boolean(options?.force);

  if (!force) {
    if (!getAutoUpdateEnabled()) return null;
    if (shouldThrottleBackgroundCheck()) return null;
  }

  if (isTauriDesktop()) {
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = (await check({ timeout: 10000 })) as TauriUpdateLike | null;
      recordLastCheckTimestamp();
      if (update && compareSemver(update.version, update.currentVersion || CURRENT_APP_VERSION) > 0) {
        if (!force && getSkippedUpdateVersion() === update.version) {
          await update.close?.().catch(() => {});
          return null;
        }
        return {
          source: 'tauri',
          currentVersion: update.currentVersion || CURRENT_APP_VERSION,
          latestVersion: update.version,
          notes: update.body || `PDFMaxx v${update.version} is ready to install.`,
          releasedAt: update.date,
          tauriUpdate: update,
        };
      }
      return null;
    } catch (err) {
      console.warn('Tauri updater check failed, falling back to release manifest:', err);
    }
  }

  const manifest = await fetchReleaseManifest();
  if (!manifest?.version) return null;
  recordLastCheckTimestamp();

  let localVersion = CURRENT_APP_VERSION;
  let androidBuildNewer = false;

  if (isNativeMobile()) {
    try {
      const nativeVer = await AndroidAppUpdater.getAppVersionCode();
      if (nativeVer?.versionName) localVersion = nativeVer.versionName;
      if (
        typeof manifest.androidVersionCode === 'number' &&
        typeof nativeVer?.versionCode === 'number' &&
        manifest.androidVersionCode > nativeVer.versionCode &&
        compareSemver(manifest.version, localVersion) >= 0
      ) {
        androidBuildNewer = true;
      }
    } catch {
      // Fallback to baked build version
    }
  }

  const hasNewerSemver = compareSemver(manifest.version, localVersion) > 0;
  if (!hasNewerSemver && !androidBuildNewer) {
    return null;
  }

  if (!force && getSkippedUpdateVersion() === manifest.version) {
    return null;
  }

  return {
    source: 'manifest',
    currentVersion: localVersion,
    latestVersion: manifest.version,
    notes: manifest.notes || `PDFMaxx v${manifest.version} is available.`,
    releasedAt: manifest.releasedAt,
    windowsUrl: manifest.windowsUrl,
    androidUrl: manifest.androidUrl || FALLBACK_ANDROID_APK_URL,
  };
}

/**
 * Installs an update automatically on Tauri Desktop or triggers Android's in-app APK updater.
 */
export async function installAppUpdate(
  update: AvailableAppUpdate,
  onProgress?: (pct: number | null, status: string) => void,
): Promise<'relaunching' | 'android_installer' | 'browser'> {
  if (update.source === 'tauri' && update.tauriUpdate) {
    const tauriUpd = update.tauriUpdate as TauriUpdateLike;
    let totalBytes = 0;
    let downloaded = 0;
    onProgress?.(0, `Downloading v${update.latestVersion}...`);

    await tauriUpd.downloadAndInstall((event) => {
      if (event.event === 'Started') {
        totalBytes = event.data?.contentLength || 0;
        downloaded = 0;
        onProgress?.(totalBytes > 0 ? 0 : null, `Downloading v${update.latestVersion}...`);
      } else if (event.event === 'Progress') {
        downloaded += event.data?.chunkLength || 0;
        const pct = totalBytes > 0 ? Math.min(99, Math.round((downloaded / totalBytes) * 100)) : null;
        onProgress?.(pct, `Downloading v${update.latestVersion}...`);
      } else if (event.event === 'Finished') {
        onProgress?.(100, 'Installing update and restarting...');
      }
    });

    const { relaunch } = await import('@tauri-apps/plugin-process');
    await relaunch();
    return 'relaunching';
  }

  if (isNativeMobile()) {
    const apkUrl = update.androidUrl || FALLBACK_ANDROID_APK_URL;
    onProgress?.(null, `Downloading PDFMaxx v${update.latestVersion} APK...`);
    try {
      await AndroidAppUpdater.downloadAndInstallApk({
        url: apkUrl,
        version: update.latestVersion,
      });
      return 'android_installer';
    } catch (err) {
      console.warn('Native APK installer fallback to browser:', err);
      window.open(apkUrl, '_blank', 'noopener,noreferrer');
      return 'browser';
    }
  }

  const url = update.windowsUrl || FALLBACK_ANDROID_APK_URL;
  window.open(url, '_blank', 'noopener,noreferrer');
  return 'browser';
}
