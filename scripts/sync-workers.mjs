import { mkdirSync, copyFileSync, cpSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const workersDir = join(rootDir, 'public', 'workers');
const tesseractDir = join(workersDir, 'tesseract');

rmSync(workersDir, { recursive: true, force: true });
if (process.env.GITHUB_PAGES === 'true') {
  console.log('GITHUB_PAGES=true: skipped bundling PDF.js/Tesseract workers');
  process.exit(0);
}
mkdirSync(workersDir, { recursive: true });
mkdirSync(tesseractDir, { recursive: true });

// 1. Copy PDF.js worker, cmaps, and standard fonts for 100% offline rendering
const pdfDistDir = join(rootDir, 'node_modules', 'pdfjs-dist');
const pdfWorkerSrc = join(pdfDistDir, 'build', 'pdf.worker.min.mjs');
if (existsSync(pdfWorkerSrc)) {
  copyFileSync(pdfWorkerSrc, join(workersDir, 'pdf.worker.min.mjs'));
}
for (const sub of ['cmaps', 'standard_fonts']) {
  const src = join(pdfDistDir, sub);
  if (existsSync(src)) {
    cpSync(src, join(workersDir, sub), { recursive: true });
  }
}

// 2. Copy minimal universal Tesseract.js worker + LSTM WASM core
const tessWorkerSrc = join(rootDir, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
if (existsSync(tessWorkerSrc)) {
  copyFileSync(tessWorkerSrc, join(tesseractDir, 'worker.min.js'));
}
const tessCoreDir = join(rootDir, 'node_modules', 'tesseract.js-core');
for (const file of ['tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm']) {
  const src = join(tessCoreDir, file);
  if (existsSync(src)) {
    copyFileSync(src, join(tesseractDir, file));
  }
}
console.log('Synced local PDF.js (worker, cmaps, standard_fonts) and Tesseract.js workers');
