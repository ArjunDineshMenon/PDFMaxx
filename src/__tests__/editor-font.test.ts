import { readFileSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import { expect, it } from 'vitest';
import { createReplaceTextAnnotation, extractClickableTextBlocks } from '@/lib/pdf-editor';
import { editorFontCss, sourceProgram } from '@/lib/editor-text';
import { processToolOnFiles } from '@/lib/processor';
import { getToolById } from '@/lib/tools-config';

it('retains an embedded subset through detection, editing and export', async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const source = await PDFDocument.create();
  source.registerFontkit(fontkit);
  const font = await source.embedFont(readFileSync('node_modules/pdfjs-dist/standard_fonts/LiberationSans-BoldItalic.ttf'), { subset: true });
  const page = source.addPage([400, 200]);
  page.drawText('Example', { font, x: 30, y: 140, size: 24 });
  page.drawText('Example', { font, x: 30, y: 70, size: 24 });
  const bytes = await source.save();
  const task = pdfjs.getDocument({ data: bytes.slice(), fontExtraProperties: true });
  const input = await (await task.promise).getPage(1);
  await input.getOperatorList();
  const viewport = input.getViewport({ scale: 1 });
  const blocks = await extractClickableTextBlocks(input, viewport, pdfjs);
  expect(await extractClickableTextBlocks(input, viewport, pdfjs)).toBe(blocks);
  const ann = createReplaceTextAnnotation(blocks[1], '#FFFFFF', '#000000', 400, 200);
  expect(ann).toMatchObject({ bold: true, italic: true });
  expect(sourceProgram(ann)?.length).toBeGreaterThan(0);
  expect(sourceProgram({ ...ann, italic: false })).toBeUndefined();
  expect(editorFontCss(ann)).toContain(ann.sourceFont!.loadedName);
  expect(sourceProgram({ ...ann, overrideFont: true })).toBeUndefined();
  await task.destroy();
  ann.text = 'Exam2le';
  ann.w = 200;
  const result = await processToolOnFiles(getToolById('edit-pdf')!, [{
    name: 'test.pdf', id: 'test', ext: 'pdf', type: 'application/pdf', bytes, size: bytes.length,
    pageCount: 1, extractedText: '', pagesData: [], tables: [],
    pagesMeta: [{ num: 1, deleted: false, rotation: 0 }],
  }], {
    options: {}, signatureDataUrl: null, formFields: [], visualEdits: { test: { 1: [ann] } },
  });
  const output = pdfjs.getDocument({ data: result.bytes.slice(), fontExtraProperties: true });
  const saved = await (await output.promise).getPage(1);
  await saved.getOperatorList();
  const items = (await saved.getTextContent()).items.filter(item => 'str' in item);
  expect(items.slice(-3).map(item => item.str)).toEqual(['Exam', '2', 'le']);
  expect(saved.commonObjs.get(items.at(-2)!.fontName).name).toContain('Helvetica-BoldOblique');
  for (const item of [items.at(-3)!, items.at(-1)!]) {
    expect(saved.commonObjs.get(item.fontName).name).toContain('LiberationSans-BoldItalic');
  }
  await output.destroy();
});
