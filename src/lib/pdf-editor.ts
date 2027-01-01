/**
 * PDFMaxx — Visual "Click-to-Edit" PDF Studio (Canva-style)
 * Supports click-to-edit existing text with accurate font/size/color detection,
 * new text boxes, images (including WebP conversion), freehand ink, highlights,
 * underlines/strikethroughs, shapes, checkmarks, stamps, undo/redo,
 * smooth pinch-to-zoom & pan on mobile, and Ctrl+Wheel zoom on desktop.
 */
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy, PageViewport, RenderTask } from 'pdfjs-dist';
import { activeSource, editorFontCss, hasFontProgram, layoutText, rememberFont, sourceProgram, type SourceFont } from './editor-text';
import { getPdfJs } from './libraries';
import { getPdfDocumentInit } from './pdf-engine';
import { useAppStore, type UploadedFileItem } from '@/store/useAppStore';

export type EditorTool =
  | 'select'
  | 'edit-text'
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strike'
  | 'draw'
  | 'rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'check'
  | 'cross'
  | 'whiteout'
  | 'image';

export type PdfFontFamily = 'Helvetica' | 'Times' | 'Courier';

export interface PdfPoint {
  x: number;
  y: number;
}

export interface PdfAnnotation {
  id: string;
  type: string;
  origId?: string;
  sourceFont?: SourceFont;
  overrideFont?: boolean;
  mask?: Readonly<{ x: number; y: number; w: number; h: number }>;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  points?: PdfPoint[];
  text?: string;
  fontFamily?: PdfFontFamily | string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  fillColor?: string;
  bgColor?: string;
  strokeWidth?: number;
  opacity?: number;
  dataUrl?: string;
}

export interface TextBlock {
  id: string;
  baselineY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
  sourceFont?: SourceFont;
  fontFamily: PdfFontFamily;
  bold: boolean;
  italic: boolean;
  text: string;
}

export interface RawTextItem {
  text: string;
  x: number;
  y: number;
  baselineY: number;
  w: number;
  h: number;
  fontSize: number;
  sourceFont?: SourceFont;
  fontFamily: PdfFontFamily;
  bold: boolean;
  italic: boolean;
}

export interface EditorCallbacks {
  onApplyAndExport?: ((file: UploadedFileItem) => Promise<void> | void) | null;
}

interface EditorStyle {
  fontFamily: PdfFontFamily;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
}

interface PinchState {
  active: boolean;
  startDist: number;
  startZoom: number;
  targetZoom: number;
  startMidContentX: number;
  startMidContentY: number;
  startScrollLeft: number;
  startScrollTop: number;
  lastMidClientX: number;
  lastMidClientY: number;
  stageRect: DOMRect;
  wrapOffsetLeft: number;
  wrapOffsetTop: number;
}

interface EditorState {
  isOpen: boolean;
  file: UploadedFileItem | null;
  pdfDoc: PDFDocumentProxy | null;
  loadingTask: PDFDocumentLoadingTask | null;
  currentPage: number;
  totalPages: number;
  zoom: number;
  fitWidthZoom: number;
  pageWidthPt: number;
  pageHeightPt: number;
  activeTool: EditorTool;
  selectedId: string | null;
  editingTextId: string | null;
  editingOrigSnapshot: PdfAnnotation | null;
  annotationsByPage: Record<number, PdfAnnotation[]>;
  history: Array<Record<number, PdfAnnotation[]>>;
  historyIndex: number;
  style: EditorStyle;
  dragMode: 'move' | 'resize' | 'draw' | 'create-box' | 'create-line' | null;
  dragPointerId: number | null;
  dragMoved: boolean;
  dragStartPt: PdfPoint | null;
  dragOrigAnn: PdfAnnotation | null;
  resizeHandle: string | null;
  activeDrawPoints: PdfPoint[];
  existingTextBlocks: TextBlock[];
  rendering: boolean;
  renderToken: number;
  activeRenderTask: RenderTask | null;
  lastTapTime: number;
  lastTapTargetId: string | null;
  pinch: PinchState | null;
  wheelZoomTimer: number | null;
  wheelBaseZoom: number | null;
  wheelPreviewZoom: number | null;
  wheelAnchorX: number;
  wheelAnchorY: number;
  wheelContentX: number;
  wheelContentY: number;
  touchStartHit: { blk: TextBlock; x: number; y: number; time: number } | null;
  toolbarInteracting: boolean;
  activeSvgPathEl: SVGPathElement | null;
  activeAnnBoxEl: HTMLElement | null;
  activeSvgLineEl: SVGLineElement | null;
  activeSvgArrowEl: SVGPolygonElement | null;
}

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3.5;
const MIN_FONT_SIZE = 2;
const MAX_FONT_SIZE = 144;
const DRAW_TOOLS = new Set<EditorTool>([
  'draw',
  'highlight',
  'underline',
  'strike',
  'rect',
  'circle',
  'line',
  'arrow',
  'whiteout',
]);
const VECTOR_TYPES = new Set(['draw', 'line', 'arrow', 'underline', 'strike']);
const LINE_TYPES = new Set(['line', 'arrow', 'underline', 'strike']);

let editorCallbacks: EditorCallbacks = { onApplyAndExport: null };
let boundAbortController: AbortController | null = null;

const editorState: EditorState = {
  isOpen: false,
  file: null,
  pdfDoc: null,
  loadingTask: null,
  currentPage: 1,
  totalPages: 1,
  zoom: 1.0,
  fitWidthZoom: 1.0,
  pageWidthPt: 612,
  pageHeightPt: 792,
  activeTool: 'select',
  selectedId: null,
  editingTextId: null,
  editingOrigSnapshot: null,
  annotationsByPage: {},
  history: [],
  historyIndex: -1,
  style: {
    fontFamily: 'Helvetica',
    fontSize: 14,
    bold: false,
    italic: false,
    color: '#1E293B',
    fillColor: '#FEF08A',
    strokeWidth: 3,
    opacity: 1.0,
  },
  dragMode: null,
  dragPointerId: null,
  dragMoved: false,
  dragStartPt: null,
  dragOrigAnn: null,
  resizeHandle: null,
  activeDrawPoints: [],
  existingTextBlocks: [],
  rendering: false,
  renderToken: 0,
  activeRenderTask: null,
  lastTapTime: 0,
  lastTapTargetId: null,
  pinch: null,
  wheelZoomTimer: null,
  wheelBaseZoom: null,
  wheelPreviewZoom: null,
  wheelAnchorX: 0,
  wheelAnchorY: 0,
  wheelContentX: 0,
  wheelContentY: 0,
  touchStartHit: null,
  toolbarInteracting: false,
  activeSvgPathEl: null,
  activeAnnBoxEl: null,
  activeSvgLineEl: null,
  activeSvgArrowEl: null,
};

function uid(): string {
  return `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundTo(val: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

function cloneAnnotation(ann: PdfAnnotation): PdfAnnotation {
  return {
    ...ann,
    ...(ann.points ? { points: ann.points.map((p) => ({ x: p.x, y: p.y })) } : {}),
  };
}

function cloneAnnotations(map: Record<number, PdfAnnotation[]>): Record<number, PdfAnnotation[]> {
  const out: Record<number, PdfAnnotation[]> = {};
  for (const key of Object.keys(map)) {
    const pageNum = Number(key);
    out[pageNum] = (map[pageNum] || []).map(cloneAnnotation);
  }
  return out;
}

function normalizeHexColor(val: string | undefined, fallback = '#1E293B'): string {
  if (!val || typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`.toUpperCase();
  }
  return fallback;
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function colorDistSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || (window.matchMedia?.('(pointer: coarse)').matches ?? false);
}

/**
 * Classifies a PDF font name / CSS fallback into standard PDF font families + style flags.
 */
export function classifyPdfFont(
  fontName?: string,
  styleFontFamily?: string,
  loadedFontName?: string
): { fontFamily: PdfFontFamily; bold: boolean; italic: boolean } {
  const combined = `${loadedFontName || ''} ${fontName || ''} ${styleFontFamily || ''}`.toLowerCase();

  const isMono =
    /\b(mono|monospace|courier|consolas|menlo|monaco|inconsolata|lucida\s*console|dejavusansmono|sourcecode|firacode|jetbrains|roboto\s*mono|sf\s*mono)\b/.test(
      combined
    ) || /courier|consolas|menlo|monaco/.test(combined);

  const withoutSansSerif = combined.replace(/sans[-\s]?serif/g, 'sans');
  const isSerif =
    !isMono &&
    (/\b(times|serif|georgia|garamond|cambria|palatino|baskerville|bookman|century|caslon|minion|charter|merriweather|lora|playfair|didot|bodoni|calisto|constantia|goudy|liberationserif|dejavuserif|nimbusrom)\b/.test(
      withoutSansSerif
    ) ||
      /timesnewroman|times-roman|timesroman|nimbusrom|cmr\d|ptserif/.test(withoutSansSerif));

  const fontFamily: PdfFontFamily = isMono ? 'Courier' : isSerif ? 'Times' : 'Helvetica';

  const sourceForStyle = `${loadedFontName || ''} ${fontName || ''}`;
  const bold =
    /(?:bold|black|heavy|semibold|semi-bold|demibold|demi-bold|extrabold|extra-bold|ultrabold|medium|[,_-]b(?:d|i|it|l)?(?=$|[^a-z])|700|800|900)/i.test(
      sourceForStyle
    ) && !/nonbold/i.test(sourceForStyle);

  const italic = /(?:italic|oblique|slant|[,_-]i(?:t)?(?=$|[^a-z])|[,_-]bi(?=$|[^a-z]))/i.test(sourceForStyle);

  return { fontFamily, bold, italic };
}

/**
 * Computes safe CSS and backing-store canvas scale so mobile browsers (especially iOS Safari)
 * never exceed maximum canvas pixel limits and render blank or crash.
 */
export function computeSafeCanvasScale(
  pageWidthPt: number,
  pageHeightPt: number,
  zoom: number,
  rawDpr: number,
  isMobile: boolean
): { cssW: number; cssH: number; renderScale: number } {
  const safeW = Math.max(1, pageWidthPt);
  const safeH = Math.max(1, pageHeightPt);
  const safeZoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);

  const cssW = Math.max(1, Math.round(safeW * safeZoom));
  const cssH = Math.max(1, Math.round(safeH * safeZoom));

  const maxDpr = isMobile ? 2.0 : 2.5;
  const effectiveDpr = clamp(rawDpr || 1, 1, maxDpr);

  const maxSide = isMobile ? 4096 : 8192;
  const maxPixels = isMobile ? 10_000_000 : 24_000_000;

  let renderScale = safeZoom * effectiveDpr;
  const sideScaleCap = Math.min(maxSide / safeW, maxSide / safeH);
  const areaScaleCap = Math.sqrt(maxPixels / (safeW * safeH));
  renderScale = Math.min(renderScale, sideScaleCap, areaScaleCap);


  return { cssW, cssH, renderScale };
}

/**
 * Merges raw PDF.js text items into clickable line blocks without merging
 * tiny text/superscripts/footnotes into larger neighboring text or distorting font sizes.
 */
export function mergeRawTextItemsToBlocks(rawItems: RawTextItem[], pageNumber: number): TextBlock[] {
  if (rawItems.length === 0) return [];

  const sorted = [...rawItems].sort((a, b) => {
    const minFs = Math.min(a.fontSize, b.fontSize);
    const baselineTol = Math.max(1.5, minFs * 0.35);
    if (Math.abs(a.baselineY - b.baselineY) > baselineTol) return a.baselineY - b.baselineY;
    return a.x - b.x;
  });

  const blocks: TextBlock[] = [];
  let cur: TextBlock | null = null;

  for (const it of sorted) {
    if (cur) {
      const minFs = Math.min(cur.fontSize, it.fontSize);
      const maxFs = Math.max(cur.fontSize, it.fontSize);
      const baselineTol = Math.max(1.5, minFs * 0.35);
      const gap = it.x - (cur.x + cur.w);
      const sameLine = Math.abs(cur.baselineY - it.baselineY) <= baselineTol;
      const similarSize = maxFs / Math.max(0.5, minFs) <= 1.2;
      const sameStyle =
        cur.sourceFont === it.sourceFont && cur.fontFamily === it.fontFamily && cur.bold === it.bold && cur.italic === it.italic;
      const closeEnough = gap >= -minFs * 0.35 && gap <= it.fontSize * 1.4;

      if (sameLine && similarSize && sameStyle && closeEnough) {
        const needsSpace = gap > Math.max(0.8, it.fontSize * 0.16) && !cur.text.endsWith(' ') && !it.text.startsWith(' ');
        cur.text += (needsSpace ? ' ' : '') + it.text;
        const rightEdge = Math.max(cur.x + cur.w, it.x + it.w);
        const topEdge = Math.min(cur.y, it.y);
        const bottomEdge = Math.max(cur.y + cur.h, it.y + it.h);
        cur.x = Math.min(cur.x, it.x);
        cur.w = Math.max(2, rightEdge - cur.x);
        cur.y = topEdge;
        cur.h = Math.max(it.fontSize * 1.15, bottomEdge - topEdge);
        // Weighted/stable font size instead of letting one slightly larger glyph blow up the block
        cur.fontSize = roundTo((cur.fontSize + it.fontSize) / 2, 1);
        continue;
      }
      blocks.push(cur);
    }

    cur = {
      id: `orig_${pageNumber}_${blocks.length}`,
      baselineY: it.baselineY,
      x: it.x,
      y: it.y,
      w: it.w,
      h: it.h,
      fontSize: roundTo(clamp(it.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE), 1),
      sourceFont: it.sourceFont,
      fontFamily: it.fontFamily,
      bold: it.bold,
      italic: it.italic,
      text: it.text,
    };
  }

  if (cur) blocks.push(cur);
  return blocks;
}

/**
 * Builds a tight replace-text annotation preserving the original text's exact
 * font size, font family, weight, slant, background color, and foreground color.
 */
export function createReplaceTextAnnotation(
  blk: TextBlock,
  bgColor: string,
  fgColor: string,
  pageWidthPt: number,
  pageHeightPt: number
): PdfAnnotation {
  const fontSize = roundTo(clamp(blk.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE), 1);
  const padX = Math.min(2, Math.max(0.5, fontSize * 0.12));
  const padY = Math.min(1.5, Math.max(0.5, fontSize * 0.08));
  const x = clamp(blk.x - padX, 0, Math.max(0, pageWidthPt - 4));
  const y = clamp(blk.y - padY, 0, Math.max(0, pageHeightPt - 4));
  const w = Math.max(8, Math.min(pageWidthPt - x, blk.w + padX * 2 + 2));
  const h = Math.max(fontSize * 1.15, Math.min(pageHeightPt - y, blk.h + padY * 2));

  return {
    id: uid(),
    type: 'replace-text',
    origId: blk.id,
    mask: { x, y, w, h },
    x,
    y,
    w,
    h,
    bgColor: normalizeHexColor(bgColor, '#FFFFFF'),
    text: blk.text,
    sourceFont: blk.sourceFont,
    fontFamily: blk.fontFamily,
    fontSize,
    bold: blk.bold,
    italic: blk.italic,
    color: normalizeHexColor(fgColor, '#0F172A'),
  };
}

// Reopening the editor gives embedded browser faces new PDF.js names.
// Refresh restored history entries as well as the initially visible edits.
function refreshSourceFonts() {
  const anns = editorState.annotationsByPage[editorState.currentPage];
  if (!anns?.length) return;
  const sources = new Map(editorState.existingTextBlocks.map(block => [block.id, block.sourceFont]));
  for (const ann of anns) {
    const source = ann.origId && sources.get(ann.origId);
    if (source && ann.sourceFont?.name === source.name) ann.sourceFont = source;
  }
}

function getPageAnns(pageNum = editorState.currentPage): PdfAnnotation[] {
  if (!editorState.annotationsByPage[pageNum]) {
    editorState.annotationsByPage[pageNum] = [];
  }
  return editorState.annotationsByPage[pageNum];
}

function updateUndoRedoButtons() {
  const undoBtn = document.getElementById('pdfEdUndoBtn') as HTMLButtonElement | null;
  const redoBtn = document.getElementById('pdfEdRedoBtn') as HTMLButtonElement | null;
  if (undoBtn) undoBtn.disabled = editorState.historyIndex <= 0;
  if (redoBtn) redoBtn.disabled = editorState.historyIndex >= editorState.history.length - 1;
}

function pushHistory() {
  editorState.history = editorState.history.slice(0, editorState.historyIndex + 1);
  editorState.history.push(cloneAnnotations(editorState.annotationsByPage));
  if (editorState.history.length > 40) {
    editorState.history.shift();
  }
  editorState.historyIndex = editorState.history.length - 1;
  updateUndoRedoButtons();
}

function median(values: number[]): number {
  if (values.length === 0) return 255;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Samples median background color around the perimeter of a text block and
 * the most contrasting foreground ink color inside the text block.
 */
function sampleBlockColors(blk: TextBlock): { bgColor: string; fgColor: string } {
  try {
    const bgCanvas = document.getElementById('pdfEdBgCanvas') as HTMLCanvasElement | null;
    if (!bgCanvas || bgCanvas.width === 0 || bgCanvas.height === 0) {
      return { bgColor: '#FFFFFF', fgColor: '#0F172A' };
    }
    const ctx = bgCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { bgColor: '#FFFFFF', fgColor: '#0F172A' };

    const scaleX = bgCanvas.width / Math.max(1, editorState.pageWidthPt);
    const scaleY = bgCanvas.height / Math.max(1, editorState.pageHeightPt);

    const x0 = clamp(Math.floor((blk.x - 3) * scaleX), 0, bgCanvas.width - 1);
    const y0 = clamp(Math.floor((blk.y - 3) * scaleY), 0, bgCanvas.height - 1);
    const x1 = clamp(Math.ceil((blk.x + blk.w + 3) * scaleX), x0 + 1, bgCanvas.width);
    const y1 = clamp(Math.ceil((blk.y + blk.h + 3) * scaleY), y0 + 1, bgCanvas.height);

    const rw = Math.max(1, x1 - x0);
    const rh = Math.max(1, y1 - y0);
    // Safety cap for huge blocks
    if (rw * rh > 400_000) {
      return { bgColor: '#FFFFFF', fgColor: '#0F172A' };
    }

    const img = ctx.getImageData(x0, y0, rw, rh).data;

    // 1. Sample perimeter pixels for background color using median per channel
    const bgR: number[] = [];
    const bgG: number[] = [];
    const bgB: number[] = [];

    const pushPixel = (lx: number, ly: number, targetR: number[], targetG: number[], targetB: number[]) => {
      const idx = (ly * rw + lx) * 4;
      targetR.push(img[idx]);
      targetG.push(img[idx + 1]);
      targetB.push(img[idx + 2]);
    };

    const stepX = Math.max(1, Math.floor(rw / 12));
    const stepY = Math.max(1, Math.floor(rh / 6));
    for (let lx = 0; lx < rw; lx += stepX) {
      pushPixel(lx, 0, bgR, bgG, bgB);
      pushPixel(lx, rh - 1, bgR, bgG, bgB);
    }
    for (let ly = 0; ly < rh; ly += stepY) {
      pushPixel(0, ly, bgR, bgG, bgB);
      pushPixel(rw - 1, ly, bgR, bgG, bgB);
    }

    const medR = median(bgR);
    const medG = median(bgG);
    const medB = median(bgB);
    const bgColor = rgbToHex(medR, medG, medB);

    // 2. Sample interior pixels most contrasting from background for foreground ink
    let bestDist = 0;
    const fgCandidates: Array<{ r: number; g: number; b: number; dist: number }> = [];
    const inX0 = Math.min(rw - 1, Math.max(0, Math.round(2 * scaleX)));
    const inY0 = Math.min(rh - 1, Math.max(0, Math.round(2 * scaleY)));
    const inX1 = Math.max(inX0 + 1, rw - inX0);
    const inY1 = Math.max(inY0 + 1, rh - inY0);
    const inStepX = Math.max(1, Math.floor((inX1 - inX0) / 36));
    const inStepY = Math.max(1, Math.floor((inY1 - inY0) / 14));

    for (let ly = inY0; ly < inY1; ly += inStepY) {
      for (let lx = inX0; lx < inX1; lx += inStepX) {
        const idx = (ly * rw + lx) * 4;
        const r = img[idx];
        const g = img[idx + 1];
        const b = img[idx + 2];
        const dist = colorDistSq(r, g, b, medR, medG, medB);
        if (dist > 1800) {
          fgCandidates.push({ r, g, b, dist });
          if (dist > bestDist) bestDist = dist;
        }
      }
    }

    let fgColor = (0.299 * medR + 0.587 * medG + 0.114 * medB) < 128 ? '#FFFFFF' : '#0F172A';
    if (fgCandidates.length > 0 && bestDist > 2500) {
      // Take top-contrast pixels (core glyph strokes, not anti-aliased fringe)
      const threshold = bestDist * 0.7;
      const strong = fgCandidates.filter((p) => p.dist >= threshold);
      const fr = median(strong.map((p) => p.r));
      const fg = median(strong.map((p) => p.g));
      const fb = median(strong.map((p) => p.b));
      fgColor = rgbToHex(fr, fg, fb);
    }

    return { bgColor, fgColor };
  } catch {
    return { bgColor: '#FFFFFF', fgColor: '#0F172A' };
  }
}

const pageBlocks = new WeakMap<PDFPageProxy, TextBlock[]>();
const fontSources = new WeakMap<object, SourceFont>();

export async function extractClickableTextBlocks(
  page: PDFPageProxy,
  baseVp: PageViewport,
  pdfjsLib: typeof import('pdfjs-dist')
): Promise<TextBlock[]> {
  try {
    const previous = pageBlocks.get(page);
    if (previous) return previous;
    const textContent = await page.getTextContent();
    const styles = (textContent.styles || {}) as Record<string, { fontFamily?: string } | undefined>;
    const fontInfoCache = new Map<string, ReturnType<typeof classifyPdfFont> & { sourceFont?: SourceFont }>();

    const resolveFontInfo = (fontName: string | undefined) => {
      const key = fontName || '';
      const cached = fontInfoCache.get(key);
      if (cached) return cached;

      const obj = key && page.commonObjs?.has(key) ? page.commonObjs.get(key) as {
        name?: string; loadedName?: string; data?: Uint8Array; missingFile?: boolean;
      } : undefined;
      const style = classifyPdfFont(key, styles[key]?.fontFamily, obj?.name);
      let sourceFont = obj && fontSources.get(obj);
      if (obj && !sourceFont) {
        const data = obj.missingFile ? undefined : obj.data;
        sourceFont = {
          name: (obj.name || key).replace(/^[A-Z]{6}\+/, ''),
          loadedName: obj.loadedName || key,
          bold: style.bold, italic: style.italic,
        };
        if (data?.length) rememberFont(sourceFont, data);
        fontSources.set(obj, sourceFont);
      }
      const info = { ...style, sourceFont };
      fontInfoCache.set(key, info);
      return info;
    };

    const raw: RawTextItem[] = [];

    for (const item of textContent.items) {
      if (!('str' in item) || !item.str || !item.str.trim()) continue;
      const tx = pdfjsLib.Util.transform(baseVp.transform, item.transform);
      const scaleY = Math.hypot(tx[2], tx[3]);
      const rawItemH = Math.abs(item.height || 0) * (baseVp.scale || 1);
      const fontH = scaleY > 0.5 ? scaleY : rawItemH > 0.5 ? rawItemH : 12;
      const fontSize = clamp(fontH, MIN_FONT_SIZE, MAX_FONT_SIZE);

      const x = tx[4];
      const baselineY = tx[5];
      const topY = baselineY - fontSize * 0.85;
      const estimatedW = item.str.length * fontSize * 0.52;
      const w = Math.max(2, (item.width && item.width > 0 ? item.width : estimatedW) * baseVp.scale);
      const fontInfo = resolveFontInfo(item.fontName);

      raw.push({
        text: item.str,
        x,
        y: topY,
        baselineY,
        w,
        h: fontSize * 1.18,
        fontSize,
        sourceFont: fontInfo.sourceFont,
        fontFamily: fontInfo.fontFamily,
        bold: fontInfo.bold,
        italic: fontInfo.italic,
      });
    }

    const blocks = mergeRawTextItemsToBlocks(raw, page.pageNumber);
    pageBlocks.set(page, blocks);
    return blocks;
  } catch {
    return [];
  }
}

function getOverlayLayers(): {
  overlay: HTMLElement | null;
  hitsLayer: HTMLElement | null;
  svgLayer: SVGSVGElement | null;
  annsLayer: HTMLElement | null;
} {
  const overlay = document.getElementById('pdfEdOverlayLayer');
  if (!overlay) return { overlay: null, hitsLayer: null, svgLayer: null, annsLayer: null };

  let hitsLayer = document.getElementById('pdfEdTextHitsLayer');
  let svgLayer = document.getElementById('pdfEdSvgLayer') as SVGSVGElement | null;
  let annsLayer = document.getElementById('pdfEdAnnsLayer');

  if (!hitsLayer) {
    hitsLayer = document.createElement('div');
    hitsLayer.id = 'pdfEdTextHitsLayer';
    hitsLayer.className = 'absolute inset-0 pointer-events-none';
    overlay.appendChild(hitsLayer);
  }
  if (!svgLayer) {
    svgLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgLayer.id = 'pdfEdSvgLayer';
    svgLayer.setAttribute('class', 'absolute inset-0 pointer-events-none w-full h-full');
    overlay.appendChild(svgLayer);
  }
  if (!annsLayer) {
    annsLayer = document.createElement('div');
    annsLayer.id = 'pdfEdAnnsLayer';
    annsLayer.className = 'absolute inset-0 pointer-events-none';
    overlay.appendChild(annsLayer);
  }

  return { overlay, hitsLayer, svgLayer, annsLayer };
}

function computeFitWidthZoom(pageWidthPt: number): number {
  const stage = document.getElementById('pdfEdStageContainer');
  const containerW = stage?.clientWidth || window.innerWidth;
  const sidePad = window.innerWidth < 640 ? 16 : window.innerWidth < 768 ? 48 : 64;
  const availW = Math.max(200, containerW - sidePad);
  const raw = availW / Math.max(1, pageWidthPt);
  return Math.floor(clamp(raw, MIN_ZOOM, window.innerWidth < 768 ? 1.5 : 1.35) * 100) / 100;
}

function updateZoomLabel(zoomVal = editorState.zoom) {
  const zoomLabel = document.getElementById('pdfEdZoomLabel');
  if (zoomLabel) zoomLabel.textContent = `${Math.round(zoomVal * 100)}%`;
}

function updateStageTouchAction() {
  const overlay = document.getElementById('pdfEdOverlayLayer');
  const pageWrap = document.getElementById('pdfEdPageWrapper');
  const isDrawTool = DRAW_TOOLS.has(editorState.activeTool);
  const action = isDrawTool || editorState.dragMode ? 'none' : 'pan-x pan-y';
  if (overlay) overlay.style.touchAction = action;
  if (pageWrap) pageWrap.style.touchAction = action;
}

function shouldUseMobileEditBar(ann: PdfAnnotation): boolean {
  if (!isTouchDevice()) return false;
  return (ann.fontSize || 14) * editorState.zoom < 18 || window.innerWidth < 768;
}

function applyTextFace(element: HTMLElement, ann: PdfAnnotation) {
  element.style.fontFamily = editorFontCss(ann);
  element.style.fontSynthesis = sourceProgram(ann) ? 'none' : '';
  element.style.fontWeight = ann.bold ? '700' : '400';
  element.style.fontStyle = ann.italic ? 'italic' : 'normal';
}

function showMobileTextBar(ann: PdfAnnotation | null) {
  const bar = document.getElementById('pdfEdMobileTextBar');
  const input = document.getElementById('pdfEdMobileTextInput') as HTMLTextAreaElement | null;
  const meta = document.getElementById('pdfEdMobileTextMeta');
  if (!bar || !input) return;

  if (!ann || !shouldUseMobileEditBar(ann)) {
    input.blur();
    bar.classList.add('hidden');
    bar.classList.remove('flex');
    return;
  }

  applyTextFace(input, ann);
  bar.classList.remove('hidden');
  bar.classList.add('flex');
  if (document.activeElement !== input) {
    input.value = ann.text || '';
  }
  if (meta) {
    const styleBits = [
      activeSource(ann)?.name || ann.fontFamily || 'Helvetica',
      `${roundTo(ann.fontSize || 14, 1)}pt`,
      ann.bold ? 'B' : '',
      ann.italic ? 'I' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    meta.textContent = styleBits;
  }

  // Mobile browsers require focus within the originating user gesture.
  input.focus({ preventScroll: true });
  input.select();
}

function setStatusOverlay(message: string | null, isError = false) {
  const el = document.getElementById('pdfEdStatusOverlay');
  if (!el) return;
  if (!message) {
    el.classList.add('hidden');
    el.classList.remove('flex');
    return;
  }
  el.textContent = message;
  el.classList.remove('hidden', 'text-rose-200', 'text-white');
  el.classList.add('flex', isError ? 'text-rose-200' : 'text-white');
}

function openStampPopover() {
  const pop = document.getElementById('pdfEdStampPopover');
  const input = document.getElementById('pdfEdStampInput') as HTMLInputElement | null;
  if (!pop) return;
  pop.classList.remove('hidden');
  pop.classList.add('flex');
  if (input) {
    input.value = 'APPROVED';
    input.focus({ preventScroll: true });
    input.select();
  }
}

function closeStampPopover() {
  const pop = document.getElementById('pdfEdStampPopover');
  if (!pop) return;
  pop.classList.add('hidden');
  pop.classList.remove('flex');
}

function insertStamp(rawText: string) {
  const label = rawText.trim().toUpperCase();
  if (!label) return;
  const estW = clamp(label.length * 14 + 36, 120, Math.min(340, editorState.pageWidthPt - 40));
  const ann: PdfAnnotation = {
    id: uid(),
    type: 'stamp',
    x: clamp((editorState.pageWidthPt - estW) / 2, 10, editorState.pageWidthPt - estW - 10),
    y: clamp(editorState.pageHeightPt / 2 - 22, 10, editorState.pageHeightPt - 54),
    w: estW,
    h: 44,
    text: label,
    color: editorState.style.color || '#E11D48',
    fontSize: 18,
    bold: true,
    fontFamily: 'Helvetica',
  };
  getPageAnns().push(ann);
  editorState.selectedId = ann.id;
  pushHistory();
  closeStampPopover();
  PdfEditor.setActiveTool('select');
  PdfEditor.renderOverlay();
}

function convertImageFileToSafeDataUrl(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const natW = img.naturalWidth || 1;
        const natH = img.naturalHeight || 1;
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(natW, natH));
        const targetW = Math.max(1, Math.round(natW * scale));
        const targetH = Math.max(1, Math.round(natH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Export PNG for PNG/WebP (preserves transparency & always supported by pdf-lib), JPEG for JPEG
        const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
        const dataUrl = isJpeg ? canvas.toDataURL('image/jpeg', 0.88) : canvas.toDataURL('image/png');
        URL.revokeObjectURL(objectUrl);
        resolve({ dataUrl, width: targetW, height: targetH });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function getAnnBoundingBox(ann: PdfAnnotation): { bx: number; by: number; bw: number; bh: number } {
  if (ann.type === 'draw' && ann.points?.length) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of ann.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      bx: minX - 4,
      by: minY - 4,
      bw: Math.max(12, maxX - minX + 8),
      bh: Math.max(12, maxY - minY + 8),
    };
  }
  if (LINE_TYPES.has(ann.type)) {
    const x1 = ann.x1 ?? 0;
    const y1 = ann.y1 ?? 0;
    const x2 = ann.x2 ?? 0;
    const y2 = ann.y2 ?? 0;
    return {
      bx: Math.min(x1, x2) - 4,
      by: Math.min(y1, y2) - 4,
      bw: Math.max(12, Math.abs(x2 - x1) + 8),
      bh: Math.max(12, Math.abs(y2 - y1) + 8),
    };
  }
  return {
    bx: ann.x ?? 0,
    by: ann.y ?? 0,
    bw: ann.w ?? 20,
    bh: ann.h ?? 20,
  };
}

function updateVectorDomElements(ann: PdfAnnotation) {
  const z = editorState.zoom;
  if (ann.type === 'draw' && editorState.activeSvgPathEl && ann.points?.length) {
    const d = ann.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    editorState.activeSvgPathEl.setAttribute('d', d);
  } else if (LINE_TYPES.has(ann.type) && editorState.activeSvgLineEl) {
    const x1 = ann.x1 ?? 0;
    const y1 = ann.y1 ?? 0;
    const x2 = ann.x2 ?? 0;
    const y2 = ann.y2 ?? 0;
    editorState.activeSvgLineEl.setAttribute('x1', String(x1));
    editorState.activeSvgLineEl.setAttribute('y1', String(y1));
    editorState.activeSvgLineEl.setAttribute('x2', String(x2));
    editorState.activeSvgLineEl.setAttribute('y2', String(y2));
    if (ann.type === 'arrow' && editorState.activeSvgArrowEl) {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headLen = 10 + (ann.strokeWidth || 2);
      const p1x = x2 - headLen * Math.cos(angle - Math.PI / 6);
      const p1y = y2 - headLen * Math.sin(angle - Math.PI / 6);
      const p2x = x2 - headLen * Math.cos(angle + Math.PI / 6);
      const p2y = y2 - headLen * Math.sin(angle + Math.PI / 6);
      editorState.activeSvgArrowEl.setAttribute('points', `${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`);
    }
  }

  if (editorState.activeAnnBoxEl) {
    const { bx, by, bw, bh } = getAnnBoundingBox(ann);
    editorState.activeAnnBoxEl.style.left = `${bx * z}px`;
    editorState.activeAnnBoxEl.style.top = `${by * z}px`;
    editorState.activeAnnBoxEl.style.width = `${bw * z}px`;
    editorState.activeAnnBoxEl.style.height = `${bh * z}px`;
  }
}

function fitTextHeight(ann: PdfAnnotation, lines = layoutText(ann)) {
  if (ann.type !== 'text' && ann.type !== 'replace-text') return;
  const required = lines.length * (ann.fontSize || 14) * 1.15;
  ann.h = Math.max(ann.h || 0, required);
}

function updateLiveTextPreview(ann: PdfAnnotation) {
  const box = document.querySelector(`[data-ann-id="${CSS.escape(ann.id)}"]`) as HTMLElement | null;
  if (!box) return;
  const textEl = box.querySelector('[data-ann-text="1"]') as HTMLElement | HTMLTextAreaElement | null;
  const z = editorState.zoom;
  if (textEl) {
    const lines = layoutText(ann);
    if (textEl instanceof HTMLTextAreaElement) {
      if (textEl.value !== (ann.text || '')) textEl.value = ann.text || '';
    } else {
      textEl.textContent = lines.join('\n');
    }
    applyTextFace(textEl, ann);
    textEl.style.fontSize = `${(ann.fontSize || 14) * z}px`;
    textEl.style.color = ann.color || '#1E293B';
    fitTextHeight(ann, lines);
    box.style.height = `${(ann.h || 0) * z}px`;
    if (textEl.scrollHeight > box.clientHeight + 2) {
      ann.h = Math.max(ann.h || (ann.fontSize || 14) * 1.18, Math.ceil(textEl.scrollHeight / z) + 2);
      box.style.height = `${ann.h * z}px`;
    }
  }
  const meta = document.getElementById('pdfEdMobileTextMeta');
  if (meta && editorState.editingTextId === ann.id) {
    const input = document.getElementById('pdfEdMobileTextInput');
    if (input) applyTextFace(input, ann);
    meta.textContent = [
      activeSource(ann)?.name || ann.fontFamily || 'Helvetica',
      `${roundTo(ann.fontSize || 14, 1)}pt`,
      ann.bold ? 'B' : '',
      ann.italic ? 'I' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
}

function cancelActiveDragWithoutCommit() {
  if (!editorState.dragMode) return;
  const mode = editorState.dragMode;
  const selId = editorState.selectedId;

  if (mode === 'draw' || mode === 'create-box' || mode === 'create-line') {
    const anns = getPageAnns();
    const idx = anns.findIndex((a) => a.id === selId);
    if (idx !== -1) anns.splice(idx, 1);
    editorState.selectedId = null;
  } else if ((mode === 'move' || mode === 'resize') && editorState.dragOrigAnn) {
    const anns = getPageAnns();
    const idx = anns.findIndex((a) => a.id === selId);
    if (idx !== -1) anns[idx] = cloneAnnotation(editorState.dragOrigAnn);
  }

  editorState.dragMode = null;
  editorState.dragPointerId = null;
  editorState.dragMoved = false;
  editorState.dragStartPt = null;
  editorState.dragOrigAnn = null;
  editorState.resizeHandle = null;
  editorState.activeSvgPathEl = null;
  editorState.activeAnnBoxEl = null;
  editorState.activeSvgLineEl = null;
  editorState.activeSvgArrowEl = null;
  updateStageTouchAction();
  PdfEditor.renderOverlay(false);
}

function resetTemporaryScaleTransform() {
  const wrap = document.getElementById('pdfEdPageWrapper');
  if (wrap) {
    wrap.style.transform = '';
    wrap.style.transformOrigin = '';
    wrap.style.willChange = '';
  }
}

function applyZoomKeepingPoint(
  newZoom: number,
  clientX?: number,
  clientY?: number
) {
  const stage = document.getElementById('pdfEdStageContainer');
  if (!editorState.pdfDoc) return;
  const clamped = roundTo(clamp(newZoom, MIN_ZOOM, MAX_ZOOM), 2);
  if (Math.abs(clamped - editorState.zoom) < 0.005) return;

  if (stage) {
    const stageRect = stage.getBoundingClientRect();
    const wrap = document.getElementById('pdfEdPageWrapper');
    const anchorX = clientX !== undefined ? clientX - stageRect.left : stage.clientWidth / 2;
    const anchorY = clientY !== undefined ? clientY - stageRect.top : stage.clientHeight / 2;
    const wrapRect = wrap?.getBoundingClientRect();
    const contentPtX = wrapRect
      ? (anchorX + stageRect.left - wrapRect.left) * editorState.pageWidthPt / wrapRect.width
      : editorState.pageWidthPt / 2;
    const contentPtY = wrapRect
      ? (anchorY + stageRect.top - wrapRect.top) * editorState.pageHeightPt / wrapRect.height
      : editorState.pageHeightPt / 2;

    editorState.zoom = clamped;
    updateZoomLabel(clamped);
    PdfEditor.renderCurrentPage(true).then(() => {
      const updatedWrap = document.getElementById('pdfEdPageWrapper');
      if (!updatedWrap || !editorState.isOpen) return;
      const newWrapLeft = updatedWrap.offsetLeft;
      const newWrapTop = updatedWrap.offsetTop;
      stage.scrollLeft = Math.max(0, newWrapLeft + contentPtX * clamped - anchorX);
      stage.scrollTop = Math.max(0, newWrapTop + contentPtY * clamped - anchorY);
    });
    return;
  }

  editorState.zoom = clamped;
  updateZoomLabel(clamped);
  PdfEditor.renderCurrentPage(true);
}

let session = 0;
function releaseActivePdfResources() {
  session++;
  editorState.renderToken++;
  editorState.rendering = false;
  if (editorState.wheelZoomTimer) window.clearTimeout(editorState.wheelZoomTimer);
  editorState.wheelZoomTimer = null;
  editorState.wheelBaseZoom = null;
  editorState.wheelPreviewZoom = null;
  if (editorState.activeRenderTask) {
    try {
      editorState.activeRenderTask.cancel();
    } catch {
      // Ignore
    }
    editorState.activeRenderTask = null;
  }
  const task = editorState.loadingTask;
  editorState.loadingTask = null;
  editorState.pdfDoc = null;
  if (task) {
    try {
      void task.destroy().catch(() => {});
    } catch {
      // Ignore
    }
  }
}

const PdfEditor = {
  setCallbacks(cbs: EditorCallbacks) {
    editorCallbacks = { ...editorCallbacks, ...cbs };
  },

  init() {
    const modal = document.getElementById('pdfEditorModal');
    if (!modal) return;
    if (boundAbortController) {
      if (modal.dataset.edBound === '1') return;
      boundAbortController.abort();
    }
    boundAbortController = new AbortController();
    modal.dataset.edBound = '1';
    this.bindEvents(boundAbortController.signal);
  },

  destroy() {
    boundAbortController?.abort();
    boundAbortController = null;
    const modal = document.getElementById('pdfEditorModal');
    if (modal) delete modal.dataset.edBound;
    releaseActivePdfResources();
  },

  bindEvents(signal: AbortSignal) {
    const on = (target: EventTarget | null | undefined, evt: string, handler: EventListener, opts?: AddEventListenerOptions) => {
      target?.addEventListener(evt, handler, { ...opts, signal });
    };

    on(document.getElementById('pdfEdCloseBtn'), 'click', () => this.close(false));
    on(document.getElementById('pdfEdApplyExportBtn'), 'click', () => this.applyAndExport());
    on(document.getElementById('pdfEdSaveStayBtn'), 'click', () => {
      this.finishInlineTextEdit();
      this.syncEditsToState();
      useAppStore
        .getState()
        .showToast('Edits saved to workspace! Click "Edit PDF Now" when ready to export.', '#7C3AED');
      this.close(false);
    });

    // Prevent toolbar clicks from blurring and prematurely closing active inline text edit
    const header = document.getElementById('pdfEdHeader');
    on(header, 'pointerdown', () => {
      editorState.toolbarInteracting = true;
      setTimeout(() => {
        editorState.toolbarInteracting = false;
      }, 450);
    });

    const mobileTextBar = document.getElementById('pdfEdMobileTextBar');
    on(mobileTextBar, 'pointerdown', () => {
      editorState.toolbarInteracting = true;
      setTimeout(() => {
        editorState.toolbarInteracting = false;
      }, 450);
    });

    const mobileTextInput = document.getElementById('pdfEdMobileTextInput') as HTMLTextAreaElement | null;
    on(mobileTextInput, 'input', () => {
      if (!editorState.editingTextId) return;
      const ann = getPageAnns().find((a) => a.id === editorState.editingTextId);
      if (!ann || !mobileTextInput) return;
      ann.text = mobileTextInput.value;
      updateLiveTextPreview(ann);
    });
    on(document.getElementById('pdfEdMobileTextDoneBtn'), 'click', () => this.finishInlineTextEdit());
    on(document.getElementById('pdfEdMobileTextDeleteBtn'), 'click', () => this.deleteEditingOrSelected());

    document.querySelectorAll('[data-ed-tool]').forEach((btn) => {
      on(btn, 'click', () => {
        const t = btn.getAttribute('data-ed-tool') as EditorTool | null;
        if (!t) return;
        closeStampPopover();
        if (t === 'image') {
          this.finishInlineTextEdit();
          document.getElementById('pdfEdImageInput')?.click();
          return;
        }
        this.setActiveTool(t);
      });
    });

    const imgInput = document.getElementById('pdfEdImageInput') as HTMLInputElement | null;
    on(imgInput, 'change', (e) => {
      const target = e.target as HTMLInputElement;
      const f = target.files?.[0];
      if (!f) return;
      const doc = editorState.pdfDoc;
      const page = editorState.currentPage;
      convertImageFileToSafeDataUrl(f)
        .then(({ dataUrl, width, height }) => {
          if (!doc || editorState.pdfDoc !== doc || editorState.currentPage !== page) return;
          const maxW = Math.min(220, editorState.pageWidthPt * 0.45);
          const ratio = (height || 1) / (width || 1);
          const w = Math.min(maxW, editorState.pageHeightPt * 0.55 / ratio);
          const h = w * ratio;
          const ann: PdfAnnotation = {
            id: uid(),
            type: 'image',
            x: (editorState.pageWidthPt - w) / 2,
            y: (editorState.pageHeightPt - h) / 2,
            w,
            h,
            dataUrl,
            opacity: 1.0,
          };
          getPageAnns().push(ann);
          editorState.selectedId = ann.id;
          pushHistory();
          this.setActiveTool('select');
          this.syncStyleToolbar();
          this.renderOverlay(false);
        })
        .catch((err) => {
          useAppStore.getState().showToast((err as Error).message || 'Image insert failed.', '#E11D48');
        })
        .finally(() => {
          target.value = '';
        });
    });

    on(document.getElementById('pdfEdUndoBtn'), 'click', () => this.undo());
    on(document.getElementById('pdfEdRedoBtn'), 'click', () => this.redo());
    on(document.getElementById('pdfEdPrevPageBtn'), 'click', () => this.goToPage(editorState.currentPage - 1));
    on(document.getElementById('pdfEdNextPageBtn'), 'click', () => this.goToPage(editorState.currentPage + 1));
    on(document.getElementById('pdfEdZoomInBtn'), 'click', () => applyZoomKeepingPoint(editorState.zoom + 0.2));
    on(document.getElementById('pdfEdZoomOutBtn'), 'click', () => applyZoomKeepingPoint(editorState.zoom - 0.2));
    on(document.getElementById('pdfEdZoomFitBtn'), 'click', () => this.fitToWidth());
    on(document.getElementById('pdfEdZoomLabel'), 'click', () => this.fitToWidth());

    on(document.getElementById('pdfEdFontFamily'), 'change', (e) =>
      this.updateSelectedStyle('fontFamily', (e.target as HTMLSelectElement).value as PdfFontFamily)
    );
    on(document.getElementById('pdfEdFontSize'), 'input', (e) => {
      const parsed = parseFloat((e.target as HTMLInputElement).value);
      if (!Number.isFinite(parsed)) return;
      this.updateSelectedStyle('fontSize', roundTo(clamp(parsed, MIN_FONT_SIZE, MAX_FONT_SIZE), 1), false);
    });
    on(document.getElementById('pdfEdFontSize'), 'change', (e) => {
      const parsed = parseFloat((e.target as HTMLInputElement).value);
      const val = Number.isFinite(parsed) ? roundTo(clamp(parsed, MIN_FONT_SIZE, MAX_FONT_SIZE), 1) : 14;
      (e.target as HTMLInputElement).value = String(val);
      this.updateSelectedStyle('fontSize', val, true);
    });
    on(document.getElementById('pdfEdBoldBtn'), 'click', () => this.toggleSelectedStyle('bold'));
    on(document.getElementById('pdfEdItalicBtn'), 'click', () => this.toggleSelectedStyle('italic'));
    on(document.getElementById('pdfEdColor'), 'input', (e) =>
      this.updateSelectedStyle('color', normalizeHexColor((e.target as HTMLInputElement).value), false)
    );
    on(document.getElementById('pdfEdColor'), 'change', (e) =>
      this.updateSelectedStyle('color', normalizeHexColor((e.target as HTMLInputElement).value), true)
    );
    on(document.getElementById('pdfEdFillColor'), 'input', (e) =>
      this.updateSelectedStyle('fillColor', normalizeHexColor((e.target as HTMLInputElement).value, '#FEF08A'), false)
    );
    on(document.getElementById('pdfEdFillColor'), 'change', (e) =>
      this.updateSelectedStyle('fillColor', normalizeHexColor((e.target as HTMLInputElement).value, '#FEF08A'), true)
    );
    on(document.getElementById('pdfEdStrokeWidth'), 'change', (e) =>
      this.updateSelectedStyle('strokeWidth', parseInt((e.target as HTMLSelectElement).value, 10) || 3)
    );
    on(document.getElementById('pdfEdDeleteSelectedBtn'), 'click', () => this.deleteEditingOrSelected());

    // Stamp popover (replaces native window.prompt which breaks on mobile webviews)
    const toggleStampPopover = () => {
      this.finishInlineTextEdit();
      const pop = document.getElementById('pdfEdStampPopover');
      if (pop && !pop.classList.contains('hidden')) closeStampPopover();
      else openStampPopover();
    };
    on(document.getElementById('pdfEdStampBtn'), 'click', toggleStampPopover);
    document.querySelectorAll('[data-stamp-open]').forEach((btn) => {
      on(btn, 'click', toggleStampPopover);
    });
    on(document.getElementById('pdfEdStampCancelBtn'), 'click', () => closeStampPopover());
    on(document.getElementById('pdfEdStampApplyBtn'), 'click', () => {
      const input = document.getElementById('pdfEdStampInput') as HTMLInputElement | null;
      insertStamp(input?.value || 'APPROVED');
    });
    on(document.getElementById('pdfEdStampInput'), 'keydown', (e) => {
      const ke = e as KeyboardEvent;
      if (ke.key === 'Enter') {
        ke.preventDefault();
        insertStamp((ke.target as HTMLInputElement).value);
      } else if (ke.key === 'Escape') {
        closeStampPopover();
      }
    });
    document.querySelectorAll('[data-stamp-preset]').forEach((btn) => {
      on(btn, 'click', () => {
        insertStamp(btn.getAttribute('data-stamp-preset') || 'APPROVED');
      });
    });

    let viewportWidth = window.innerWidth;
    const resize = () => {
      if (!editorState.isOpen) return;
      const modal = document.getElementById('pdfEditorModal');
      if (modal && window.visualViewport) {
        modal.style.height = `${window.visualViewport.height}px`;
        modal.style.top = `${window.visualViewport.offsetTop}px`;
      }
      if (viewportWidth !== window.innerWidth && editorState.pdfDoc) {
        viewportWidth = window.innerWidth;
        this.finishInlineTextEdit();
        if (editorState.zoom === editorState.fitWidthZoom) this.fitToWidth();
      }
    };
    on(window, 'resize', resize);
    on(window.visualViewport, 'resize', resize);
    on(window.visualViewport, 'scroll', resize);
    on(window, 'blur', () => cancelActiveDragWithoutCommit());

    // Keyboard shortcuts
    on(window, 'keydown', (e) => {
      const ke = e as KeyboardEvent;
      if (!editorState.isOpen) return;

      const stampPop = document.getElementById('pdfEdStampPopover');
      if (stampPop && !stampPop.classList.contains('hidden')) {
        if (ke.key === 'Escape') closeStampPopover();
        return;
      }

      if (editorState.editingTextId) {
        if (ke.key === 'Escape') {
          ke.preventDefault();
          this.finishInlineTextEdit();
        }
        return;
      }

      const activeTag = document.activeElement?.tagName;
      const inField = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

      if (ke.key === 'Escape') {
        if (editorState.selectedId) {
          editorState.selectedId = null;
          this.syncStyleToolbar();
          this.renderOverlay(false);
        } else {
          this.close(false);
        }
        return;
      }

      if ((ke.ctrlKey || ke.metaKey) && !inField) {
        const lower = ke.key.toLowerCase();
        if (lower === 'z') {
          ke.preventDefault();
          if (ke.shiftKey) this.redo();
          else this.undo();
          return;
        }
        if (lower === 'y') {
          ke.preventDefault();
          this.redo();
          return;
        }
        if (ke.key === '=' || ke.key === '+') {
          ke.preventDefault();
          applyZoomKeepingPoint(editorState.zoom + 0.2);
          return;
        }
        if (ke.key === '-') {
          ke.preventDefault();
          applyZoomKeepingPoint(editorState.zoom - 0.2);
          return;
        }
        if (ke.key === '0') {
          ke.preventDefault();
          this.fitToWidth();
          return;
        }
      }

      if ((ke.key === 'Delete' || ke.key === 'Backspace') && editorState.selectedId && !inField) {
        ke.preventDefault();
        this.deleteSelected();
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ke.key) &&
        editorState.selectedId &&
        !inField
      ) {
        const ann = getPageAnns().find((a) => a.id === editorState.selectedId);
        if (!ann) return;
        ke.preventDefault();
        const step = ke.shiftKey ? 10 : 1;
        const dx = ke.key === 'ArrowLeft' ? -step : ke.key === 'ArrowRight' ? step : 0;
        const dy = ke.key === 'ArrowUp' ? -step : ke.key === 'ArrowDown' ? step : 0;
        if (ann.type === 'draw' && ann.points) {
          ann.points = ann.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
        } else if (LINE_TYPES.has(ann.type)) {
          ann.x1 = (ann.x1 ?? 0) + dx;
          ann.y1 = (ann.y1 ?? 0) + dy;
          ann.x2 = (ann.x2 ?? 0) + dx;
          ann.y2 = (ann.y2 ?? 0) + dy;
        } else {
          ann.x = clamp((ann.x ?? 0) + dx, 0, Math.max(0, editorState.pageWidthPt - (ann.w ?? 4)));
          ann.y = clamp((ann.y ?? 0) + dy, 0, Math.max(0, editorState.pageHeightPt - (ann.h ?? 4)));
        }
        pushHistory();
        this.renderOverlay(false);
      }
    });

    // Pointer events for single-pointer draw/move/resize
    const overlay = document.getElementById('pdfEdOverlayLayer');
    on(overlay, 'pointerdown', (e) => this.onPointerDown(e as PointerEvent));
    on(window, 'pointermove', (e) => this.onPointerMove(e as PointerEvent));
    on(window, 'pointerup', (e) => this.onPointerUp(e as PointerEvent));
    on(window, 'pointercancel', (e) => this.onPointerCancel(e as PointerEvent));

    // Smooth pinch-to-zoom & 2-finger pan on the stage container (mobile & tablets)
    const stage = document.getElementById('pdfEdStageContainer');
    on(
      stage,
      'touchstart',
      (e) => this.onStageTouchStart(e as TouchEvent),
      { passive: false }
    );
    on(
      stage,
      'touchmove',
      (e) => this.onStageTouchMove(e as TouchEvent),
      { passive: false }
    );
    on(
      stage,
      'touchend',
      (e) => this.onStageTouchEnd(e as TouchEvent),
      { passive: false }
    );
    on(
      stage,
      'touchcancel',
      (e) => this.onStageTouchEnd(e as TouchEvent),
      { passive: false }
    );

    // Desktop trackpad pinch / Ctrl+Wheel smooth zoom
    on(
      stage,
      'wheel',
      (e) => this.onStageWheel(e as WheelEvent),
      { passive: false }
    );
  },

  onStageTouchStart(e: TouchEvent) {
    if (!editorState.isOpen) return;
    if (e.touches.length < 2) return;

    // Immediately cancel any active single-finger drawing/dragging when a second finger lands
    cancelActiveDragWithoutCommit();
    editorState.touchStartHit = null;

    const stage = document.getElementById('pdfEdStageContainer');
    const wrap = document.getElementById('pdfEdPageWrapper');
    if (!stage || !wrap) return;

    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    if (dist < 4) return;

    const midClientX = (t0.clientX + t1.clientX) / 2;
    const midClientY = (t0.clientY + t1.clientY) / 2;
    const stageRect = stage.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();

    editorState.pinch = {
      active: true,
      startDist: dist,
      startZoom: editorState.zoom,
      targetZoom: editorState.zoom,
      startMidContentX: (midClientX - wrapRect.left) / editorState.zoom,
      startMidContentY: (midClientY - wrapRect.top) / editorState.zoom,
      startScrollLeft: stage.scrollLeft,
      startScrollTop: stage.scrollTop,
      lastMidClientX: midClientX,
      lastMidClientY: midClientY,
      stageRect,
      wrapOffsetLeft: wrap.offsetLeft,
      wrapOffsetTop: wrap.offsetTop,
    };

    wrap.style.willChange = 'transform';
    wrap.style.transformOrigin = '0 0';
    e.preventDefault();
  },

  onStageTouchMove(e: TouchEvent) {
    if (!editorState.isOpen || !editorState.pinch?.active) return;
    if (e.touches.length < 2) return;

    const stage = document.getElementById('pdfEdStageContainer');
    const wrap = document.getElementById('pdfEdPageWrapper');
    if (!stage || !wrap) return;

    e.preventDefault();
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    const midClientX = (t0.clientX + t1.clientX) / 2;
    const midClientY = (t0.clientY + t1.clientY) / 2;

    const p = editorState.pinch;
    const ratio = dist / Math.max(4, p.startDist);
    const targetZoom = clamp(p.startZoom * ratio, MIN_ZOOM, MAX_ZOOM);
    const visualScale = targetZoom / p.startZoom;

    p.targetZoom = targetZoom;
    p.lastMidClientX = midClientX;
    p.lastMidClientY = midClientY;

    // Anchor the pinch point smoothly using GPU transform + live pan offset
    const anchorX = midClientX - p.stageRect.left;
    const anchorY = midClientY - p.stageRect.top;
    const tx = anchorX + stage.scrollLeft - p.wrapOffsetLeft - p.startMidContentX * targetZoom;
    const ty = anchorY + stage.scrollTop - p.wrapOffsetTop - p.startMidContentY * targetZoom;

    wrap.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${visualScale.toFixed(4)})`;
    updateZoomLabel(targetZoom);
  },

  onStageTouchEnd(e: TouchEvent) {
    if (editorState.editingTextId && e.cancelable && !(e.target instanceof HTMLTextAreaElement)) e.preventDefault();
    if (!editorState.pinch?.active) return;
    if (e.touches.length >= 2) return;

    const stage = document.getElementById('pdfEdStageContainer');
    const p = editorState.pinch;
    editorState.pinch = null;

    const finalZoom = roundTo(clamp(p.targetZoom, MIN_ZOOM, MAX_ZOOM), 2);
    const anchorX = p.lastMidClientX - p.stageRect.left;
    const anchorY = p.lastMidClientY - p.stageRect.top;

    resetTemporaryScaleTransform();

    if (Math.abs(finalZoom - editorState.zoom) < 0.01) {
      if (stage) {
        stage.scrollLeft = p.wrapOffsetLeft + p.startMidContentX * editorState.zoom - anchorX;
        stage.scrollTop = p.wrapOffsetTop + p.startMidContentY * editorState.zoom - anchorY;
      }
      updateZoomLabel(editorState.zoom);
      return;
    }

    editorState.zoom = finalZoom;
    updateZoomLabel(finalZoom);
    this.renderCurrentPage(true).then(() => {
      if (!stage) return;
      const wrap = document.getElementById('pdfEdPageWrapper');
      if (!wrap) return;
      stage.scrollLeft = Math.max(0, wrap.offsetLeft + p.startMidContentX * finalZoom - anchorX);
      stage.scrollTop = Math.max(0, wrap.offsetTop + p.startMidContentY * finalZoom - anchorY);
    });
  },

  onStageWheel(e: WheelEvent) {
    if (!editorState.isOpen || (!e.ctrlKey && !e.metaKey)) return;
    const stage = document.getElementById('pdfEdStageContainer');
    const wrap = document.getElementById('pdfEdPageWrapper');
    if (!stage || !wrap) return;

    e.preventDefault();

    if (editorState.wheelBaseZoom === null) {
      const stageRect = stage.getBoundingClientRect();
      const wrapRect = wrap.getBoundingClientRect();
      editorState.wheelBaseZoom = editorState.zoom;
      editorState.wheelPreviewZoom = editorState.zoom;
      editorState.wheelAnchorX = e.clientX - stageRect.left;
      editorState.wheelAnchorY = e.clientY - stageRect.top;
      editorState.wheelContentX = (e.clientX - wrapRect.left) / editorState.zoom;
      editorState.wheelContentY = (e.clientY - wrapRect.top) / editorState.zoom;
      wrap.style.transformOrigin = '0 0';
      wrap.style.willChange = 'transform';
    }

    const factor = Math.exp(-e.deltaY * 0.0022);
    const nextZoom = clamp((editorState.wheelPreviewZoom ?? editorState.zoom) * factor, MIN_ZOOM, MAX_ZOOM);
    editorState.wheelPreviewZoom = nextZoom;

    const visualScale = nextZoom / editorState.wheelBaseZoom;
    const tx =
      editorState.wheelAnchorX + stage.scrollLeft - wrap.offsetLeft - editorState.wheelContentX * nextZoom;
    const ty =
      editorState.wheelAnchorY + stage.scrollTop - wrap.offsetTop - editorState.wheelContentY * nextZoom;
    wrap.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${visualScale.toFixed(4)})`;
    updateZoomLabel(nextZoom);

    if (editorState.wheelZoomTimer) window.clearTimeout(editorState.wheelZoomTimer);
    editorState.wheelZoomTimer = window.setTimeout(() => {
      editorState.wheelZoomTimer = null;
      const finalZoom = roundTo(clamp(editorState.wheelPreviewZoom ?? editorState.zoom, MIN_ZOOM, MAX_ZOOM), 2);
      const anchorX = editorState.wheelAnchorX;
      const anchorY = editorState.wheelAnchorY;
      const contentX = editorState.wheelContentX;
      const contentY = editorState.wheelContentY;
      editorState.wheelBaseZoom = null;
      editorState.wheelPreviewZoom = null;

      resetTemporaryScaleTransform();
      editorState.zoom = finalZoom;
      updateZoomLabel(finalZoom);
      this.renderCurrentPage(true).then(() => {
        const updatedWrap = document.getElementById('pdfEdPageWrapper');
        if (!updatedWrap || !editorState.isOpen) return;
        stage.scrollLeft = Math.max(0, updatedWrap.offsetLeft + contentX * finalZoom - anchorX);
        stage.scrollTop = Math.max(0, updatedWrap.offsetTop + contentY * finalZoom - anchorY);
      });
    }, 110);
  },

  async open(fileObj: UploadedFileItem, startPage = 1) {
    if (!fileObj?.bytes) {
      useAppStore.getState().showToast('Please load a PDF file first!', '#E11D48');
      return;
    }
    if ((fileObj.ext || '').toLowerCase() !== 'pdf' && fileObj.type !== 'application/pdf') {
      useAppStore.getState().showToast('Visual Click-to-Edit Studio works on PDF files.', '#E11D48');
      return;
    }

    // Release previous PDF document cleanly
    releaseActivePdfResources();

    const currentSession = session;
    this.init();
    document.getElementById('pdfEdStageContainer')?.scrollTo(0, 0);
    document.getElementById('pdfEdOverlayLayer')?.replaceChildren();
    editorState.totalPages = 0;
    editorState.file = fileObj;
    editorState.currentPage = clamp(startPage, 1, fileObj.pageCount || 1);
    editorState.selectedId = null;
    editorState.editingTextId = null;
    editorState.editingOrigSnapshot = null;
    editorState.existingTextBlocks = [];
    editorState.pinch = null;
    resetTemporaryScaleTransform();
    closeStampPopover();
    showMobileTextBar(null);

    const appState = useAppStore.getState();
    const saved = appState.visualEdits?.[fileObj.id] as Record<number, PdfAnnotation[]> | undefined;
    editorState.annotationsByPage = saved ? cloneAnnotations(saved) : {};
    editorState.history = [cloneAnnotations(editorState.annotationsByPage)];
    editorState.historyIndex = 0;
    updateUndoRedoButtons();

    const modal = document.getElementById('pdfEditorModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    editorState.isOpen = true;
    const canvas = document.getElementById('pdfEdBgCanvas') as HTMLCanvasElement | null;
    if (canvas) canvas.width = 0;
    editorState.lastTapTargetId = null;
    editorState.touchStartHit = null;

    const nameEl = document.getElementById('pdfEdFileName');
    if (nameEl) nameEl.textContent = fileObj.name;

    setStatusOverlay('Loading PDF...');

    try {
      const pdfjsLib = await getPdfJs();
      if (session !== currentSession) return;
      const loadingTask = pdfjsLib.getDocument({ ...getPdfDocumentInit(fileObj.bytes), fontExtraProperties: true });
      editorState.loadingTask = loadingTask;
      const doc = await loadingTask.promise;
      if (session !== currentSession) return;
      editorState.pdfDoc = doc;
      editorState.totalPages = doc.numPages;

      // Read first page dimensions to compute exact fit-width zoom BEFORE rendering canvas
      const page = await doc.getPage(editorState.currentPage);
      if (session !== currentSession) return;
      const baseVp = page.getViewport({ scale: 1.0 });
      editorState.pageWidthPt = baseVp.width;
      editorState.pageHeightPt = baseVp.height;
      editorState.fitWidthZoom = computeFitWidthZoom(baseVp.width);
      editorState.zoom = window.innerWidth < 768 ? editorState.fitWidthZoom : Math.min(1.15, editorState.fitWidthZoom);

      await this.renderCurrentPage(false);
      if (session !== currentSession) return;
    } catch (err) {
      if (session !== currentSession) return;
      const msg = (err as Error).message || 'Unknown error';
      setStatusOverlay(`Could not load PDF: ${msg}`, true);
      useAppStore.getState().showToast(`Could not load PDF in editor: ${msg}`, '#E11D48');
    }

    this.setActiveTool(editorState.existingTextBlocks.length > 0 ? 'edit-text' : 'select');
    this.syncStyleToolbar();
  },

  close(clearEdits = false) {
    cancelActiveDragWithoutCommit();
    editorState.pinch = null;
    editorState.dragMode = null;
    editorState.dragPointerId = null;
    editorState.editingTextId = null;
    editorState.editingOrigSnapshot = null;
    editorState.selectedId = null;
    resetTemporaryScaleTransform();
    closeStampPopover();
    showMobileTextBar(null);
    setStatusOverlay(null);

    if (clearEdits) editorState.annotationsByPage = {};
    editorState.isOpen = false;

    const modal = document.getElementById('pdfEditorModal');
    if (modal) {
      modal.style.height = '';
      modal.style.top = '';
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    releaseActivePdfResources();

    useAppStore.getState().closeEditor();
  },

  syncEditsToState() {
    cancelActiveDragWithoutCommit();
    if (!editorState.file) return;
    useAppStore
      .getState()
      .setVisualEditsForFile(editorState.file.id, cloneAnnotations(editorState.annotationsByPage));
  },

  async applyAndExport() {
    this.finishInlineTextEdit();
    this.syncEditsToState();
    const file = editorState.file;
    this.close(false);
    if (file) await editorCallbacks.onApplyAndExport?.(file);
  },

  fitToWidth() {
    const fit = computeFitWidthZoom(editorState.pageWidthPt);
    editorState.fitWidthZoom = fit;
    editorState.zoom = fit;
    updateZoomLabel(fit);
    this.renderCurrentPage(true).then(() => {
      const stage = document.getElementById('pdfEdStageContainer');
      if (stage) {
        stage.scrollLeft = 0;
        stage.scrollTop = 0;
      }
    });
  },

  setActiveTool(toolName: EditorTool, keepInlineEdit = false) {
    if (!keepInlineEdit) {
      this.finishInlineTextEdit();
    }
    editorState.activeTool = toolName;
    if (toolName !== 'select' && !keepInlineEdit) {
      editorState.selectedId = null;
    }

    document.querySelectorAll('[data-ed-tool]').forEach((btn) => {
      const t = btn.getAttribute('data-ed-tool');
      if (t === toolName) {
        btn.classList.add('bg-violet-600', 'text-white', 'shadow-md');
        btn.classList.remove('text-slate-700', 'dark:text-slate-200', 'hover:bg-slate-100', 'dark:hover:bg-gray-800');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.classList.remove('bg-violet-600', 'text-white', 'shadow-md');
        btn.classList.add('text-slate-700', 'dark:text-slate-200', 'hover:bg-slate-100', 'dark:hover:bg-gray-800');
        btn.setAttribute('aria-pressed', 'false');
      }
    });

    const overlay = document.getElementById('pdfEdOverlayLayer');
    if (overlay) {
      if (toolName === 'select') overlay.style.cursor = 'default';
      else if (toolName === 'text' || toolName === 'edit-text') overlay.style.cursor = 'text';
      else overlay.style.cursor = 'crosshair';
    }
    updateStageTouchAction();

    const hint = document.getElementById('pdfEdToolHint');
    if (hint) {
      const textCount = editorState.existingTextBlocks.length;
      const hints: Record<string, string> = {
        select: 'Tap or click to select, drag to move, double-click text to edit. Pinch or Ctrl+Scroll to zoom.',
        'edit-text':
          textCount > 0
            ? `Click any of the ${textCount} detected text blocks to edit in place — font & size are preserved.`
            : 'No selectable text detected on this page (scanned/image PDF). Use Add Text or Whiteout instead.',
        text: 'Click anywhere on the page to add a new text box.',
        highlight: 'Drag across text or an area to apply a translucent highlight.',
        underline: 'Drag horizontally under text to add an underline.',
        strike: 'Drag horizontally across text to strike it out.',
        draw: 'Drag to draw freehand ink annotations. Use two fingers to zoom/pan.',
        rect: 'Drag on the page to draw a rectangle.',
        circle: 'Drag on the page to draw an ellipse / circle.',
        line: 'Drag to draw a straight line.',
        arrow: 'Drag from start to end to draw an arrow.',
        check: 'Click anywhere to place a green checkmark (✓).',
        cross: 'Click anywhere to place a red cross (✕).',
        whiteout: 'Drag over any unwanted area to cover it with a clean white box.',
      };
      hint.textContent = hints[toolName] || '';
    }

    this.syncStyleToolbar();
    this.renderOverlay(true);
  },

  setZoom(newZoom: number) {
    applyZoomKeepingPoint(newZoom);
  },

  async goToPage(pageNum: number) {
    if (pageNum < 1 || pageNum > editorState.totalPages) return;
    this.finishInlineTextEdit();
    cancelActiveDragWithoutCommit();
    editorState.lastTapTargetId = null;
    editorState.touchStartHit = null;
    editorState.currentPage = pageNum;
    editorState.selectedId = null;
    editorState.existingTextBlocks = [];
    this.syncStyleToolbar();
    this.renderOverlay(true);
    await this.renderCurrentPage(false);
    document.getElementById('pdfEdStageContainer')?.scrollTo(0, 0);
  },

  async renderCurrentPage(skipTextExtraction = false): Promise<void> {
    if (!editorState.pdfDoc || !editorState.isOpen) return;
    cancelActiveDragWithoutCommit();
    this.finishInlineTextEdit();
    editorState.activeRenderTask?.cancel();
    editorState.activeRenderTask = null;
    editorState.rendering = true;
    const doc = editorState.pdfDoc;
    const wrap = document.getElementById('pdfEdPageWrapper');
    if (wrap) wrap.inert = true;
    const myToken = ++editorState.renderToken;
    const wasFit = editorState.zoom === editorState.fitWidthZoom;
    const renderPageNum = editorState.currentPage;

    try {
      const pdfjsLib = await getPdfJs();
      const page = await doc.getPage(renderPageNum);
      if (myToken !== editorState.renderToken || !editorState.isOpen) return;

      const baseVp = page.getViewport({ scale: 1.0 });
      editorState.pageWidthPt = baseVp.width;
      editorState.pageHeightPt = baseVp.height;
      editorState.fitWidthZoom = computeFitWidthZoom(baseVp.width);

      if (wasFit) editorState.zoom = editorState.fitWidthZoom;
      const renderZoom = editorState.zoom;
      const { cssW, cssH, renderScale } = computeSafeCanvasScale(
        baseVp.width,
        baseVp.height,
        renderZoom,
        window.devicePixelRatio || 1,
        isTouchDevice()
      );

      const bgCanvas = document.getElementById('pdfEdBgCanvas') as HTMLCanvasElement | null;
      const stageWrap = document.getElementById('pdfEdPageWrapper');
      const overlay = document.getElementById('pdfEdOverlayLayer');

      if (stageWrap) {
        stageWrap.style.width = `${cssW}px`;
        stageWrap.style.height = `${cssH}px`;
      }
      if (overlay) {
        overlay.style.width = `${cssW}px`;
        overlay.style.height = `${cssH}px`;
      }

      if (bgCanvas) {
        const renderVp = page.getViewport({ scale: renderScale });
        const nextW = Math.max(1, Math.floor(renderVp.width));
        const nextH = Math.max(1, Math.floor(renderVp.height));
        bgCanvas.width = nextW;
        bgCanvas.height = nextH;
        bgCanvas.style.width = `${cssW}px`;
        bgCanvas.style.height = `${cssH}px`;

        const ctx = bgCanvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, nextW, nextH);
          const task = page.render({ canvas: bgCanvas, canvasContext: ctx, viewport: renderVp });
          editorState.activeRenderTask = task;
          await task.promise;
          if (editorState.activeRenderTask === task) editorState.activeRenderTask = null;
        }
      }

      if (myToken !== editorState.renderToken || !editorState.isOpen) return;

      if (!skipTextExtraction || editorState.existingTextBlocks.length === 0) {
        const blocks = await extractClickableTextBlocks(page, baseVp, pdfjsLib);
        if (myToken !== editorState.renderToken) return;
        editorState.existingTextBlocks = blocks;
        refreshSourceFonts();
      }

      const pageCounter = document.getElementById('pdfEdPageCounter');
      if (pageCounter) pageCounter.textContent = `${editorState.currentPage} / ${editorState.totalPages}`;

      updateZoomLabel(editorState.zoom);
      this.renderOverlay(true);
      setStatusOverlay(null);
      if (wrap) wrap.inert = false;
    } catch (err) {
      if (myToken === editorState.renderToken) {
        setStatusOverlay(`Could not render page ${renderPageNum}: ${(err as Error).message}`, true);
      }
    } finally {
      if (myToken === editorState.renderToken) editorState.rendering = false;
    }
  },

  clientToPdfPt(clientX: number, clientY: number): PdfPoint {
    const overlay = document.getElementById('pdfEdOverlayLayer');
    if (!overlay) return { x: 0, y: 0 };
    const rect = overlay.getBoundingClientRect();
    const scaleX = rect.width > 0 ? editorState.pageWidthPt / rect.width : 1 / editorState.zoom;
    const scaleY = rect.height > 0 ? editorState.pageHeightPt / rect.height : 1 / editorState.zoom;
    return {
      x: clamp((clientX - rect.left) * scaleX, 0, editorState.pageWidthPt),
      y: clamp((clientY - rect.top) * scaleY, 0, editorState.pageHeightPt),
    };
  },

  syncStyleToolbar() {
    const anns = getPageAnns();
    const sel = anns.find((a) => a.id === editorState.selectedId);

    const ff = document.getElementById('pdfEdFontFamily') as HTMLSelectElement | null;
    const fs = document.getElementById('pdfEdFontSize') as HTMLInputElement | null;
    const col = document.getElementById('pdfEdColor') as HTMLInputElement | null;
    const fill = document.getElementById('pdfEdFillColor') as HTMLInputElement | null;
    const sw = document.getElementById('pdfEdStrokeWidth') as HTMLSelectElement | null;
    const boldBtn = document.getElementById('pdfEdBoldBtn');
    const italicBtn = document.getElementById('pdfEdItalicBtn');
    const delBtn = document.getElementById('pdfEdDeleteSelectedBtn');

    if (ff) {
      let original = ff.querySelector<HTMLOptionElement>('option[value="original"]');
      if (sel?.sourceFont && hasFontProgram(sel.sourceFont)) {
        if (!original) {
          original = new Option('', 'original');
          ff.prepend(original);
        }
        original.text = sel.sourceFont.name;
      } else original?.remove();
      ff.value = sel && sourceProgram(sel) ? 'original' : sel?.fontFamily || editorState.style.fontFamily;
    }
    if (fs && document.activeElement !== fs) {
      const fSize = sel?.fontSize ?? editorState.style.fontSize;
      fs.value = String(roundTo(fSize, 1));
    }
    if (col) col.value = normalizeHexColor(sel?.color || editorState.style.color, '#1E293B');
    if (fill) fill.value = normalizeHexColor(sel?.fillColor || editorState.style.fillColor, '#FEF08A');
    if (sw) sw.value = String(sel?.strokeWidth || editorState.style.strokeWidth);

    const isBold = sel ? !!sel.bold : editorState.style.bold;
    const isItalic = sel ? !!sel.italic : editorState.style.italic;
    boldBtn?.classList.toggle('bg-violet-600', isBold);
    boldBtn?.classList.toggle('text-white', isBold);
    italicBtn?.classList.toggle('bg-violet-600', isItalic);
    italicBtn?.classList.toggle('text-white', isItalic);
    delBtn?.classList.toggle('hidden', !sel && !editorState.editingTextId);
  },

  updateSelectedStyle(prop: keyof EditorStyle, val: string | number | boolean, recordHistory = true) {
    const sel = editorState.selectedId
      ? getPageAnns().find((a) => a.id === editorState.selectedId)
      : undefined;

    if (sel) {
      if (prop === 'fontFamily' && sel.sourceFont) {
        sel.overrideFont = val !== 'original';
        if (!sel.overrideFont) {
          sel.bold = sel.sourceFont.bold;
          sel.italic = sel.sourceFont.italic;
          val = classifyPdfFont(sel.sourceFont.name).fontFamily;
        }
      }
      (sel as unknown as Record<string, unknown>)[prop] = val;
      // Only update global default style when NOT tweaking a tiny replace-text block
      if (sel.type !== 'replace-text' || prop === 'color') {
        (editorState.style as unknown as Record<string, unknown>)[prop] = val;
      }
      if (sel.type === 'text' || sel.type === 'replace-text') {
        updateLiveTextPreview(sel);
      } else {
        this.renderOverlay(false);
      }
      if (recordHistory && !editorState.editingTextId) pushHistory();
    } else {
      (editorState.style as unknown as Record<string, unknown>)[prop] = val;
    }
    this.syncStyleToolbar();
  },

  toggleSelectedStyle(prop: 'bold' | 'italic') {
    const sel = editorState.selectedId
      ? getPageAnns().find((a) => a.id === editorState.selectedId)
      : undefined;

    if (sel) {
      sel[prop] = !sel[prop];
      if (sel.type !== 'replace-text') {
        editorState.style[prop] = sel[prop];
      }
      if (sel.type === 'text' || sel.type === 'replace-text') {
        updateLiveTextPreview(sel);
      } else {
        this.renderOverlay(false);
      }
      if (!editorState.editingTextId) pushHistory();
    } else {
      editorState.style[prop] = !editorState.style[prop];
    }
    this.syncStyleToolbar();
  },

  deleteEditingOrSelected() {
    const targetId = editorState.editingTextId || editorState.selectedId;
    if (!targetId) return;
    const anns = getPageAnns();
    const idx = anns.findIndex((a) => a.id === targetId);
    if (idx !== -1) {
      anns.splice(idx, 1);
      editorState.selectedId = null;
      editorState.editingTextId = null;
      editorState.editingOrigSnapshot = null;
      showMobileTextBar(null);
      pushHistory();
      this.syncStyleToolbar();
      this.renderOverlay(true);
    }
  },

  deleteSelected() {
    this.deleteEditingOrSelected();
  },

  undo() {
    this.finishInlineTextEdit();
    if (editorState.historyIndex <= 0) return;
    editorState.editingTextId = null;
    editorState.editingOrigSnapshot = null;
    showMobileTextBar(null);
    editorState.historyIndex--;
    editorState.annotationsByPage = cloneAnnotations(editorState.history[editorState.historyIndex]);
    refreshSourceFonts();
    editorState.selectedId = null;
    updateUndoRedoButtons();
    this.syncStyleToolbar();
    this.renderOverlay(true);
  },

  redo() {
    this.finishInlineTextEdit();
    if (editorState.historyIndex >= editorState.history.length - 1) return;
    editorState.editingTextId = null;
    editorState.editingOrigSnapshot = null;
    showMobileTextBar(null);
    editorState.historyIndex++;
    editorState.annotationsByPage = cloneAnnotations(editorState.history[editorState.historyIndex]);
    refreshSourceFonts();
    editorState.selectedId = null;
    updateUndoRedoButtons();
    this.syncStyleToolbar();
    this.renderOverlay(true);
  },

  renderTextHitsLayer(hitsLayer: HTMLElement) {
    hitsLayer.innerHTML = '';
    const z = editorState.zoom;

    if (editorState.activeTool !== 'edit-text' && editorState.activeTool !== 'select') {
      hitsLayer.style.pointerEvents = 'none';
      return;
    }

    const anns = getPageAnns();
    const replacedIds = new Set(anns.filter((a) => a.origId).map((a) => a.origId!));

    for (const blk of editorState.existingTextBlocks) {
      if (replacedIds.has(blk.id)) continue;
      const hit = document.createElement('div');
      hit.style.pointerEvents = 'auto';

      const pad = Math.min(2, Math.max(0.5, blk.fontSize * 0.12)) * z;
      hit.style.left = `${Math.max(0, blk.x * z - pad)}px`;
      hit.style.top = `${Math.max(0, blk.y * z - pad)}px`;
      hit.style.width = `${Math.max(8, blk.w * z + pad * 2)}px`;
      hit.style.height = `${Math.max(8, blk.h * z + pad * 2)}px`;

      if (editorState.activeTool === 'edit-text') {
        hit.className =
          'absolute border border-dashed border-violet-500/50 bg-violet-500/5 hover:bg-violet-500/18 hover:border-violet-600 cursor-text transition-colors rounded-[2px]';
        hit.title = `${blk.sourceFont?.name || blk.fontFamily} ${roundTo(blk.fontSize, 1)}pt — Tap to edit: ${blk.text}`;
        hit.style.touchAction = 'pan-x pan-y';

        // Use click-style activation with movement threshold so finger scrolling never opens text edits!
        hit.addEventListener('pointerdown', (e) => {
          if (e.pointerType === 'touch') {
            editorState.touchStartHit = { blk, x: e.clientX, y: e.clientY, time: Date.now() };
          }
        });
        hit.addEventListener('pointerup', (e) => {
          if (e.pointerType !== 'touch') return;
          const start = editorState.touchStartHit;
          editorState.touchStartHit = null;
          if (!start || start.blk.id !== blk.id || editorState.pinch?.active) return;
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10 && Date.now() - start.time < 500) {
            e.stopPropagation();
            this.startEditExistingText(blk);
          }
        });
        hit.addEventListener('click', (e) => {
          if ((e as PointerEvent).pointerType === 'touch') return;
          e.stopPropagation();
          this.startEditExistingText(blk);
        });
      } else {
        hit.className =
          'absolute hover:outline hover:outline-1 hover:outline-dashed hover:outline-violet-400 cursor-text rounded-[2px]';
        hit.title = `Double-click or double-tap to edit (${blk.sourceFont?.name || blk.fontFamily} ${roundTo(blk.fontSize, 1)}pt)`;
        hit.style.touchAction = 'pan-x pan-y';
        hit.addEventListener('dblclick', (e) => {
          if (editorState.editingTextId) return;
          e.stopPropagation();
          this.startEditExistingText(blk);
        });
        hit.addEventListener('pointerup', (e) => {
          if (e.pointerType !== 'touch' || editorState.pinch?.active) return;
          const now = Date.now();
          if (editorState.lastTapTargetId === blk.id && now - editorState.lastTapTime < 380) {
            e.stopPropagation();
            editorState.lastTapTime = 0;
            editorState.lastTapTargetId = null;
            this.startEditExistingText(blk);
          } else {
            editorState.lastTapTime = now;
            editorState.lastTapTargetId = blk.id;
          }
        });
      }

      hitsLayer.appendChild(hit);
    }
  },

  renderOverlay(rebuildHits = false) {
    const { overlay, hitsLayer, svgLayer, annsLayer } = getOverlayLayers();
    if (!overlay || !hitsLayer || !svgLayer || !annsLayer) return;

    const z = editorState.zoom;
    if (rebuildHits) {
      this.renderTextHitsLayer(hitsLayer);
    }

    // Rebuild SVG layer
    svgLayer.setAttribute('viewBox', `0 0 ${editorState.pageWidthPt} ${editorState.pageHeightPt}`);
    svgLayer.innerHTML = '';
    const svgNS = 'http://www.w3.org/2000/svg';

    const anns = getPageAnns();
    editorState.activeSvgPathEl = null;
    editorState.activeSvgLineEl = null;
    editorState.activeSvgArrowEl = null;

    for (const ann of anns) {
      if (ann.type === 'draw' && ann.points && ann.points.length > 0) {
        const path = document.createElementNS(svgNS, 'path');
        const d =
          ann.points.length === 1
            ? `M ${ann.points[0].x.toFixed(1)} ${ann.points[0].y.toFixed(1)} L ${(ann.points[0].x + 0.1).toFixed(1)} ${ann.points[0].y.toFixed(1)}`
            : ann.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', ann.color || '#1E293B');
        path.setAttribute('stroke-width', String(ann.strokeWidth || 3));
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        if (ann.id === editorState.selectedId) editorState.activeSvgPathEl = path;
        svgLayer.appendChild(path);
      } else if (LINE_TYPES.has(ann.type)) {
        const x1 = ann.x1 ?? 0;
        const y1 = ann.y1 ?? 0;
        const x2 = ann.x2 ?? 0;
        const y2 = ann.y2 ?? 0;
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', String(x1));
        line.setAttribute('y1', String(y1));
        line.setAttribute('x2', String(x2));
        line.setAttribute('y2', String(y2));
        line.setAttribute('stroke', ann.color || '#E11D48');
        line.setAttribute('stroke-width', String(ann.strokeWidth || 2.5));
        line.setAttribute('stroke-linecap', 'round');
        if (ann.id === editorState.selectedId) editorState.activeSvgLineEl = line;
        svgLayer.appendChild(line);

        if (ann.type === 'arrow') {
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const headLen = 10 + (ann.strokeWidth || 2);
          const p1x = x2 - headLen * Math.cos(angle - Math.PI / 6);
          const p1y = y2 - headLen * Math.sin(angle - Math.PI / 6);
          const p2x = x2 - headLen * Math.cos(angle + Math.PI / 6);
          const p2y = y2 - headLen * Math.sin(angle + Math.PI / 6);
          const poly = document.createElementNS(svgNS, 'polygon');
          poly.setAttribute('points', `${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`);
          poly.setAttribute('fill', ann.color || '#E11D48');
          if (ann.id === editorState.selectedId) editorState.activeSvgArrowEl = poly;
          svgLayer.appendChild(poly);
        }
      }
    }

    // Rebuild annotation DOM layer
    annsLayer.innerHTML = '';
    editorState.activeAnnBoxEl = null;

    for (const ann of anns) {
      const isSel = ann.id === editorState.selectedId;
      const isEditing = ann.id === editorState.editingTextId;
      const box = document.createElement('div');
      box.setAttribute('data-ann-id', ann.id);
      if (isSel) editorState.activeAnnBoxEl = box;

      const { bx, by, bw, bh } = getAnnBoundingBox(ann);
      box.style.position = 'absolute';
      box.style.left = `${bx * z}px`;
      box.style.top = `${by * z}px`;
      box.style.width = `${bw * z}px`;
      box.style.height = `${bh * z}px`;
      box.style.boxSizing = 'border-box';
      box.style.pointerEvents = DRAW_TOOLS.has(editorState.activeTool) ? 'none' : 'auto';
      box.style.touchAction = editorState.activeTool === 'select' && isSel ? 'none' : 'pan-x pan-y';
      box.style.cursor = editorState.activeTool === 'select' ? 'move' : 'inherit';

      if (ann.type === 'text' || ann.type === 'replace-text') {
        if (ann.type === 'replace-text') {
          // Moving or growing a replacement must never move its source cover.
          const mask = ann.mask ?? { x: bx, y: by, w: bw, h: bh };
          const cover = document.createElement('div');
          Object.assign(cover.style, {
            position: 'absolute', pointerEvents: 'none', backgroundColor: ann.bgColor || '#FFFFFF',
            left: `${mask.x * z}px`, top: `${mask.y * z}px`,
            width: `${mask.w * z}px`, height: `${mask.h * z}px`,
          });
          annsLayer.appendChild(cover);
        }
        const fPx = Math.max(1, (ann.fontSize || 14) * z);
        const useBarOnMobile = isEditing && shouldUseMobileEditBar(ann);

        if (isEditing && !useBarOnMobile) {
          const ta = document.createElement('textarea');
          ta.setAttribute('data-ann-text', '1');
          ta.value = ann.text || '';
          ta.className =
            'w-full h-full resize-none bg-transparent outline outline-2 outline-violet-600 rounded-[2px] p-0 m-0 border-0 shadow-none';
          applyTextFace(ta, ann);
          ta.style.fontSize = `${fPx}px`;
          ta.style.lineHeight = '1.15';
          ta.style.display = 'block';
          ta.style.color = ann.color || '#1E293B';
          ta.style.paddingLeft = `${z}px`;
          ta.style.overflow = 'auto';
          ta.style.userSelect = 'text';
          ta.addEventListener('pointerdown', (e) => e.stopPropagation());
          ta.addEventListener('input', () => {
            ann.text = ta.value;
            if (ta.scrollHeight > box.clientHeight + 2) {
              const newH = Math.ceil(ta.scrollHeight / z) + 1;
              ann.h = Math.max(ann.h || (ann.fontSize || 14) * 1.15, newH);
              box.style.height = `${ann.h * z}px`;
            }
            if (ta.scrollWidth > box.clientWidth + 2) {
              const newW = Math.min(
                editorState.pageWidthPt - (ann.x || 0),
                Math.ceil(ta.scrollWidth / z) + 4
              );
              ann.w = Math.max(ann.w || 12, newW);
              box.style.width = `${ann.w * z}px`;
            }
          });
          ta.addEventListener('blur', (e) => {
            const rel = (e as FocusEvent).relatedTarget as HTMLElement | null;
            if (
              editorState.toolbarInteracting ||
              rel?.closest('#pdfEdHeader') ||
              rel?.closest('#pdfEdMobileTextBar')
            ) {
              return;
            }
            this.finishInlineTextEdit();
          });
          box.appendChild(ta);
          setTimeout(() => {
            if (editorState.editingTextId === ann.id) {
              ta.focus();
              ta.select();
            }
          }, 15);
        } else {
          const span = document.createElement('div');
          span.setAttribute('data-ann-text', '1');
          span.textContent = layoutText(ann).join('\n');
          span.className = 'w-full h-full overflow-hidden whitespace-pre select-none';
          applyTextFace(span, ann);
          span.style.fontSize = `${fPx}px`;
          span.style.lineHeight = '1.15';
          span.style.color = ann.color || '#1E293B';
          span.style.paddingLeft = `${z}px`;
          box.appendChild(span);
          if (isEditing && useBarOnMobile) {
            box.style.outline = '2px solid #7C3AED';
            box.style.outlineOffset = '1px';
          }
        }

      } else if (ann.type === 'highlight') {
        box.style.backgroundColor = ann.fillColor || '#FEF08A';
        box.style.opacity = '0.42';
      } else if (ann.type === 'whiteout') {
        box.style.backgroundColor = '#FFFFFF';
        box.style.border = isSel ? '1px solid #7C3AED' : '1px dashed rgba(148,163,184,0.4)';
      } else if (ann.type === 'rect') {
        box.style.border = `${Math.max(1, (ann.strokeWidth || 2) * z)}px solid ${ann.color || '#7C3AED'}`;
        box.style.backgroundColor =
          ann.fillColor && ann.fillColor !== 'transparent' ? `${ann.fillColor}33` : 'transparent';
      } else if (ann.type === 'circle') {
        box.style.borderRadius = '50%';
        box.style.border = `${Math.max(1, (ann.strokeWidth || 2) * z)}px solid ${ann.color || '#7C3AED'}`;
        box.style.backgroundColor =
          ann.fillColor && ann.fillColor !== 'transparent' ? `${ann.fillColor}33` : 'transparent';
      } else if (ann.type === 'check') {
        const inner = document.createElement('div');
        inner.className = 'w-full h-full flex items-center justify-center font-black select-none';
        inner.style.color = ann.color || '#16A34A';
        inner.style.fontSize = `${Math.round(bh * z * 0.85)}px`;
        inner.style.lineHeight = '1';
        inner.textContent = '✓';
        box.appendChild(inner);
      } else if (ann.type === 'cross') {
        const inner = document.createElement('div');
        inner.className = 'w-full h-full flex items-center justify-center font-black select-none';
        inner.style.color = ann.color || '#E11D48';
        inner.style.fontSize = `${Math.round(bh * z * 0.85)}px`;
        inner.style.lineHeight = '1';
        inner.textContent = '✕';
        box.appendChild(inner);
      } else if (ann.type === 'stamp') {
        box.style.border = `${Math.max(2, 2.5 * z)}px solid ${ann.color || '#E11D48'}`;
        box.style.borderRadius = `${6 * z}px`;
        box.style.backgroundColor = 'rgba(255,255,255,0.9)';
        const inner = document.createElement('div');
        inner.className =
          'w-full h-full flex items-center justify-center font-extrabold tracking-widest select-none px-1 whitespace-nowrap overflow-hidden';
        inner.style.color = ann.color || '#E11D48';
        inner.style.fontSize = `${Math.round((ann.fontSize || 18) * z)}px`;
        inner.textContent = ann.text || 'APPROVED';
        box.appendChild(inner);
      } else if (ann.type === 'image') {
        const img = document.createElement('img');
        img.src = ann.dataUrl || '';
        img.alt = '';
        img.draggable = false;
        img.className = 'w-full h-full object-contain pointer-events-none select-none';
        box.appendChild(img);
      }

      if (isSel && !isEditing && editorState.activeTool === 'select') {
        box.style.outline = '2px solid #7C3AED';
        box.style.outlineOffset = '1px';
        if (!VECTOR_TYPES.has(ann.type)) {
          (['nw', 'ne', 'sw', 'se'] as const).forEach((corner) => {
            const handle = document.createElement('div');
            handle.className =
              'absolute w-4 h-4 sm:w-3 sm:h-3 bg-white border-2 border-violet-600 rounded-full shadow-md';
            handle.style.cursor = `${corner}-resize`;
            handle.style.touchAction = 'none';
            handle.style.pointerEvents = 'auto';
            if (corner.includes('n')) handle.style.top = '-8px';
            if (corner.includes('s')) handle.style.bottom = '-8px';
            if (corner.includes('w')) handle.style.left = '-8px';
            if (corner.includes('e')) handle.style.right = '-8px';
            handle.addEventListener('pointerdown', (e) => {
              e.stopPropagation();
              if (editorState.pinch?.active) return;
              editorState.dragMode = 'resize';
              editorState.dragPointerId = e.pointerId;
              editorState.dragMoved = false;
              editorState.resizeHandle = corner;
              editorState.dragStartPt = this.clientToPdfPt(e.clientX, e.clientY);
              editorState.dragOrigAnn = cloneAnnotation(ann);
              updateStageTouchAction();
            });
            box.appendChild(handle);
          });
        }
      }

      annsLayer.appendChild(box);
    }
  },

  enterTextEditMode(ann: PdfAnnotation) {
    editorState.selectedId = ann.id;
    editorState.editingTextId = ann.id;
    editorState.editingOrigSnapshot = cloneAnnotation(ann);
    this.syncStyleToolbar();
    this.renderOverlay(false);
    showMobileTextBar(ann);
  },

  startEditExistingText(blk: TextBlock) {
    this.finishInlineTextEdit();
    const { bgColor, fgColor } = sampleBlockColors(blk);
    const ann = createReplaceTextAnnotation(
      blk,
      bgColor,
      fgColor,
      editorState.pageWidthPt,
      editorState.pageHeightPt
    );
    getPageAnns().push(ann);
    editorState.selectedId = ann.id;
    editorState.editingTextId = ann.id;
    editorState.editingOrigSnapshot = cloneAnnotation(ann);
    this.setActiveTool('select', true);
    this.syncStyleToolbar();
    this.renderOverlay(true);
    showMobileTextBar(ann);
  },

  finishInlineTextEdit() {
    if (!editorState.editingTextId) return;
    const editingId = editorState.editingTextId;
    const origSnap = editorState.editingOrigSnapshot;
    editorState.editingTextId = null;
    editorState.editingOrigSnapshot = null;
    showMobileTextBar(null);

    const anns = getPageAnns();
    const idx = anns.findIndex((a) => a.id === editingId);
    let changed = false;
    if (idx !== -1) {
      const ann = anns[idx];
      const isNew = !editorState.history[editorState.historyIndex]?.[editorState.currentPage]?.some(a => a.id === ann.id);
      const unchanged = origSnap && JSON.stringify(ann) === JSON.stringify(origSnap);
      if (isNew && unchanged) {
        // Opening a text block for inspection must leave the original PDF untouched.
        anns.splice(idx, 1);
        editorState.selectedId = null;
      } else if (ann.type !== 'replace-text' && !ann.text?.trim()) {
        anns.splice(idx, 1);
        editorState.selectedId = null;
        changed = true;
      } else if (!unchanged) {
        changed = true;
      }
    }

    if (changed) {
      const ann = anns.find(a => a.id === editingId);
      if (ann) fitTextHeight(ann);
      pushHistory();
    }
    this.syncStyleToolbar();
    this.renderOverlay(true);
  },

  onPointerDown(e: PointerEvent) {
    if (!editorState.isOpen || editorState.pinch?.active) return;
    if (!e.isPrimary || editorState.dragMode || editorState.rendering || !editorState.pdfDoc) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (editorState.editingTextId) {
      this.finishInlineTextEdit();
      return;
    }

    closeStampPopover();
    const pt = this.clientToPdfPt(e.clientX, e.clientY);
    const tool = editorState.activeTool;

    if (tool === 'edit-text') {
      const id = (e.target as Element).closest('[data-ann-id]')?.getAttribute('data-ann-id');
      const ann = getPageAnns().find(a => a.id === id);
      if (ann && (ann.type === 'text' || ann.type === 'replace-text')) this.enterTextEditMode(ann);
      return;
    }
    if (tool === 'select') {
      const annEl = (e.target as HTMLElement | null)?.closest('[data-ann-id]');
      if (annEl) {
        const id = annEl.getAttribute('data-ann-id');
        editorState.selectedId = id;
        const ann = getPageAnns().find((a) => a.id === id);
        if (ann) {
          editorState.dragMode = 'move';
          editorState.dragPointerId = e.pointerId;
          editorState.dragMoved = false;
          editorState.dragStartPt = pt;
          editorState.dragOrigAnn = cloneAnnotation(ann);
          updateStageTouchAction();
          this.syncStyleToolbar();
          this.renderOverlay(false);
        }
        return;
      }
      if (editorState.selectedId) {
        editorState.selectedId = null;
        this.syncStyleToolbar();
        this.renderOverlay(false);
      }
      return;
    }

    if (tool === 'text') {
      const fSize = clamp(editorState.style.fontSize || 14, MIN_FONT_SIZE, MAX_FONT_SIZE);
      const ann: PdfAnnotation = {
        id: uid(),
        type: 'text',
        x: clamp(pt.x, 0, Math.max(0, editorState.pageWidthPt - 60)),
        y: clamp(pt.y - fSize * 0.5, 0, Math.max(0, editorState.pageHeightPt - fSize * 1.4)),
        w: Math.min(180, Math.max(60, editorState.pageWidthPt - pt.x - 4)),
        h: Math.max(24, fSize * 1.5),
        text: '',
        fontFamily: editorState.style.fontFamily,
        fontSize: fSize,
        bold: editorState.style.bold,
        italic: editorState.style.italic,
        color: editorState.style.color,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      editorState.editingTextId = ann.id;
      editorState.editingOrigSnapshot = null;
      this.setActiveTool('select', true);
      this.syncStyleToolbar();
      this.renderOverlay(false);
      showMobileTextBar(ann);
      return;
    }

    if (tool === 'check' || tool === 'cross') {
      const ann: PdfAnnotation = {
        id: uid(),
        type: tool,
        x: clamp(pt.x - 14, 0, editorState.pageWidthPt - 28),
        y: clamp(pt.y - 14, 0, editorState.pageHeightPt - 28),
        w: 28,
        h: 28,
        color: tool === 'check' ? '#16A34A' : '#E11D48',
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      pushHistory();
      this.setActiveTool('select');
      this.syncStyleToolbar();
      this.renderOverlay(false);
      return;
    }

    if (tool === 'draw') {
      editorState.dragMode = 'draw';
      editorState.dragPointerId = e.pointerId;
      editorState.dragMoved = false;
      editorState.activeDrawPoints = [{ x: pt.x, y: pt.y }];
      const ann: PdfAnnotation = {
        id: uid(),
        type: 'draw',
        points: editorState.activeDrawPoints,
        color: editorState.style.color,
        strokeWidth: editorState.style.strokeWidth,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      this.renderOverlay(false);
      return;
    }

    if (['highlight', 'rect', 'circle', 'whiteout'].includes(tool)) {
      editorState.dragMode = 'create-box';
      editorState.dragPointerId = e.pointerId;
      editorState.dragMoved = false;
      editorState.dragStartPt = pt;
      const ann: PdfAnnotation = {
        id: uid(),
        type: tool,
        x: pt.x,
        y: pt.y,
        w: 2,
        h: 2,
        color: editorState.style.color,
        fillColor: tool === 'highlight' ? editorState.style.fillColor : 'transparent',
        strokeWidth: editorState.style.strokeWidth,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      this.renderOverlay(false);
      return;
    }

    if (LINE_TYPES.has(tool)) {
      editorState.dragMode = 'create-line';
      editorState.dragPointerId = e.pointerId;
      editorState.dragMoved = false;
      editorState.dragStartPt = pt;
      const ann: PdfAnnotation = {
        id: uid(),
        type: tool,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        color: tool === 'underline' ? '#2563EB' : tool === 'strike' ? '#E11D48' : editorState.style.color,
        strokeWidth: tool === 'underline' || tool === 'strike' ? 2 : editorState.style.strokeWidth,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      this.renderOverlay(false);
    }
  },

  onPointerMove(e: PointerEvent) {
    if (!editorState.isOpen || !editorState.dragMode || editorState.pinch?.active) return;
    if (editorState.dragPointerId !== null && e.pointerId !== editorState.dragPointerId) return;

    const pt = this.clientToPdfPt(e.clientX, e.clientY);
    const ann = getPageAnns().find((a) => a.id === editorState.selectedId);
    if (!ann) return;

    const z = editorState.zoom;

    if (editorState.dragMode === 'move' && editorState.dragStartPt && editorState.dragOrigAnn) {
      const dx = pt.x - editorState.dragStartPt.x;
      const dy = pt.y - editorState.dragStartPt.y;
      if (!editorState.dragMoved && Math.hypot(dx, dy) * z < 2) return;
      editorState.dragMoved = true;
      const orig = editorState.dragOrigAnn;

      if (ann.type === 'draw' && orig.points) {
        ann.points = orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
        updateVectorDomElements(ann);
      } else if (LINE_TYPES.has(ann.type)) {
        ann.x1 = (orig.x1 ?? 0) + dx;
        ann.y1 = (orig.y1 ?? 0) + dy;
        ann.x2 = (orig.x2 ?? 0) + dx;
        ann.y2 = (orig.y2 ?? 0) + dy;
        updateVectorDomElements(ann);
      } else {
        ann.x = clamp((orig.x ?? 0) + dx, 0, Math.max(0, editorState.pageWidthPt - (ann.w ?? 6)));
        ann.y = clamp((orig.y ?? 0) + dy, 0, Math.max(0, editorState.pageHeightPt - (ann.h ?? 6)));
        if (editorState.activeAnnBoxEl) {
          editorState.activeAnnBoxEl.style.left = `${ann.x * z}px`;
          editorState.activeAnnBoxEl.style.top = `${ann.y * z}px`;
        }
      }
    } else if (editorState.dragMode === 'resize' && editorState.dragStartPt && editorState.dragOrigAnn) {
      const dx = pt.x - editorState.dragStartPt.x;
      const dy = pt.y - editorState.dragStartPt.y;
      if (!editorState.dragMoved && Math.hypot(dx, dy) * z < 2) return;
      editorState.dragMoved = true;
      const orig = editorState.dragOrigAnn;
      const hnd = editorState.resizeHandle || '';
      const origW = orig.w ?? 20;
      const origH = orig.h ?? 20;
      const origX = orig.x ?? 0;
      const origY = orig.y ?? 0;
      const minW = ann.type === 'replace-text' || ann.type === 'text' ? 8 : 12;
      const minH = ann.type === 'replace-text' || ann.type === 'text' ? 6 : 10;

      if (hnd.includes('e')) ann.w = clamp(origW + dx, minW, editorState.pageWidthPt - origX);
      if (hnd.includes('s')) ann.h = clamp(origH + dy, minH, editorState.pageHeightPt - origY);
      if (hnd.includes('w')) {
        const nw = clamp(origW - dx, minW, origX + origW);
        ann.x = origX + (origW - nw);
        ann.w = nw;
      }
      if (hnd.includes('n')) {
        const nh = clamp(origH - dy, minH, origY + origH);
        ann.y = origY + (origH - nh);
        ann.h = nh;
      }
      if (editorState.activeAnnBoxEl) {
        editorState.activeAnnBoxEl.style.left = `${(ann.x ?? 0) * z}px`;
        editorState.activeAnnBoxEl.style.top = `${(ann.y ?? 0) * z}px`;
        editorState.activeAnnBoxEl.style.width = `${(ann.w ?? 20) * z}px`;
        editorState.activeAnnBoxEl.style.height = `${(ann.h ?? 20) * z}px`;
      }
    } else if (editorState.dragMode === 'draw') {
      const pts = editorState.activeDrawPoints;
      const last = pts[pts.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.2) {
        editorState.dragMoved = true;
        pts.push({ x: pt.x, y: pt.y });
        updateVectorDomElements(ann);
      }
    } else if (editorState.dragMode === 'create-box' && editorState.dragStartPt) {
      const sx = editorState.dragStartPt.x;
      const sy = editorState.dragStartPt.y;
      if (Math.hypot(pt.x - sx, pt.y - sy) > 2) editorState.dragMoved = true;
      ann.x = Math.min(sx, pt.x);
      ann.y = Math.min(sy, pt.y);
      ann.w = Math.max(2, Math.abs(pt.x - sx));
      ann.h = Math.max(2, Math.abs(pt.y - sy));
      if (editorState.activeAnnBoxEl) {
        editorState.activeAnnBoxEl.style.left = `${ann.x * z}px`;
        editorState.activeAnnBoxEl.style.top = `${ann.y * z}px`;
        editorState.activeAnnBoxEl.style.width = `${ann.w * z}px`;
        editorState.activeAnnBoxEl.style.height = `${ann.h * z}px`;
      }
    } else if (editorState.dragMode === 'create-line' && editorState.dragStartPt) {
      const sx = editorState.dragStartPt.x;
      const sy = editorState.dragStartPt.y;
      if (Math.hypot(pt.x - sx, pt.y - sy) > 2) editorState.dragMoved = true;
      ann.x2 = pt.x;
      ann.y2 = ann.type === 'underline' || ann.type === 'strike' ? sy : pt.y;
      updateVectorDomElements(ann);
    }
  },

  onPointerUp(e: PointerEvent) {
    if (!editorState.isOpen || !editorState.dragMode) return;
    if (editorState.dragPointerId !== null && e.pointerId !== editorState.dragPointerId) return;

    const mode = editorState.dragMode;
    const moved = editorState.dragMoved;
    const selId = editorState.selectedId;
    editorState.dragMode = null;
    editorState.dragPointerId = null;
    editorState.dragMoved = false;
    editorState.dragStartPt = null;
    editorState.dragOrigAnn = null;
    editorState.resizeHandle = null;
    editorState.activeSvgPathEl = null;
    editorState.activeAnnBoxEl = null;
    editorState.activeSvgLineEl = null;
    editorState.activeSvgArrowEl = null;
    updateStageTouchAction();

    const anns = getPageAnns();
    const idx = anns.findIndex((a) => a.id === selId);

    // The annotation nodes are rebuilt on selection, so native dblclick
    // cannot reliably target the same node across both clicks.
    if (mode === 'move' && !moved && idx >= 0 && ['text', 'replace-text'].includes(anns[idx].type)) {
      const now = Date.now();
      if (editorState.lastTapTargetId === selId && now - editorState.lastTapTime < 420) {
        editorState.lastTapTargetId = null;
        this.enterTextEditMode(anns[idx]);
        return;
      }
      editorState.lastTapTargetId = selId;
      editorState.lastTapTime = now;
    } else {
      editorState.lastTapTargetId = null;
    }

    // Discard accidental tiny zero-size drags for box/line tools
    if ((mode === 'create-box' || mode === 'create-line') && idx !== -1) {
      const ann = anns[idx];
      const tooSmall =
        mode === 'create-box'
          ? (ann.w || 0) < 4 && (ann.h || 0) < 4
          : Math.hypot((ann.x2 ?? 0) - (ann.x1 ?? 0), (ann.y2 ?? 0) - (ann.y1 ?? 0)) < 4;
      if (tooSmall) {
        anns.splice(idx, 1);
        editorState.selectedId = null;
        this.renderOverlay(false);
        return;
      }
    }

    if (mode !== 'draw' && mode !== 'move' && mode !== 'resize') {
      const keepId = editorState.selectedId;
      this.setActiveTool('select');
      editorState.selectedId = keepId;
      pushHistory();
    } else if (moved || mode === 'draw') {
      if (mode === 'resize' && idx >= 0) fitTextHeight(anns[idx]);
      pushHistory();
    }

    this.syncStyleToolbar();
    this.renderOverlay(false);
  },

  onPointerCancel(e: PointerEvent) {
    if (editorState.dragPointerId !== null && e.pointerId !== editorState.dragPointerId) return;
    cancelActiveDragWithoutCommit();
  },
};

export const PDFMaxxEditor = PdfEditor;
