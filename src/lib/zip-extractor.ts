'use client';

import { getJSZip } from './libraries';

const ALL_SUPPORTED_EXTS = [
  'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv',
  'txt', 'md', 'markdown', 'html', 'htm', 'rtf',
  'jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'svg',
];

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ppt: 'application/vnd.ms-powerpoint',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  csv: 'text/csv',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  html: 'text/html',
  htm: 'text/html',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  bmp: 'image/bmp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

export function parseAllowedExtensions(accept: string): Set<string> | null {
  if (!accept || accept.trim() === '*/*') {
    return new Set(ALL_SUPPORTED_EXTS);
  }
  const exts = accept
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/^\./, ''))
    .filter(Boolean);
  return exts.length > 0 ? new Set(exts) : new Set(ALL_SUPPORTED_EXTS);
}

export async function extractSupportedFilesFromZip(
  zipFile: File,
  accept: string,
  maxFiles = 50
): Promise<File[]> {
  const JSZip = await getJSZip();
  const buf = await zipFile.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const allowed = parseAllowedExtensions(accept);
  const extracted: File[] = [];

  const keys = Object.keys(zip.files).sort();
  for (const key of keys) {
    if (extracted.length >= maxFiles) break;
    const entry = zip.files[key];
    if (entry.dir) continue;
    if (key.startsWith('__MACOSX/') || key.split('/').some((seg) => seg.startsWith('.'))) continue;

    const baseName = key.split('/').pop() || key;
    const ext = (baseName.split('.').pop() || '').toLowerCase();
    if (allowed && !allowed.has(ext)) continue;

    const bytes = await entry.async('uint8array');
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
    extracted.push(new File([bytes.slice()], baseName, { type: mime }));
  }

  return extracted;
}
