'use client';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function withBasePath(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_PATH}${normalized}`;
}

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

export async function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((mod) => {
      mod.GlobalWorkerOptions.workerSrc = withBasePath('/workers/pdf.worker.min.mjs');
      return mod;
    });
  }
  return pdfjsPromise;
}

export async function getPdfLib() {
  return import('pdf-lib');
}

export async function getJSZip() {
  const mod = await import('jszip');
  return mod.default || mod;
}

export async function getXLSX() {
  return import('xlsx');
}

export async function getPptxGenJS() {
  const mod = await import('pptxgenjs');
  return mod.default || mod;
}

export async function getDocxPreview() {
  return import('docx-preview');
}

export async function getTesseract() {
  return import('tesseract.js');
}

export function getTesseractWorkerOptions() {
  return {
    workerPath: withBasePath('/workers/tesseract/worker.min.js'),
    corePath: withBasePath('/workers/tesseract/tesseract-core-lstm.wasm.js'),
  };
}
