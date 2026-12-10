'use client';

import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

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

export async function shareOutputFile(params: {
  filename: string;
  bytes: Uint8Array;
  mimeType: string;
  title?: string;
}): Promise<'capacitor' | 'webshare' | 'download'> {
  const { filename, bytes, mimeType, title = 'PDFMaxx Output' } = params;

  if (isNativeMobile()) {
    try {
      const writeRes = await Filesystem.writeFile({
        path: filename,
        data: uint8ToBase64(bytes),
        directory: Directory.Cache,
      });
      await Share.share({
        title,
        text: `Processed with PDFMaxx: ${filename}`,
        url: writeRes.uri,
        dialogTitle: `Share ${filename}`,
      });
      return 'capacitor';
    } catch (err) {
      console.warn('Capacitor share fallback:', err);
    }
  }

  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const file = new File([bytes.slice()], filename, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          text: `Processed with PDFMaxx: ${filename}`,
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
