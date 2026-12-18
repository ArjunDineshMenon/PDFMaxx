/**
 * PDFMaxx — Visual "Click-to-Edit" PDF Studio (Canva-style)
 * Supports click-to-edit existing text, new text boxes, images, freehand ink,
 * highlights/underlines/strikethroughs, shapes, checkmarks, stamps, undo/redo.
 */
import type { PDFDocumentProxy, PDFPageProxy, PageViewport } from 'pdfjs-dist';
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

export interface PdfPoint {
  x: number;
  y: number;
}

export interface PdfAnnotation {
  id: string;
  type: string;
  origId?: string;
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
  fontFamily?: string;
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

interface TextBlock {
  id: string;
  baselineY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
  text: string;
}

export interface EditorCallbacks {
  onApplyAndExport?: (() => Promise<void> | void) | null;
}

interface EditorStyle {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
}

interface EditorState {
  isOpen: boolean;
  file: UploadedFileItem | null;
  pdfDoc: PDFDocumentProxy | null;
  currentPage: number;
  totalPages: number;
  zoom: number;
  pageWidthPt: number;
  pageHeightPt: number;
  activeTool: EditorTool;
  selectedId: string | null;
  editingTextId: string | null;
  annotationsByPage: Record<number, PdfAnnotation[]>;
  history: Array<Record<number, PdfAnnotation[]>>;
  historyIndex: number;
  style: EditorStyle;
  dragMode: 'move' | 'resize' | 'draw' | 'create-box' | 'create-line' | null;
  dragStartPt: PdfPoint | null;
  dragOrigAnn: PdfAnnotation | null;
  resizeHandle: string | null;
  activeDrawPoints: PdfPoint[];
  existingTextBlocks: TextBlock[];
  rendering: boolean;
  lastTapTime: number;
  lastTapTargetId: string | null;
}

let editorCallbacks: EditorCallbacks = { onApplyAndExport: null };
let editorInitialized = false;

const editorState: EditorState = {
  isOpen: false,
  file: null,
  pdfDoc: null,
  currentPage: 1,
  totalPages: 1,
  zoom: 1.0,
  pageWidthPt: 612,
  pageHeightPt: 792,
  activeTool: 'select',
  selectedId: null,
  editingTextId: null,
  annotationsByPage: {},
  history: [],
  historyIndex: -1,
  style: {
    fontFamily: 'Helvetica',
    fontSize: 16,
    bold: false,
    italic: false,
    color: '#1E293B',
    fillColor: '#FEF08A',
    strokeWidth: 3,
    opacity: 1.0,
  },
  dragMode: null,
  dragStartPt: null,
  dragOrigAnn: null,
  resizeHandle: null,
  activeDrawPoints: [],
  existingTextBlocks: [],
  rendering: false,
  lastTapTime: 0,
  lastTapTargetId: null,
};

function uid(): string {
  return `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function cloneAnnotations(map: Record<number, PdfAnnotation[]>): Record<number, PdfAnnotation[]> {
  return JSON.parse(JSON.stringify(map));
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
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
  if (editorState.history.length > 40) editorState.history.shift();
  editorState.historyIndex = editorState.history.length - 1;
  updateUndoRedoButtons();
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`;
}

function sampleBgColorAt(xPt: number, yPt: number): string {
  try {
    const bgCanvas = document.getElementById('pdfEdBgCanvas') as HTMLCanvasElement | null;
    if (!bgCanvas) return '#FFFFFF';
    const ctx = bgCanvas.getContext('2d');
    if (!ctx) return '#FFFFFF';
    const dpr = bgCanvas.width / Math.max(1, editorState.pageWidthPt * editorState.zoom);
    const px = clamp(Math.round((xPt - 3) * editorState.zoom * dpr), 0, bgCanvas.width - 1);
    const py = clamp(Math.round((yPt - 2) * editorState.zoom * dpr), 0, bgCanvas.height - 1);
    const data = ctx.getImageData(px, py, 1, 1).data;
    return rgbToHex(data[0], data[1], data[2]);
  } catch {
    return '#FFFFFF';
  }
}

async function extractClickableTextBlocks(
  page: PDFPageProxy,
  baseVp: PageViewport,
  pdfjsLib: typeof import('pdfjs-dist')
): Promise<TextBlock[]> {
  try {
    const textContent = await page.getTextContent();
    const raw: Array<{ text: string; x: number; y: number; baselineY: number; w: number; h: number; fontSize: number }> = [];

    for (const item of textContent.items) {
      if (!('str' in item) || !item.str || !item.str.trim()) continue;
      const tx = pdfjsLib.Util.transform(baseVp.transform, item.transform);
      const fontH = Math.max(8, Math.hypot(tx[2], tx[3]) || Math.abs(item.height) || 12);
      const x = tx[4];
      const baselineY = tx[5];
      const topY = baselineY - fontH * 0.85;
      const w = Math.max(6, (item.width || item.str.length * fontH * 0.5) * baseVp.scale);
      raw.push({
        text: item.str,
        x,
        y: topY,
        baselineY,
        w,
        h: fontH * 1.25,
        fontSize: Math.round(fontH * 10) / 10,
      });
    }

    raw.sort((a, b) => {
      if (Math.abs(a.baselineY - b.baselineY) > 4.5) return a.baselineY - b.baselineY;
      return a.x - b.x;
    });

    const blocks: TextBlock[] = [];
    let cur: TextBlock | null = null;
    for (const it of raw) {
      if (cur && Math.abs(cur.baselineY - it.baselineY) <= 4.5 && it.x - (cur.x + cur.w) <= it.fontSize * 1.5) {
        const gap = it.x - (cur.x + cur.w);
        cur.text += (gap > it.fontSize * 0.18 ? ' ' : '') + it.text;
        cur.w = Math.max(cur.w, it.x + it.w - cur.x);
        cur.fontSize = Math.max(cur.fontSize, it.fontSize);
        cur.h = Math.max(cur.h, it.h);
      } else {
        if (cur) blocks.push(cur);
        cur = {
          id: `orig_${page.pageNumber}_${blocks.length}`,
          baselineY: it.baselineY,
          x: it.x,
          y: it.y,
          w: it.w,
          h: it.h,
          fontSize: it.fontSize,
          text: it.text,
        };
      }
    }
    if (cur) blocks.push(cur);
    return blocks;
  } catch {
    return [];
  }
}

const PdfEditor = {
  setCallbacks(cbs: EditorCallbacks) {
    editorCallbacks = { ...editorCallbacks, ...cbs };
  },

  init() {
    if (editorInitialized) return;
    editorInitialized = true;
    this.bindEvents();
  },

  bindEvents() {
    document.getElementById('pdfEdCloseBtn')?.addEventListener('click', () => this.close(false));
    document.getElementById('pdfEdApplyExportBtn')?.addEventListener('click', () => this.applyAndExport());
    document.getElementById('pdfEdSaveStayBtn')?.addEventListener('click', () => {
      this.syncEditsToState();
      useAppStore.getState().showToast('Edits saved to workspace! Click "Edit PDF Now" when ready to export.', '#7C3AED');
      this.close(false);
    });

    document.querySelectorAll('[data-ed-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-ed-tool') as EditorTool | null;
        if (!t) return;
        if (t === 'image') {
          document.getElementById('pdfEdImageInput')?.click();
          return;
        }
        this.setActiveTool(t);
      });
    });

    const imgInput = document.getElementById('pdfEdImageInput') as HTMLInputElement | null;
    if (imgInput) {
      imgInput.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        const f = target.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const img = new Image();
          img.onload = () => {
            const maxW = Math.min(220, editorState.pageWidthPt * 0.4);
            const ratio = (img.naturalHeight || 1) / (img.naturalWidth || 1);
            const w = maxW;
            const h = maxW * ratio;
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
            this.renderOverlay();
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(f);
        target.value = '';
      });
    }

    document.getElementById('pdfEdUndoBtn')?.addEventListener('click', () => this.undo());
    document.getElementById('pdfEdRedoBtn')?.addEventListener('click', () => this.redo());
    document.getElementById('pdfEdPrevPageBtn')?.addEventListener('click', () => this.goToPage(editorState.currentPage - 1));
    document.getElementById('pdfEdNextPageBtn')?.addEventListener('click', () => this.goToPage(editorState.currentPage + 1));
    document.getElementById('pdfEdZoomInBtn')?.addEventListener('click', () => this.setZoom(editorState.zoom + 0.15));
    document.getElementById('pdfEdZoomOutBtn')?.addEventListener('click', () => this.setZoom(editorState.zoom - 0.15));

    document.getElementById('pdfEdFontFamily')?.addEventListener('change', (e) =>
      this.updateSelectedStyle('fontFamily', (e.target as HTMLSelectElement).value)
    );
    document.getElementById('pdfEdFontSize')?.addEventListener('change', (e) =>
      this.updateSelectedStyle('fontSize', parseInt((e.target as HTMLInputElement).value, 10) || 16)
    );
    document.getElementById('pdfEdBoldBtn')?.addEventListener('click', () => this.toggleSelectedStyle('bold'));
    document.getElementById('pdfEdItalicBtn')?.addEventListener('click', () => this.toggleSelectedStyle('italic'));
    document.getElementById('pdfEdColor')?.addEventListener('input', (e) =>
      this.updateSelectedStyle('color', (e.target as HTMLInputElement).value)
    );
    document.getElementById('pdfEdFillColor')?.addEventListener('input', (e) =>
      this.updateSelectedStyle('fillColor', (e.target as HTMLInputElement).value)
    );
    document.getElementById('pdfEdStrokeWidth')?.addEventListener('change', (e) =>
      this.updateSelectedStyle('strokeWidth', parseInt((e.target as HTMLSelectElement).value, 10) || 3)
    );
    document.getElementById('pdfEdDeleteSelectedBtn')?.addEventListener('click', () => this.deleteSelected());

    document.getElementById('pdfEdStampBtn')?.addEventListener('click', () => {
      const stampText = prompt('Enter stamp label (e.g. APPROVED, CONFIDENTIAL, PAID, REVIEWED):', 'APPROVED');
      if (!stampText) return;
      const ann: PdfAnnotation = {
        id: uid(),
        type: 'stamp',
        x: editorState.pageWidthPt / 2 - 80,
        y: editorState.pageHeightPt / 2 - 22,
        w: 160,
        h: 44,
        text: stampText.toUpperCase(),
        color: editorState.style.color || '#E11D48',
        fontSize: 18,
        bold: true,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      pushHistory();
      this.setActiveTool('select');
      this.renderOverlay();
    });

    window.addEventListener('keydown', (e) => {
      if (!editorState.isOpen) return;
      if (editorState.editingTextId) {
        if (e.key === 'Escape') this.finishInlineTextEdit();
        return;
      }
      if (e.key === 'Escape') {
        if (editorState.selectedId) {
          editorState.selectedId = null;
          this.renderOverlay();
        } else {
          this.close(false);
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && editorState.selectedId) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
          e.preventDefault();
          this.deleteSelected();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.redo();
      }
    });

    const overlay = document.getElementById('pdfEdOverlayLayer');
    if (overlay) {
      overlay.addEventListener('pointerdown', (e) => this.onPointerDown(e));
      window.addEventListener('pointermove', (e) => this.onPointerMove(e));
      window.addEventListener('pointerup', () => this.onPointerUp());
    }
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

    editorState.file = fileObj;
    editorState.currentPage = clamp(startPage, 1, fileObj.pageCount || 1);
    editorState.selectedId = null;
    editorState.editingTextId = null;
    if (window.innerWidth < 768) {
      const availW = Math.max(220, window.innerWidth - 96);
      editorState.zoom = clamp(Math.round((availW / 612) * 100) / 100, 0.42, 0.85);
    } else {
      editorState.zoom = 1.05;
    }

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

    const nameEl = document.getElementById('pdfEdFileName');
    if (nameEl) nameEl.textContent = fileObj.name;

    try {
      const pdfjsLib = await getPdfJs();
      const loadingTask = pdfjsLib.getDocument(getPdfDocumentInit(fileObj.bytes));
      editorState.pdfDoc = await loadingTask.promise;
      editorState.totalPages = editorState.pdfDoc.numPages;
      await this.renderCurrentPage();
    } catch (err) {
      useAppStore.getState().showToast(`Could not load PDF in editor: ${(err as Error).message}`, '#E11D48');
    }

    this.setActiveTool(editorState.existingTextBlocks.length > 0 ? 'edit-text' : 'select');
    this.syncStyleToolbar();
  },

  close(clearEdits = false) {
    useAppStore.getState().closeEditor();
    const modal = document.getElementById('pdfEditorModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    editorState.isOpen = false;
    editorState.selectedId = null;
    editorState.editingTextId = null;
    if (clearEdits) editorState.annotationsByPage = {};
  },

  syncEditsToState() {
    if (!editorState.file) return;
    useAppStore.getState().setVisualEditsForFile(editorState.file.id, cloneAnnotations(editorState.annotationsByPage));
  },

  async applyAndExport() {
    this.finishInlineTextEdit();
    this.syncEditsToState();
    this.close(false);
    if (editorCallbacks.onApplyAndExport) {
      await editorCallbacks.onApplyAndExport();
    }
  },

  setActiveTool(toolName: EditorTool, keepInlineEdit = false) {
    if (!keepInlineEdit) {
      this.finishInlineTextEdit();
    }
    editorState.activeTool = toolName;
    if (toolName !== 'select' && !keepInlineEdit) editorState.selectedId = null;

    document.querySelectorAll('[data-ed-tool]').forEach((btn) => {
      const t = btn.getAttribute('data-ed-tool');
      if (t === toolName) {
        btn.classList.add('bg-violet-600', 'text-white', 'shadow-md');
        btn.classList.remove('text-slate-700', 'dark:text-slate-200', 'hover:bg-slate-100', 'dark:hover:bg-gray-800');
      } else {
        btn.classList.remove('bg-violet-600', 'text-white', 'shadow-md');
        btn.classList.add('text-slate-700', 'dark:text-slate-200', 'hover:bg-slate-100', 'dark:hover:bg-gray-800');
      }
    });

    const overlay = document.getElementById('pdfEdOverlayLayer');
    if (overlay) {
      if (toolName === 'select') overlay.style.cursor = 'default';
      else if (toolName === 'text' || toolName === 'edit-text') overlay.style.cursor = 'text';
      else overlay.style.cursor = 'crosshair';
    }

    const hint = document.getElementById('pdfEdToolHint');
    if (hint) {
      const hints: Record<string, string> = {
        select: 'Click any element to select, drag to move, drag corners to resize, or double-click text to edit.',
        'edit-text': 'Click directly on any highlighted text in the PDF to edit or replace it in place!',
        text: 'Click anywhere on the page to add a new text box.',
        highlight: 'Drag across text or an area to apply a translucent highlight.',
        underline: 'Drag horizontally under text to add an underline.',
        strike: 'Drag horizontally across text to strike it out.',
        draw: 'Click and drag to draw freehand ink annotations.',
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

    this.renderOverlay();
  },

  setZoom(newZoom: number) {
    editorState.zoom = clamp(Math.round(newZoom * 100) / 100, 0.4, 2.5);
    this.renderCurrentPage();
  },

  async goToPage(pageNum: number) {
    if (pageNum < 1 || pageNum > editorState.totalPages) return;
    this.finishInlineTextEdit();
    editorState.currentPage = pageNum;
    editorState.selectedId = null;
    await this.renderCurrentPage();
  },

  async renderCurrentPage() {
    if (!editorState.pdfDoc || editorState.rendering) return;
    editorState.rendering = true;

    try {
      const pdfjsLib = await getPdfJs();
      const page = await editorState.pdfDoc.getPage(editorState.currentPage);
      const baseVp = page.getViewport({ scale: 1.0 });
      editorState.pageWidthPt = baseVp.width;
      editorState.pageHeightPt = baseVp.height;

      const dpr = window.devicePixelRatio || 1.5;
      const cssW = Math.round(baseVp.width * editorState.zoom);
      const cssH = Math.round(baseVp.height * editorState.zoom);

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
        const renderVp = page.getViewport({ scale: editorState.zoom * dpr });
        bgCanvas.width = renderVp.width;
        bgCanvas.height = renderVp.height;
        bgCanvas.style.width = `${cssW}px`;
        bgCanvas.style.height = `${cssH}px`;

        const ctx = bgCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
          await page.render({ canvas: bgCanvas, canvasContext: ctx, viewport: renderVp }).promise;
        }
      }

      editorState.existingTextBlocks = await extractClickableTextBlocks(page, baseVp, pdfjsLib);

      const pageCounter = document.getElementById('pdfEdPageCounter');
      if (pageCounter) pageCounter.textContent = `Page ${editorState.currentPage} / ${editorState.totalPages}`;

      const zoomLabel = document.getElementById('pdfEdZoomLabel');
      if (zoomLabel) zoomLabel.textContent = `${Math.round(editorState.zoom * 100)}%`;

      this.renderOverlay();
    } catch (err) {
      console.error('Editor page render error:', err);
    } finally {
      editorState.rendering = false;
    }
  },

  clientToPdfPt(clientX: number, clientY: number): PdfPoint {
    const overlay = document.getElementById('pdfEdOverlayLayer');
    if (!overlay) return { x: 0, y: 0 };
    const rect = overlay.getBoundingClientRect();
    const x = (clientX - rect.left) / editorState.zoom;
    const y = (clientY - rect.top) / editorState.zoom;
    return {
      x: clamp(x, 0, editorState.pageWidthPt),
      y: clamp(y, 0, editorState.pageHeightPt),
    };
  },

  syncStyleToolbar() {
    const anns = getPageAnns();
    const sel = anns.find((a) => a.id === editorState.selectedId);
    const src = sel || editorState.style;

    const ff = document.getElementById('pdfEdFontFamily') as HTMLSelectElement | null;
    const fs = document.getElementById('pdfEdFontSize') as HTMLInputElement | null;
    const col = document.getElementById('pdfEdColor') as HTMLInputElement | null;
    const fill = document.getElementById('pdfEdFillColor') as HTMLInputElement | null;
    const sw = document.getElementById('pdfEdStrokeWidth') as HTMLSelectElement | null;
    const boldBtn = document.getElementById('pdfEdBoldBtn');
    const italicBtn = document.getElementById('pdfEdItalicBtn');
    const delBtn = document.getElementById('pdfEdDeleteSelectedBtn');

    if (ff && src.fontFamily) ff.value = src.fontFamily;
    if (fs && src.fontSize) fs.value = String(Math.round(src.fontSize));
    if (col && src.color) col.value = src.color;
    if (fill && src.fillColor) fill.value = src.fillColor;
    if (sw && src.strokeWidth) sw.value = String(src.strokeWidth);

    boldBtn?.classList.toggle('bg-violet-600', !!src.bold);
    boldBtn?.classList.toggle('text-white', !!src.bold);
    italicBtn?.classList.toggle('bg-violet-600', !!src.italic);
    italicBtn?.classList.toggle('text-white', !!src.italic);
    delBtn?.classList.toggle('hidden', !sel);
  },

  updateSelectedStyle(prop: keyof EditorStyle, val: string | number | boolean) {
    (editorState.style as unknown as Record<string, unknown>)[prop] = val;
    if (editorState.selectedId) {
      const ann = getPageAnns().find((a) => a.id === editorState.selectedId);
      if (ann) {
        (ann as unknown as Record<string, unknown>)[prop] = val;
        pushHistory();
        this.renderOverlay();
      }
    }
    this.syncStyleToolbar();
  },

  toggleSelectedStyle(prop: 'bold' | 'italic') {
    editorState.style[prop] = !editorState.style[prop];
    if (editorState.selectedId) {
      const ann = getPageAnns().find((a) => a.id === editorState.selectedId);
      if (ann) {
        ann[prop] = !ann[prop];
        pushHistory();
        this.renderOverlay();
      }
    }
    this.syncStyleToolbar();
  },

  deleteSelected() {
    if (!editorState.selectedId) return;
    const anns = getPageAnns();
    const idx = anns.findIndex((a) => a.id === editorState.selectedId);
    if (idx !== -1) {
      anns.splice(idx, 1);
      editorState.selectedId = null;
      pushHistory();
      this.syncStyleToolbar();
      this.renderOverlay();
    }
  },

  undo() {
    if (editorState.historyIndex <= 0) return;
    editorState.historyIndex--;
    editorState.annotationsByPage = cloneAnnotations(editorState.history[editorState.historyIndex]);
    editorState.selectedId = null;
    updateUndoRedoButtons();
    this.syncStyleToolbar();
    this.renderOverlay();
  },

  redo() {
    if (editorState.historyIndex >= editorState.history.length - 1) return;
    editorState.historyIndex++;
    editorState.annotationsByPage = cloneAnnotations(editorState.history[editorState.historyIndex]);
    editorState.selectedId = null;
    updateUndoRedoButtons();
    this.syncStyleToolbar();
    this.renderOverlay();
  },

  renderOverlay() {
    const overlay = document.getElementById('pdfEdOverlayLayer');
    if (!overlay) return;
    const z = editorState.zoom;
    overlay.innerHTML = '';

    if (editorState.activeTool === 'edit-text' || editorState.activeTool === 'select') {
      const anns = getPageAnns();
      for (const blk of editorState.existingTextBlocks) {
        if (anns.some((a) => a.origId === blk.id)) continue;
        const hit = document.createElement('div');
        if (editorState.activeTool === 'edit-text') {
          hit.className =
            'absolute border border-dashed border-violet-500/55 bg-violet-500/5 hover:bg-violet-500/20 hover:border-violet-600 cursor-text transition-colors rounded-sm';
          hit.title = `Click to edit: ${blk.text}`;
          hit.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            this.startEditExistingText(blk);
          });
        } else {
          hit.className = 'absolute hover:outline hover:outline-1 hover:outline-dashed hover:outline-violet-400 cursor-text rounded-sm';
          hit.title = 'Double-click or double-tap to edit existing text';
          hit.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            this.startEditExistingText(blk);
          });
          hit.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch') return;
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
        hit.style.left = `${blk.x * z - 2}px`;
        hit.style.top = `${blk.y * z - 2}px`;
        hit.style.width = `${blk.w * z + 4}px`;
        hit.style.height = `${blk.h * z + 4}px`;
        overlay.appendChild(hit);
      }
    }

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'absolute inset-0 pointer-events-none w-full h-full');
    svg.setAttribute('viewBox', `0 0 ${editorState.pageWidthPt} ${editorState.pageHeightPt}`);

    const anns = getPageAnns();
    for (const ann of anns) {
      if (ann.type === 'draw' && ann.points && ann.points.length > 1) {
        const path = document.createElementNS(svgNS, 'path');
        const d = ann.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', ann.color || '#1E293B');
        path.setAttribute('stroke-width', String(ann.strokeWidth || 3));
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(path);
      } else if (ann.type === 'line' || ann.type === 'arrow' || ann.type === 'underline' || ann.type === 'strike') {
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
        svg.appendChild(line);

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
          svg.appendChild(poly);
        }
      }
    }
    overlay.appendChild(svg);

    for (const ann of anns) {
      const isSel = ann.id === editorState.selectedId;
      const isEditing = ann.id === editorState.editingTextId;
      const box = document.createElement('div');
      box.setAttribute('data-ann-id', ann.id);

      let bx = ann.x ?? 0;
      let by = ann.y ?? 0;
      let bw = ann.w ?? 20;
      let bh = ann.h ?? 20;
      if (ann.type === 'draw' && ann.points?.length) {
        const xs = ann.points.map((p) => p.x);
        const ys = ann.points.map((p) => p.y);
        bx = Math.min(...xs) - 4;
        by = Math.min(...ys) - 4;
        bw = Math.max(12, Math.max(...xs) - bx + 4);
        bh = Math.max(12, Math.max(...ys) - by + 4);
      } else if (['line', 'arrow', 'underline', 'strike'].includes(ann.type)) {
        const x1 = ann.x1 ?? 0;
        const y1 = ann.y1 ?? 0;
        const x2 = ann.x2 ?? 0;
        const y2 = ann.y2 ?? 0;
        bx = Math.min(x1, x2) - 4;
        by = Math.min(y1, y2) - 4;
        bw = Math.max(12, Math.abs(x2 - x1) + 8);
        bh = Math.max(12, Math.abs(y2 - y1) + 8);
      }

      box.style.position = 'absolute';
      box.style.left = `${bx * z}px`;
      box.style.top = `${by * z}px`;
      box.style.width = `${bw * z}px`;
      box.style.height = `${bh * z}px`;
      box.style.boxSizing = 'border-box';
      box.style.touchAction = 'none';
      box.style.cursor = editorState.activeTool === 'select' ? 'move' : 'inherit';

      if (ann.type === 'text' || ann.type === 'replace-text') {
        if (ann.type === 'replace-text') box.style.backgroundColor = ann.bgColor || '#FFFFFF';
        if (isEditing) {
          const ta = document.createElement('textarea');
          ta.value = ann.text || '';
          ta.className = 'w-full h-full resize-none bg-white/95 outline outline-2 outline-violet-600 rounded-sm p-0.5 leading-tight shadow-sm';
          ta.style.fontFamily =
            ann.fontFamily === 'Times' ? 'Georgia, serif' : ann.fontFamily === 'Courier' ? 'monospace' : 'Helvetica, Arial, sans-serif';
          ta.style.fontSize = `${(ann.fontSize || 16) * z}px`;
          ta.style.fontWeight = ann.bold ? '700' : '400';
          ta.style.fontStyle = ann.italic ? 'italic' : 'normal';
          ta.style.color = ann.color || '#1E293B';
          ta.addEventListener('pointerdown', (e) => e.stopPropagation());
          ta.addEventListener('input', () => {
            ann.text = ta.value;
            if (ta.scrollHeight > box.clientHeight) {
              const newH = Math.ceil(ta.scrollHeight / z) + 4;
              ann.h = Math.max(ann.h || 20, newH);
              box.style.height = `${ann.h * z}px`;
            }
          });
          ta.addEventListener('blur', () => this.finishInlineTextEdit());
          box.appendChild(ta);
          setTimeout(() => {
            ta.focus();
            ta.select();
          }, 15);
        } else {
          const span = document.createElement('div');
          span.textContent = ann.text || '';
          span.className = 'w-full h-full overflow-hidden whitespace-pre-wrap leading-tight select-none';
          span.style.fontFamily =
            ann.fontFamily === 'Times' ? 'Georgia, serif' : ann.fontFamily === 'Courier' ? 'monospace' : 'Helvetica, Arial, sans-serif';
          span.style.fontSize = `${(ann.fontSize || 16) * z}px`;
          span.style.fontWeight = ann.bold ? '700' : '400';
          span.style.fontStyle = ann.italic ? 'italic' : 'normal';
          span.style.color = ann.color || '#1E293B';
          box.appendChild(span);
        }
        box.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          editorState.selectedId = ann.id;
          editorState.editingTextId = ann.id;
          this.renderOverlay();
        });
        box.addEventListener('pointerdown', (e) => {
          if (e.pointerType !== 'touch') return;
          const now = Date.now();
          if (editorState.lastTapTargetId === ann.id && now - editorState.lastTapTime < 380) {
            e.stopPropagation();
            editorState.lastTapTime = 0;
            editorState.lastTapTargetId = null;
            editorState.selectedId = ann.id;
            editorState.editingTextId = ann.id;
            this.renderOverlay();
          } else {
            editorState.lastTapTime = now;
            editorState.lastTapTargetId = ann.id;
          }
        });
      } else if (ann.type === 'highlight') {
        box.style.backgroundColor = ann.fillColor || '#FEF08A';
        box.style.opacity = '0.42';
      } else if (ann.type === 'whiteout') {
        box.style.backgroundColor = '#FFFFFF';
        box.style.border = isSel ? '1px solid #7C3AED' : '1px dashed rgba(148,163,184,0.45)';
      } else if (ann.type === 'rect') {
        box.style.border = `${Math.max(1, (ann.strokeWidth || 2) * z)}px solid ${ann.color || '#7C3AED'}`;
        box.style.backgroundColor = ann.fillColor && ann.fillColor !== 'transparent' ? `${ann.fillColor}33` : 'transparent';
      } else if (ann.type === 'circle') {
        box.style.borderRadius = '9999px';
        box.style.border = `${Math.max(1, (ann.strokeWidth || 2) * z)}px solid ${ann.color || '#7C3AED'}`;
        box.style.backgroundColor = ann.fillColor && ann.fillColor !== 'transparent' ? `${ann.fillColor}33` : 'transparent';
      } else if (ann.type === 'check') {
        box.innerHTML = `<div class="w-full h-full flex items-center justify-center font-black select-none" style="color:${ann.color || '#16A34A'}; font-size:${Math.round(bh * z * 0.85)}px; line-height:1;">✓</div>`;
      } else if (ann.type === 'cross') {
        box.innerHTML = `<div class="w-full h-full flex items-center justify-center font-black select-none" style="color:${ann.color || '#E11D48'}; font-size:${Math.round(bh * z * 0.85)}px; line-height:1;">✕</div>`;
      } else if (ann.type === 'stamp') {
        box.style.border = `${Math.max(2, 2.5 * z)}px solid ${ann.color || '#E11D48'}`;
        box.style.borderRadius = `${6 * z}px`;
        box.style.backgroundColor = 'rgba(255,255,255,0.85)';
        box.innerHTML = `<div class="w-full h-full flex items-center justify-center font-extrabold tracking-widest select-none" style="color:${ann.color || '#E11D48'}; font-size:${Math.round((ann.fontSize || 18) * z)}px;">${ann.text || ''}</div>`;
      } else if (ann.type === 'image') {
        box.innerHTML = `<img src="${ann.dataUrl || ''}" alt="" class="w-full h-full object-contain pointer-events-none select-none" />`;
      }

      if (isSel && !isEditing) {
        box.style.outline = '2px solid #7C3AED';
        box.style.outlineOffset = '1px';
        if (!['draw', 'line', 'arrow', 'underline', 'strike'].includes(ann.type)) {
          ['nw', 'ne', 'sw', 'se'].forEach((corner) => {
            const handle = document.createElement('div');
            handle.className = 'absolute w-4 h-4 sm:w-2.5 sm:h-2.5 bg-white border-2 border-violet-600 rounded-sm shadow-sm';
            handle.style.cursor = `${corner}-resize`;
            handle.style.touchAction = 'none';
            if (corner.includes('n')) handle.style.top = '-7px';
            if (corner.includes('s')) handle.style.bottom = '-7px';
            if (corner.includes('w')) handle.style.left = '-7px';
            if (corner.includes('e')) handle.style.right = '-7px';
            handle.addEventListener('pointerdown', (e) => {
              e.stopPropagation();
              editorState.dragMode = 'resize';
              editorState.resizeHandle = corner;
              editorState.dragStartPt = this.clientToPdfPt(e.clientX, e.clientY);
              editorState.dragOrigAnn = JSON.parse(JSON.stringify(ann)) as PdfAnnotation;
            });
            box.appendChild(handle);
          });
        }
      }

      overlay.appendChild(box);
    }
  },

  startEditExistingText(blk: TextBlock) {
    this.finishInlineTextEdit();
    const sampledBg = sampleBgColorAt(blk.x, blk.y);
    const ann: PdfAnnotation = {
      id: uid(),
      type: 'replace-text',
      origId: blk.id,
      x: Math.max(0, blk.x - 2),
      y: Math.max(0, blk.y - 1),
      w: Math.max(70, blk.w + 24),
      h: Math.max(20, blk.h + 4),
      bgColor: sampledBg,
      text: blk.text,
      fontFamily: editorState.style.fontFamily || 'Helvetica',
      fontSize: Math.max(9, Math.round(blk.fontSize)),
      bold: false,
      italic: false,
      color: '#0F172A',
    };
    getPageAnns().push(ann);
    editorState.selectedId = ann.id;
    editorState.editingTextId = ann.id;
    pushHistory();
    this.setActiveTool('select', true);
    this.syncStyleToolbar();
    this.renderOverlay();
  },

  finishInlineTextEdit() {
    if (!editorState.editingTextId) return;
    const anns = getPageAnns();
    const idx = anns.findIndex((a) => a.id === editorState.editingTextId);
    if (idx !== -1 && (!anns[idx].text || !anns[idx].text?.trim())) {
      anns.splice(idx, 1);
      editorState.selectedId = null;
    }
    editorState.editingTextId = null;
    pushHistory();
    this.syncStyleToolbar();
    this.renderOverlay();
  },

  onPointerDown(e: PointerEvent) {
    if (!editorState.isOpen) return;
    if (editorState.editingTextId) {
      this.finishInlineTextEdit();
      return;
    }

    const pt = this.clientToPdfPt(e.clientX, e.clientY);
    const tool = editorState.activeTool;

    if (tool === 'select') {
      const annEl = (e.target as HTMLElement | null)?.closest('[data-ann-id]');
      if (annEl) {
        const id = annEl.getAttribute('data-ann-id');
        editorState.selectedId = id;
        const ann = getPageAnns().find((a) => a.id === id);
        if (ann) {
          editorState.dragMode = 'move';
          editorState.dragStartPt = pt;
          editorState.dragOrigAnn = JSON.parse(JSON.stringify(ann)) as PdfAnnotation;
          this.syncStyleToolbar();
          this.renderOverlay();
        }
        return;
      }
      editorState.selectedId = null;
      this.syncStyleToolbar();
      this.renderOverlay();
      return;
    }

    if (tool === 'text') {
      const ann: PdfAnnotation = {
        id: uid(),
        type: 'text',
        x: pt.x,
        y: pt.y - 10,
        w: 180,
        h: 36,
        text: 'Click to type',
        fontFamily: editorState.style.fontFamily,
        fontSize: editorState.style.fontSize,
        bold: editorState.style.bold,
        italic: editorState.style.italic,
        color: editorState.style.color,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      editorState.editingTextId = ann.id;
      pushHistory();
      this.setActiveTool('select', true);
      this.syncStyleToolbar();
      this.renderOverlay();
      return;
    }

    if (tool === 'check' || tool === 'cross') {
      const ann: PdfAnnotation = {
        id: uid(),
        type: tool,
        x: pt.x - 14,
        y: pt.y - 14,
        w: 28,
        h: 28,
        color: tool === 'check' ? '#16A34A' : '#E11D48',
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      pushHistory();
      this.setActiveTool('select');
      this.renderOverlay();
      return;
    }

    if (tool === 'draw') {
      editorState.dragMode = 'draw';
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
      this.renderOverlay();
      return;
    }

    if (['highlight', 'rect', 'circle', 'whiteout'].includes(tool)) {
      editorState.dragMode = 'create-box';
      editorState.dragStartPt = pt;
      const ann: PdfAnnotation = {
        id: uid(),
        type: tool,
        x: pt.x,
        y: pt.y,
        w: 4,
        h: 4,
        color: editorState.style.color,
        fillColor: tool === 'highlight' ? editorState.style.fillColor : 'transparent',
        strokeWidth: editorState.style.strokeWidth,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      this.renderOverlay();
      return;
    }

    if (['line', 'arrow', 'underline', 'strike'].includes(tool)) {
      editorState.dragMode = 'create-line';
      editorState.dragStartPt = pt;
      const ann: PdfAnnotation = {
        id: uid(),
        type: tool,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x + 2,
        y2: pt.y,
        color: tool === 'underline' ? '#2563EB' : tool === 'strike' ? '#E11D48' : editorState.style.color,
        strokeWidth: tool === 'underline' || tool === 'strike' ? 2 : editorState.style.strokeWidth,
      };
      getPageAnns().push(ann);
      editorState.selectedId = ann.id;
      this.renderOverlay();
    }
  },

  onPointerMove(e: PointerEvent) {
    if (!editorState.isOpen || !editorState.dragMode) return;
    const pt = this.clientToPdfPt(e.clientX, e.clientY);
    const ann = getPageAnns().find((a) => a.id === editorState.selectedId);
    if (!ann) return;

    if (editorState.dragMode === 'move' && editorState.dragStartPt && editorState.dragOrigAnn) {
      const dx = pt.x - editorState.dragStartPt.x;
      const dy = pt.y - editorState.dragStartPt.y;
      const orig = editorState.dragOrigAnn;
      if (ann.type === 'draw' && orig.points) {
        ann.points = orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      } else if (['line', 'arrow', 'underline', 'strike'].includes(ann.type)) {
        ann.x1 = (orig.x1 ?? 0) + dx;
        ann.y1 = (orig.y1 ?? 0) + dy;
        ann.x2 = (orig.x2 ?? 0) + dx;
        ann.y2 = (orig.y2 ?? 0) + dy;
      } else {
        ann.x = clamp((orig.x ?? 0) + dx, 0, editorState.pageWidthPt - 10);
        ann.y = clamp((orig.y ?? 0) + dy, 0, editorState.pageHeightPt - 10);
      }
      this.renderOverlay();
    } else if (editorState.dragMode === 'resize' && editorState.dragStartPt && editorState.dragOrigAnn) {
      const dx = pt.x - editorState.dragStartPt.x;
      const dy = pt.y - editorState.dragStartPt.y;
      const orig = editorState.dragOrigAnn;
      const hnd = editorState.resizeHandle || '';
      const origW = orig.w ?? 20;
      const origH = orig.h ?? 20;
      const origX = orig.x ?? 0;
      const origY = orig.y ?? 0;
      if (hnd.includes('e')) ann.w = Math.max(16, origW + dx);
      if (hnd.includes('s')) ann.h = Math.max(14, origH + dy);
      if (hnd.includes('w')) {
        const nw = Math.max(16, origW - dx);
        ann.x = origX + (origW - nw);
        ann.w = nw;
      }
      if (hnd.includes('n')) {
        const nh = Math.max(14, origH - dy);
        ann.y = origY + (origH - nh);
        ann.h = nh;
      }
      this.renderOverlay();
    } else if (editorState.dragMode === 'draw') {
      const pts = editorState.activeDrawPoints;
      const last = pts[pts.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
        pts.push({ x: pt.x, y: pt.y });
        this.renderOverlay();
      }
    } else if (editorState.dragMode === 'create-box' && editorState.dragStartPt) {
      const sx = editorState.dragStartPt.x;
      const sy = editorState.dragStartPt.y;
      ann.x = Math.min(sx, pt.x);
      ann.y = Math.min(sy, pt.y);
      ann.w = Math.max(10, Math.abs(pt.x - sx));
      ann.h = Math.max(10, Math.abs(pt.y - sy));
      this.renderOverlay();
    } else if (editorState.dragMode === 'create-line' && editorState.dragStartPt) {
      ann.x2 = pt.x;
      ann.y2 = ['underline', 'strike'].includes(ann.type) ? editorState.dragStartPt.y : pt.y;
      this.renderOverlay();
    }
  },

  onPointerUp() {
    if (!editorState.isOpen || !editorState.dragMode) return;
    const mode = editorState.dragMode;
    editorState.dragMode = null;
    editorState.dragStartPt = null;
    editorState.dragOrigAnn = null;
    editorState.resizeHandle = null;

    if (mode !== 'draw' && mode !== 'move' && mode !== 'resize') {
      this.setActiveTool('select');
    }
    pushHistory();
    this.syncStyleToolbar();
  },
};

export const PDFMaxxEditor = PdfEditor;
