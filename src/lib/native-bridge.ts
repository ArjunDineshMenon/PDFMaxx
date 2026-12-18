'use client';

import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/** Return true when running inside the Tauri 2 desktop WebView shell. */
export function isTauriDesktop(): boolean {
  try {
    return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  } catch {
    return false;
  }
}

/** Ensure internal Next.js static-export paths include a trailing slash before query/hash. */
export function normalizeStaticPath(href: string): string {
  if (!href.startsWith('/')) return href;
  const match = href.match(/^([^?#]*)(.*)$/);
  if (!match) return href;
  const [, pathname, suffix] = match;
  if (!pathname || pathname === '/' || pathname.endsWith('/') || /\.[a-z0-9]+$/i.test(pathname)) {
    return href;
  }
  return `${pathname}/${suffix}`;
}

/** Navigate to an internal app route cleanly in both Web/Next.js and Tauri 2 static WebView. */
export function navigateApp(path: string, router?: { push: (url: string) => void }): void {
  const target = normalizeStaticPath(path);
  if (typeof window !== 'undefined' && isTauriDesktop()) {
    window.location.assign(target);
    return;
  }
  if (router) {
    router.push(target);
    return;
  }
  if (typeof window !== 'undefined') {
    window.location.assign(target);
  }
}

export function isNativeMobile(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function triggerLightHaptic(): Promise<void> {
  if (!isNativeMobile()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Non-fatal
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/** Open a native Tauri Save-As dialog and write output bytes directly to disk. */
export async function saveOutputFileWithDialog(params: {
  filename: string;
  bytes: Uint8Array;
}): Promise<'saved' | 'cancelled'> {
  const { filename, bytes } = params;
  const ext = filename.includes('.') ? filename.split('.').pop()?.toLowerCase() : undefined;
  const [{ save }, { writeFile }] = await Promise.all([
    import('@tauri-apps/plugin-dialog'),
    import('@tauri-apps/plugin-fs'),
  ]);

  const targetPath = await save({
    defaultPath: filename,
    filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined,
  });

  if (!targetPath) {
    return 'cancelled';
  }

  await writeFile(targetPath, bytes);
  return 'saved';
}

export async function shareOutputFile(params: {
  filename: string;
  bytes: Uint8Array;
  mimeType: string;
  title?: string;
}): Promise<'tauri' | 'capacitor' | 'webshare' | 'download' | 'cancelled'> {
  const { filename, bytes, mimeType, title = 'PDFMaxx Output' } = params;
  const safeFilename = filename.replace(/[\\/:*?"<>|]+/g, '_') || 'output.pdf';

  if (isTauriDesktop()) {
    const result = await saveOutputFileWithDialog({ filename: safeFilename, bytes });
    return result === 'saved' ? 'tauri' : 'cancelled';
  }

  if (isNativeMobile()) {
    try {
      const writeRes = await Filesystem.writeFile({
        path: safeFilename,
        data: uint8ToBase64(bytes),
        directory: Directory.Cache,
      });
      await Share.share({
        title,
        text: `Processed with PDFMaxx: ${safeFilename}`,
        url: writeRes.uri,
        dialogTitle: `Save or Share ${safeFilename}`,
      });
      return 'capacitor';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || /cancel/i.test(String((err as Error)?.message || ''))) {
        return 'cancelled';
      }
      console.warn('Capacitor share failed, trying documents save:', err);
      const docRes = await Filesystem.writeFile({
        path: `PDFMaxx/${safeFilename}`,
        data: uint8ToBase64(bytes),
        directory: Directory.Documents,
        recursive: true,
      });
      await Share.share({
        title,
        text: `Saved ${safeFilename}`,
        url: docRes.uri,
        dialogTitle: `Open ${safeFilename}`,
      });
      return 'capacitor';
    }
  }

  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const file = new File([bytes.slice()], safeFilename, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          text: `Processed with PDFMaxx: ${safeFilename}`,
          files: [file],
        });
        return 'webshare';
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        throw err;
      }
    }
  }

  return 'download';
}

/** Download or natively save/share output bytes across Web, Tauri 2 Desktop, and Capacitor Mobile. */
export async function downloadOrSaveOutputFile(params: {
  filename: string;
  bytes: Uint8Array;
  mimeType: string;
  blobUrl?: string;
  title?: string;
}): Promise<'tauri' | 'capacitor' | 'download' | 'cancelled'> {
  const { filename, bytes, mimeType, blobUrl, title = 'PDFMaxx Output' } = params;

  if (isTauriDesktop()) {
    const result = await saveOutputFileWithDialog({ filename, bytes });
    return result === 'saved' ? 'tauri' : 'cancelled';
  }

  if (isNativeMobile()) {
    const res = await shareOutputFile({ filename, bytes, mimeType, title });
    return res === 'cancelled' ? 'cancelled' : 'capacitor';
  }

  const ownedUrl = !blobUrl;
  const href = blobUrl || URL.createObjectURL(new Blob([bytes.slice()], { type: mimeType || 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (ownedUrl) {
    setTimeout(() => URL.revokeObjectURL(href), 5000);
  }
  return 'download';
}
