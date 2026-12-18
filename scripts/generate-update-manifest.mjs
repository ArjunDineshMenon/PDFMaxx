import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { version: string };
const rawTag = process.env.RELEASE_TAG || `v${pkg.version}`;
const version = (process.env.APP_VERSION || rawTag).replace(/^v/i, '');
const pubDate = new Date().toISOString();
const androidVersionCode = Number(process.env.PDFMAXX_VERSION_CODE || '1') || 1;
const baseDownloadUrl = `https://github.com/ArjunDineshMenon/PDFMaxx/releases/download/${rawTag}`;

const notes =
  process.env.RELEASE_NOTES ||
  `PDFMaxx ${rawTag} — Includes offline tool updates, fixes, and security improvements.`;

const versionManifest = {
  version,
  tag: rawTag,
  androidVersionCode,
  releasedAt: pubDate,
  windowsUrl: `${baseDownloadUrl}/pdfmaxx-setup.exe`,
  windowsPortableUrl: `${baseDownloadUrl}/pdfmaxx.exe`,
  androidUrl: `${baseDownloadUrl}/pdfmaxx.apk`,
  notes,
};

writeFileSync(join(process.cwd(), 'version.json'), JSON.stringify(versionManifest, null, 2) + '\n', 'utf8');
console.log(`Generated version.json for ${rawTag} (${version})`);

const sigPath = join(process.cwd(), 'pdfmaxx-setup.exe.sig');
if (existsSync(sigPath)) {
  const signature = readFileSync(sigPath, 'utf8').trim();
  const tauriLatest = {
    version,
    notes,
    pub_date: pubDate,
    platforms: {
      'windows-x86_64': {
        signature,
        url: `${baseDownloadUrl}/pdfmaxx-setup.exe`,
      },
    },
  };
  writeFileSync(join(process.cwd(), 'latest.json'), JSON.stringify(tauriLatest, null, 2) + '\n', 'utf8');
  console.log(`Generated latest.json for Tauri updater (${rawTag})`);
}
