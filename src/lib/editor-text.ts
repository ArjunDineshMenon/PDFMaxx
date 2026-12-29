import type { PdfAnnotation } from './pdf-editor';

export function fontFamilyToCss(family?: string) {
  if (family === 'Times') return '"Times New Roman", Times, serif';
  if (family === 'Courier') return '"Courier New", Courier, monospace';
  return 'Helvetica, Arial, sans-serif';
}

function canvasFont(ann: PdfAnnotation) {
  return (ann.italic ? 'italic ' : '') + (ann.bold ? 'bold ' : '') +
    (ann.fontSize || 14) + 'px ' + fontFamilyToCss(ann.fontFamily);
}

let metrics: CanvasRenderingContext2D | null = null;

// Measure at document size so zoom and device pixel ratio cannot change line breaks.
export function layoutText(ann: PdfAnnotation, measure?: (text: string) => number): string[] {
  const paragraphs = (ann.text || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  if (!measure && typeof document !== 'undefined') {
    metrics ??= document.createElement('canvas').getContext('2d');
    const ctx = metrics;
    if (ctx) {
      ctx.font = canvasFont(ann);
      measure = text => ctx.measureText(text).width;
    }
  }
  if (!measure || !ann.w) return paragraphs;
  const width = Math.max(1, ann.w - 1);
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    let line = '';
    for (const token of paragraph.match(/\S+| +/g) || []) {
      if (measure(line + token) <= width) {
        line += token;
        continue;
      }
      if (line) {
        lines.push(line.trimEnd());
        line = '';
      }
      if (!token.trim()) continue;
      for (const char of token) {
        if (line && measure(line + char) > width) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Standard PDF fonts cannot encode every script. Preserve the browser's
// shaping and fallback fonts as a transparent image for unsupported lines.
export function renderTextLine(ann: PdfAnnotation, text: string) {
  if (typeof document === 'undefined') throw new Error('This text requires browser font rendering.');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not render text for PDF export.');
  ctx.font = canvasFont(ann);
  const size = ann.fontSize || 14;
  const width = Math.ceil(ctx.measureText(text).width) + 2;
  const height = Math.ceil(size * 1.6);
  const scale = Math.min(4, 4096 / width);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  ctx.font = canvasFont(ann);
  ctx.fillStyle = ann.color || '#1E293B';
  ctx.fillText(text, 1, size * 1.1);
  return { png: canvas.toDataURL('image/png'), width, height };
}
