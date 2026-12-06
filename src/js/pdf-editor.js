/**
 * PDFMaxx — Visual "Click-to-Edit" PDF Studio (Canva-style)
 * Supports:
 *  - Click-to-edit existing PDF text blocks (auto-whiteout + inline editable replacement)
 *  - Add & format new text boxes (font, size, bold, italic, color)
 *  - Insert, drag & resize images (PNG/JPG)
 *  - Freehand ink drawing (mouse & touch)
 *  - Highlight, underline, strikethrough & whiteout eraser
 *  - Shapes (rectangle, circle, line, arrow) & Checkmarks/Stamps
 *  - Undo / Redo history & 100% client-side pdf-lib export
 */
(function(window) {
  'use strict';

  const editorState = {
    isOpen: false,
    file: null,
    pdfDoc: null,
    currentPage: 1,
    totalPages: 1,
    zoom: 1.0,
    pageWidthPt: 612,
    pageHeightPt: 792,
    activeTool: 'select', // select | edit-text | text | highlight | underline | strike | draw | rect | circle | line | arrow | check | cross | whiteout | image
    selectedId: null,
    editingTextId: null,
    // Per-page annotations: { [pageNum]: [AnnotationObject, ...] }
    annotationsByPage: {},
    history: [],
    historyIndex: -1,
    // Tool styling defaults
    style: {
      fontFamily: 'Helvetica',
      fontSize: 16,
      bold: false,
      italic: false,
      color: '#1E293B',
      fillColor: '#FEF08A',
      strokeWidth: 3,
      opacity: 1.0
    },
    // Interaction tracking
    dragMode: null, // 'move' | 'resize' | 'draw' | 'create-box' | 'create-line'
    dragStartPt: null,
    dragOrigAnn: null,
    resizeHandle: null,
    activeDrawPoints: [],
    tempBoxEl: null,
    existingTextBlocks: [], // Cached text blocks for current page
    rendering: false
  };

  function uid() {
    return 'ann_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function cloneAnnotations(map) {
    return JSON.parse(JSON.stringify(map));
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function getPageAnns(pageNum = editorState.currentPage) {
    if (!editorState.annotationsByPage[pageNum]) {
      editorState.annotationsByPage[pageNum] = [];
    }
    return editorState.annotationsByPage[pageNum];
  }

  function pushHistory() {
    editorState.history = editorState.history.slice(0, editorState.historyIndex + 1);
    editorState.history.push(cloneAnnotations(editorState.annotationsByPage));
    if (editorState.history.length > 40) editorState.history.shift();
    editorState.historyIndex = editorState.history.length - 1;
    updateUndoRedoButtons();
  }

  function updateUndoRedoButtons() {
    const undoBtn = document.getElementById('pdfEdUndoBtn');
    const redoBtn = document.getElementById('pdfEdRedoBtn');
    if (undoBtn) undoBtn.disabled = editorState.historyIndex <= 0;
    if (redoBtn) redoBtn.disabled = editorState.historyIndex >= editorState.history.length - 1;
  }

  function getAppState() {
    return window.state || (typeof state !== 'undefined' ? state : null);
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  }

  // Sample background pixel near a text block on the rendered PDF canvas for seamless whiteout
  function sampleBgColorAt(xPt, yPt) {
    try {
      const bgCanvas = document.getElementById('pdfEdBgCanvas');
      if (!bgCanvas) return '#FFFFFF';
      const ctx = bgCanvas.getContext('2d');
      const dpr = bgCanvas.width / Math.max(1, editorState.pageWidthPt * editorState.zoom);
      const px = clamp(Math.round((xPt - 3) * editorState.zoom * dpr), 0, bgCanvas.width - 1);
      const py = clamp(Math.round((yPt - 2) * editorState.zoom * dpr), 0, bgCanvas.height - 1);
      const data = ctx.getImageData(px, py, 1, 1).data;
      return rgbToHex(data[0], data[1], data[2]);
    } catch (e) {
      return '#FFFFFF';
    }
  }

  // Group pdf.js text items directly from the PDF page into clickable text lines
  async function extractClickableTextBlocks(page, baseVp) {
    try {
      const textContent = await page.getTextContent();
      const raw = [];
      for (const item of textContent.items) {
        if (!item.str || !item.str.trim()) continue;
        const tx = window.pdfjsLib.Util.transform(baseVp.transform, item.transform);
        // tx[0],tx[1],tx[2],tx[3],tx[4],tx[5] in viewport (top-left origin)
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
          fontSize: Math.round(fontH * 10) / 10
        });
      }

      raw.sort((a, b) => {
        if (Math.abs(a.baselineY - b.baselineY) > 4.5) return a.baselineY - b.baselineY;
        return a.x - b.x;
      });

      const blocks = [];
      let cur = null;
      for (const it of raw) {
        if (cur && Math.abs(cur.baselineY - it.baselineY) <= 4.5 && (it.x - (cur.x + cur.w)) <= it.fontSize * 1.5) {
          const gap = it.x - (cur.x + cur.w);
          cur.text += (gap > it.fontSize * 0.18 ? ' ' : '') + it.text;
          cur.w = Math.max(cur.w, (it.x + it.w) - cur.x);
          cur.fontSize = Math.max(cur.fontSize, it.fontSize);
          cur.h = Math.max(cur.h, it.h);
        } else {
          if (cur) blocks.push(cur);
          cur = {
            id: 'orig_' + page.pageNumber + '_' + blocks.length,
            baselineY: it.baselineY,
            x: it.x,
            y: it.y,
            w: it.w,
            h: it.h,
            fontSize: it.fontSize,
            text: it.text
          };
        }
      }
      if (cur) blocks.push(cur);
      return blocks;
    } catch (err) {
      return [];
    }
  }

  const PdfEditor = {
    init() {
      this.bindEvents();
    },

    bindEvents() {
      const closeBtn = document.getElementById('pdfEdCloseBtn');
      if (closeBtn) closeBtn.addEventListener('click', () => this.close(false));

      const applyBtn = document.getElementById('pdfEdApplyExportBtn');
      if (applyBtn) applyBtn.addEventListener('click', () => this.applyAndExport());

      const saveBtn = document.getElementById('pdfEdSaveStayBtn');
      if (saveBtn) saveBtn.addEventListener('click', () => {
        this.syncEditsToState();
        if (window.showToast) window.showToast('Edits saved to workspace! Click "Edit PDF Now" when ready to export.', '#7C3AED');
        this.close(false);
      });

      // Tool buttons
      document.querySelectorAll('[data-ed-tool]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = btn.getAttribute('data-ed-tool');
          if (t === 'image') {
            document.getElementById('pdfEdImageInput')?.click();
            return;
          }
          this.setActiveTool(t);
        });
      });

      // Image upload handler
      const imgInput = document.getElementById('pdfEdImageInput');
      if (imgInput) {
        imgInput.addEventListener('change', async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result;
            const img = new Image();
            img.onload = () => {
              const maxW = Math.min(220, editorState.pageWidthPt * 0.4);
              const ratio = (img.naturalHeight || 1) / (img.naturalWidth || 1);
              const w = maxW;
              const h = maxW * ratio;
              const ann = {
                id: uid(),
                type: 'image',
                x: (editorState.pageWidthPt - w) / 2,
                y: (editorState.pageHeightPt - h) / 2,
                w,
                h,
                dataUrl,
                opacity: 1.0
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
          e.target.value = '';
        });
      }

      // Undo / Redo
      document.getElementById('pdfEdUndoBtn')?.addEventListener('click', () => this.undo());
      document.getElementById('pdfEdRedoBtn')?.addEventListener('click', () => this.redo());

      // Page Navigation
      document.getElementById('pdfEdPrevPageBtn')?.addEventListener('click', () => this.goToPage(editorState.currentPage - 1));
      document.getElementById('pdfEdNextPageBtn')?.addEventListener('click', () => this.goToPage(editorState.currentPage + 1));

      // Zoom
      document.getElementById('pdfEdZoomInBtn')?.addEventListener('click', () => this.setZoom(editorState.zoom + 0.15));
      document.getElementById('pdfEdZoomOutBtn')?.addEventListener('click', () => this.setZoom(editorState.zoom - 0.15));

      // Style controls
      document.getElementById('pdfEdFontFamily')?.addEventListener('change', (e) => this.updateSelectedStyle('fontFamily', e.target.value));
      document.getElementById('pdfEdFontSize')?.addEventListener('change', (e) => this.updateSelectedStyle('fontSize', parseInt(e.target.value, 10) || 16));
      document.getElementById('pdfEdBoldBtn')?.addEventListener('click', () => this.toggleSelectedStyle('bold'));
      document.getElementById('pdfEdItalicBtn')?.addEventListener('click', () => this.toggleSelectedStyle('italic'));
      document.getElementById('pdfEdColor')?.addEventListener('input', (e) => this.updateSelectedStyle('color', e.target.value));
      document.getElementById('pdfEdFillColor')?.addEventListener('input', (e) => this.updateSelectedStyle('fillColor', e.target.value));
      document.getElementById('pdfEdStrokeWidth')?.addEventListener('change', (e) => this.updateSelectedStyle('strokeWidth', parseInt(e.target.value, 10) || 3));
      document.getElementById('pdfEdDeleteSelectedBtn')?.addEventListener('click', () => this.deleteSelected());

      // Stamp presets
      document.getElementById('pdfEdStampBtn')?.addEventListener('click', () => {
        const stampText = prompt('Enter stamp label (e.g. APPROVED, CONFIDENTIAL, PAID, REVIEWED):', 'APPROVED');
        if (!stampText) return;
        const ann = {
          id: uid(),
          type: 'stamp',
          x: editorState.pageWidthPt / 2 - 80,
          y: editorState.pageHeightPt / 2 - 22,
          w: 160,
          h: 44,
          text: stampText.toUpperCase(),
          color: editorState.style.color || '#E11D48',
          fontSize: 18,
          bold: true
        };
        getPageAnns().push(ann);
        editorState.selectedId = ann.id;
        pushHistory();
        this.setActiveTool('select');
        this.renderOverlay();
      });

      // Keyboard shortcuts
      window.addEventListener('keydown', (e) => {
        if (!editorState.isOpen) return;
        if (editorState.editingTextId) {
          if (e.key === 'Escape') {
            this.finishInlineTextEdit();
          }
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

      // Canvas pointer interactions
      const overlay = document.getElementById('pdfEdOverlayLayer');
      if (overlay) {
        overlay.addEventListener('pointerdown', (e) => this.onPointerDown(e));
        window.addEventListener('pointermove', (e) => this.onPointerMove(e));
        window.addEventListener('pointerup', (e) => this.onPointerUp(e));
      }
    },

    async open(fileObj, startPage = 1) {
      if (!fileObj || !fileObj.bytes) {
        if (window.showToast) window.showToast('Please load a PDF file first!', '#E11D48');
        return;
      }
      if ((fileObj.ext || '').toLowerCase() !== 'pdf' && fileObj.type !== 'application/pdf') {
        if (window.showToast) window.showToast('Visual Click-to-Edit Studio works on PDF files.', '#E11D48');
        return;
      }

      editorState.file = fileObj;
      editorState.currentPage = clamp(startPage, 1, fileObj.pageCount || 1);
      editorState.selectedId = null;
      editorState.editingTextId = null;
      editorState.zoom = window.innerWidth < 768 ? 0.72 : 1.05;

      // Restore any previously saved visual edits for this file
      const appState = getAppState();
      if (appState && appState.visualEdits && appState.visualEdits[fileObj.id]) {
        editorState.annotationsByPage = cloneAnnotations(appState.visualEdits[fileObj.id]);
      } else {
        editorState.annotationsByPage = {};
      }

      editorState.history = [cloneAnnotations(editorState.annotationsByPage)];
      editorState.historyIndex = 0;
      updateUndoRedoButtons();

      const modal = document.getElementById('pdfEditorModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      editorState.isOpen = true;

      document.getElementById('pdfEdFileName').textContent = fileObj.name;

      if (window.pdfjsLib) {
        try {
          const loadingTask = window.pdfjsLib.getDocument({ data: fileObj.bytes.slice() });
          editorState.pdfDoc = await loadingTask.promise;
          editorState.totalPages = editorState.pdfDoc.numPages;
          await this.renderCurrentPage();
        } catch (err) {
          if (window.showToast) window.showToast('Could not load PDF in editor: ' + err.message, '#E11D48');
        }
      }

      // Default to Click-to-Edit existing text when text blocks exist, else Select/Move
      this.setActiveTool(editorState.existingTextBlocks.length > 0 ? 'edit-text' : 'select');
      this.syncStyleToolbar();
    },

    close(clearEdits = false) {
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
      const appState = getAppState();
      if (!editorState.file || !appState) return;
      if (!appState.visualEdits) appState.visualEdits = {};
      appState.visualEdits[editorState.file.id] = cloneAnnotations(editorState.annotationsByPage);
      if (typeof window.renderLivePreviewStage === 'function') {
        window.renderLivePreviewStage();
      }
      if (typeof window.updateEditPdfStatusBanner === 'function') {
        window.updateEditPdfStatusBanner();
      }
    },

    async applyAndExport() {
      this.finishInlineTextEdit();
      this.syncEditsToState();
      this.close(false);
      const appState = getAppState();
      if (appState && appState.activeToolId !== 'edit-pdf' && typeof window.openToolWorkspace === 'function') {
        await window.openToolWorkspace('edit-pdf', true);
      }
      if (typeof window.executeActiveTool === 'function') {
        await window.executeActiveTool();
      }
    },

    setActiveTool(toolName, keepInlineEdit = false) {
      if (!keepInlineEdit) {
        this.finishInlineTextEdit();
      }
      editorState.activeTool = toolName;
      if (toolName !== 'select' && !keepInlineEdit) editorState.selectedId = null;

      document.querySelectorAll('[data-ed-tool]').forEach(btn => {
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
        const hints = {
          'select': 'Click any element to select, drag to move, drag corners to resize, or double-click text to edit.',
          'edit-text': 'Click directly on any highlighted text in the PDF to edit or replace it in place!',
          'text': 'Click anywhere on the page to add a new text box.',
          'highlight': 'Drag across text or an area to apply a translucent highlight.',
          'underline': 'Drag horizontally under text to add an underline.',
          'strike': 'Drag horizontally across text to strike it out.',
          'draw': 'Click and drag to draw freehand ink annotations.',
          'rect': 'Drag on the page to draw a rectangle.',
          'circle': 'Drag on the page to draw an ellipse / circle.',
          'line': 'Drag to draw a straight line.',
          'arrow': 'Drag from start to end to draw an arrow.',
          'check': 'Click anywhere to place a green checkmark (✓).',
          'cross': 'Click anywhere to place a red cross (✕).',
          'whiteout': 'Drag over any unwanted area to cover it with a clean white box.'
        };
        hint.textContent = hints[toolName] || '';
      }

      this.renderOverlay();
    },

    setZoom(newZoom) {
      editorState.zoom = clamp(Math.round(newZoom * 100) / 100, 0.4, 2.5);
      this.renderCurrentPage();
    },

    async goToPage(pageNum) {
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
        const page = await editorState.pdfDoc.getPage(editorState.currentPage);
        const baseVp = page.getViewport({ scale: 1.0 });
        editorState.pageWidthPt = baseVp.width;
        editorState.pageHeightPt = baseVp.height;

        const dpr = window.devicePixelRatio || 1.5;
        const cssW = Math.round(baseVp.width * editorState.zoom);
        const cssH = Math.round(baseVp.height * editorState.zoom);

        const bgCanvas = document.getElementById('pdfEdBgCanvas');
        const stageWrap = document.getElementById('pdfEdPageWrapper');
        const overlay = document.getElementById('pdfEdOverlayLayer');

        if (stageWrap) {
          stageWrap.style.width = cssW + 'px';
          stageWrap.style.height = cssH + 'px';
        }
        if (overlay) {
          overlay.style.width = cssW + 'px';
          overlay.style.height = cssH + 'px';
        }

        if (bgCanvas) {
          const renderVp = page.getViewport({ scale: editorState.zoom * dpr });
          bgCanvas.width = renderVp.width;
          bgCanvas.height = renderVp.height;
          bgCanvas.style.width = cssW + 'px';
          bgCanvas.style.height = cssH + 'px';

          const ctx = bgCanvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
          await page.render({ canvasContext: ctx, viewport: renderVp }).promise;
        }

        editorState.existingTextBlocks = await extractClickableTextBlocks(page, baseVp);

        const pageCounter = document.getElementById('pdfEdPageCounter');
        if (pageCounter) pageCounter.textContent = `Page ${editorState.currentPage} / ${editorState.totalPages}`;

        const zoomLabel = document.getElementById('pdfEdZoomLabel');
        if (zoomLabel) zoomLabel.textContent = Math.round(editorState.zoom * 100) + '%';

        this.renderOverlay();
      } catch (err) {
        console.error('Editor page render error:', err);
      } finally {
        editorState.rendering = false;
      }
    },

    // Convert mouse/touch client coords to PDF points (top-left origin)
    clientToPdfPt(clientX, clientY) {
      const overlay = document.getElementById('pdfEdOverlayLayer');
      if (!overlay) return { x: 0, y: 0 };
      const rect = overlay.getBoundingClientRect();
      const x = (clientX - rect.left) / editorState.zoom;
      const y = (clientY - rect.top) / editorState.zoom;
      return {
        x: clamp(x, 0, editorState.pageWidthPt),
        y: clamp(y, 0, editorState.pageHeightPt)
      };
    },

    syncStyleToolbar() {
      const anns = getPageAnns();
      const sel = anns.find(a => a.id === editorState.selectedId);
      const src = sel || editorState.style;

      const ff = document.getElementById('pdfEdFontFamily');
      const fs = document.getElementById('pdfEdFontSize');
      const col = document.getElementById('pdfEdColor');
      const fill = document.getElementById('pdfEdFillColor');
      const sw = document.getElementById('pdfEdStrokeWidth');
      const boldBtn = document.getElementById('pdfEdBoldBtn');
      const italicBtn = document.getElementById('pdfEdItalicBtn');
      const delBtn = document.getElementById('pdfEdDeleteSelectedBtn');

      if (ff && src.fontFamily) ff.value = src.fontFamily;
      if (fs && src.fontSize) fs.value = Math.round(src.fontSize);
      if (col && src.color) col.value = src.color;
      if (fill && src.fillColor) fill.value = src.fillColor;
      if (sw && src.strokeWidth) sw.value = src.strokeWidth;

      if (boldBtn) boldBtn.classList.toggle('bg-violet-600', !!src.bold);
      if (boldBtn) boldBtn.classList.toggle('text-white', !!src.bold);
      if (italicBtn) italicBtn.classList.toggle('bg-violet-600', !!src.italic);
      if (italicBtn) italicBtn.classList.toggle('text-white', !!src.italic);
      if (delBtn) delBtn.classList.toggle('hidden', !sel);
    },

    updateSelectedStyle(prop, val) {
      editorState.style[prop] = val;
      if (editorState.selectedId) {
        const ann = getPageAnns().find(a => a.id === editorState.selectedId);
        if (ann) {
          ann[prop] = val;
          pushHistory();
          this.renderOverlay();
        }
      }
      this.syncStyleToolbar();
    },

    toggleSelectedStyle(prop) {
      editorState.style[prop] = !editorState.style[prop];
      if (editorState.selectedId) {
        const ann = getPageAnns().find(a => a.id === editorState.selectedId);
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
      const idx = anns.findIndex(a => a.id === editorState.selectedId);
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

    // =========================================================================
    // RENDER OVERLAY ANNOTATIONS + CLICKABLE EXISTING TEXT BLOCKS
    // =========================================================================
    renderOverlay() {
      const overlay = document.getElementById('pdfEdOverlayLayer');
      if (!overlay) return;
      const z = editorState.zoom;
      overlay.innerHTML = '';

      // 1. Existing PDF text hit-boxes (1-click in edit-text mode, double-click in select mode)
      if (editorState.activeTool === 'edit-text' || editorState.activeTool === 'select') {
        const anns = getPageAnns();
        for (const blk of editorState.existingTextBlocks) {
          const alreadyEdited = anns.some(a => a.origId === blk.id);
          if (alreadyEdited) continue;

          const hit = document.createElement('div');
          if (editorState.activeTool === 'edit-text') {
            hit.className = 'absolute border border-dashed border-violet-500/55 bg-violet-500/5 hover:bg-violet-500/20 hover:border-violet-600 cursor-text transition-colors rounded-sm';
            hit.title = 'Click to edit: ' + blk.text;
            hit.addEventListener('pointerdown', (e) => {
              e.stopPropagation();
              this.startEditExistingText(blk);
            });
          } else {
            hit.className = 'absolute hover:outline hover:outline-1 hover:outline-dashed hover:outline-violet-400 cursor-text rounded-sm';
            hit.title = 'Double-click to edit existing text';
            hit.addEventListener('dblclick', (e) => {
              e.stopPropagation();
              this.startEditExistingText(blk);
            });
          }
          hit.style.left = (blk.x * z - 2) + 'px';
          hit.style.top = (blk.y * z - 2) + 'px';
          hit.style.width = (blk.w * z + 4) + 'px';
          hit.style.height = (blk.h * z + 4) + 'px';
          overlay.appendChild(hit);
        }
      }

      // 2. Render SVG layer for lines, arrows, freehand ink paths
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
          path.setAttribute('stroke-width', ann.strokeWidth || 3);
          path.setAttribute('stroke-linecap', 'round');
          path.setAttribute('stroke-linejoin', 'round');
          svg.appendChild(path);
        } else if (ann.type === 'line' || ann.type === 'arrow' || ann.type === 'underline' || ann.type === 'strike') {
          const line = document.createElementNS(svgNS, 'line');
          line.setAttribute('x1', ann.x1);
          line.setAttribute('y1', ann.y1);
          line.setAttribute('x2', ann.x2);
          line.setAttribute('y2', ann.y2);
          line.setAttribute('stroke', ann.color || '#E11D48');
          line.setAttribute('stroke-width', ann.strokeWidth || 2.5);
          line.setAttribute('stroke-linecap', 'round');
          svg.appendChild(line);

          if (ann.type === 'arrow') {
            const angle = Math.atan2(ann.y2 - ann.y1, ann.x2 - ann.x1);
            const headLen = 10 + (ann.strokeWidth || 2);
            const p1x = ann.x2 - headLen * Math.cos(angle - Math.PI / 6);
            const p1y = ann.y2 - headLen * Math.sin(angle - Math.PI / 6);
            const p2x = ann.x2 - headLen * Math.cos(angle + Math.PI / 6);
            const p2y = ann.y2 - headLen * Math.sin(angle + Math.PI / 6);
            const poly = document.createElementNS(svgNS, 'polygon');
            poly.setAttribute('points', `${ann.x2},${ann.y2} ${p1x},${p1y} ${p2x},${p2y}`);
            poly.setAttribute('fill', ann.color || '#E11D48');
            svg.appendChild(poly);
          }
        }
      }
      overlay.appendChild(svg);

      // 3. Render HTML interactive nodes for each annotation
      for (const ann of anns) {
        const isSel = ann.id === editorState.selectedId;
        const isEditing = ann.id === editorState.editingTextId;
        const box = document.createElement('div');
        box.setAttribute('data-ann-id', ann.id);

        // Compute bounding box for line/draw items so they can still be selected & moved
        let bx = ann.x, by = ann.y, bw = ann.w, bh = ann.h;
        if (ann.type === 'draw' && ann.points?.length) {
          const xs = ann.points.map(p => p.x);
          const ys = ann.points.map(p => p.y);
          bx = Math.min(...xs) - 4;
          by = Math.min(...ys) - 4;
          bw = Math.max(12, Math.max(...xs) - bx + 4);
          bh = Math.max(12, Math.max(...ys) - by + 4);
        } else if (['line', 'arrow', 'underline', 'strike'].includes(ann.type)) {
          bx = Math.min(ann.x1, ann.x2) - 4;
          by = Math.min(ann.y1, ann.y2) - 4;
          bw = Math.max(12, Math.abs(ann.x2 - ann.x1) + 8);
          bh = Math.max(12, Math.abs(ann.y2 - ann.y1) + 8);
        }

        box.style.position = 'absolute';
        box.style.left = (bx * z) + 'px';
        box.style.top = (by * z) + 'px';
        box.style.width = (bw * z) + 'px';
        box.style.height = (bh * z) + 'px';
        box.style.boxSizing = 'border-box';
        box.style.cursor = editorState.activeTool === 'select' ? 'move' : 'inherit';

        if (ann.type === 'text' || ann.type === 'replace-text') {
          if (ann.type === 'replace-text') {
            box.style.backgroundColor = ann.bgColor || '#FFFFFF';
          }
          if (isEditing) {
            const ta = document.createElement('textarea');
            ta.value = ann.text || '';
            ta.className = 'w-full h-full resize-none bg-white/95 outline outline-2 outline-violet-600 rounded-sm p-0.5 leading-tight shadow-sm';
            ta.style.fontFamily = ann.fontFamily === 'Times' ? 'Georgia, serif' : ann.fontFamily === 'Courier' ? 'monospace' : 'Helvetica, Arial, sans-serif';
            ta.style.fontSize = ((ann.fontSize || 16) * z) + 'px';
            ta.style.fontWeight = ann.bold ? '700' : '400';
            ta.style.fontStyle = ann.italic ? 'italic' : 'normal';
            ta.style.color = ann.color || '#1E293B';
            ta.addEventListener('pointerdown', (e) => e.stopPropagation());
            ta.addEventListener('input', () => {
              ann.text = ta.value;
              // Auto-grow box height/width cleanly for multi-line or expanded text
              if (ta.scrollHeight > box.clientHeight) {
                const newH = Math.ceil(ta.scrollHeight / z) + 4;
                ann.h = Math.max(ann.h, newH);
                box.style.height = (ann.h * z) + 'px';
              }
            });
            ta.addEventListener('blur', () => {
              this.finishInlineTextEdit();
            });
            box.appendChild(ta);
            setTimeout(() => {
              ta.focus();
              ta.select();
            }, 15);
          } else {
            const span = document.createElement('div');
            span.textContent = ann.text || '';
            span.className = 'w-full h-full overflow-hidden whitespace-pre-wrap leading-tight select-none';
            span.style.fontFamily = ann.fontFamily === 'Times' ? 'Georgia, serif' : ann.fontFamily === 'Courier' ? 'monospace' : 'Helvetica, Arial, sans-serif';
            span.style.fontSize = ((ann.fontSize || 16) * z) + 'px';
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
        } else if (ann.type === 'highlight') {
          box.style.backgroundColor = ann.fillColor || '#FEF08A';
          box.style.opacity = '0.42';
        } else if (ann.type === 'whiteout') {
          box.style.backgroundColor = '#FFFFFF';
          box.style.border = isSel ? '1px solid #7C3AED' : '1px dashed rgba(148,163,184,0.45)';
        } else if (ann.type === 'rect') {
          box.style.border = `${Math.max(1, (ann.strokeWidth || 2) * z)}px solid ${ann.color || '#7C3AED'}`;
          box.style.backgroundColor = ann.fillColor && ann.fillColor !== 'transparent' ? ann.fillColor + '33' : 'transparent';
        } else if (ann.type === 'circle') {
          box.style.borderRadius = '9999px';
          box.style.border = `${Math.max(1, (ann.strokeWidth || 2) * z)}px solid ${ann.color || '#7C3AED'}`;
          box.style.backgroundColor = ann.fillColor && ann.fillColor !== 'transparent' ? ann.fillColor + '33' : 'transparent';
        } else if (ann.type === 'check') {
          box.innerHTML = `<div class="w-full h-full flex items-center justify-center font-black select-none" style="color:${ann.color || '#16A34A'}; font-size:${Math.round(bh * z * 0.85)}px; line-height:1;">✓</div>`;
        } else if (ann.type === 'cross') {
          box.innerHTML = `<div class="w-full h-full flex items-center justify-center font-black select-none" style="color:${ann.color || '#E11D48'}; font-size:${Math.round(bh * z * 0.85)}px; line-height:1;">✕</div>`;
        } else if (ann.type === 'stamp') {
          box.style.border = `${Math.max(2, 2.5 * z)}px solid ${ann.color || '#E11D48'}`;
          box.style.borderRadius = (6 * z) + 'px';
          box.style.backgroundColor = 'rgba(255,255,255,0.85)';
          box.innerHTML = `<div class="w-full h-full flex items-center justify-center font-extrabold tracking-widest select-none" style="color:${ann.color || '#E11D48'}; font-size:${Math.round((ann.fontSize || 18) * z)}px;">${ann.text}</div>`;
        } else if (ann.type === 'image') {
          box.innerHTML = `<img src="${ann.dataUrl}" class="w-full h-full object-contain pointer-events-none select-none" />`;
        }

        // Selection ring + Canva-style corner resize handles
        if (isSel && !isEditing) {
          box.style.outline = '2px solid #7C3AED';
          box.style.outlineOffset = '1px';
          if (!['draw', 'line', 'arrow', 'underline', 'strike'].includes(ann.type)) {
            ['nw', 'ne', 'sw', 'se'].forEach(corner => {
              const handle = document.createElement('div');
              handle.className = 'absolute w-2.5 h-2.5 bg-white border-2 border-violet-600 rounded-sm';
              handle.style.cursor = corner + '-resize';
              if (corner.includes('n')) handle.style.top = '-5px';
              if (corner.includes('s')) handle.style.bottom = '-5px';
              if (corner.includes('w')) handle.style.left = '-5px';
              if (corner.includes('e')) handle.style.right = '-5px';
              handle.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                editorState.dragMode = 'resize';
                editorState.resizeHandle = corner;
                editorState.dragStartPt = this.clientToPdfPt(e.clientX, e.clientY);
                editorState.dragOrigAnn = JSON.parse(JSON.stringify(ann));
              });
              box.appendChild(handle);
            });
          }
        }

        overlay.appendChild(box);
      }
    },

    startEditExistingText(blk) {
      this.finishInlineTextEdit();
      const sampledBg = sampleBgColorAt(blk.x, blk.y);
      const ann = {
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
        color: '#0F172A'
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
      const idx = anns.findIndex(a => a.id === editorState.editingTextId);
      if (idx !== -1 && (!anns[idx].text || !anns[idx].text.trim())) {
        anns.splice(idx, 1);
        editorState.selectedId = null;
      }
      editorState.editingTextId = null;
      pushHistory();
      this.syncStyleToolbar();
      this.renderOverlay();
    },

    // =========================================================================
    // POINTER INTERACTIONS (MOVE, RESIZE, DRAW, CREATE)
    // =========================================================================
    onPointerDown(e) {
      if (!editorState.isOpen) return;
      if (editorState.editingTextId) {
        this.finishInlineTextEdit();
        return;
      }

      const pt = this.clientToPdfPt(e.clientX, e.clientY);
      const tool = editorState.activeTool;

      // Check if clicking an existing annotation in select mode
      if (tool === 'select') {
        const annEl = e.target.closest('[data-ann-id]');
        if (annEl) {
          const id = annEl.getAttribute('data-ann-id');
          editorState.selectedId = id;
          const ann = getPageAnns().find(a => a.id === id);
          if (ann) {
            editorState.dragMode = 'move';
            editorState.dragStartPt = pt;
            editorState.dragOrigAnn = JSON.parse(JSON.stringify(ann));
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
        const ann = {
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
          color: editorState.style.color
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
        const ann = {
          id: uid(),
          type: tool,
          x: pt.x - 14,
          y: pt.y - 14,
          w: 28,
          h: 28,
          color: tool === 'check' ? '#16A34A' : '#E11D48'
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
        const ann = {
          id: uid(),
          type: 'draw',
          points: editorState.activeDrawPoints,
          color: editorState.style.color,
          strokeWidth: editorState.style.strokeWidth
        };
        getPageAnns().push(ann);
        editorState.selectedId = ann.id;
        this.renderOverlay();
        return;
      }

      if (['highlight', 'rect', 'circle', 'whiteout'].includes(tool)) {
        editorState.dragMode = 'create-box';
        editorState.dragStartPt = pt;
        const ann = {
          id: uid(),
          type: tool,
          x: pt.x,
          y: pt.y,
          w: 4,
          h: 4,
          color: editorState.style.color,
          fillColor: tool === 'highlight' ? editorState.style.fillColor : 'transparent',
          strokeWidth: editorState.style.strokeWidth
        };
        getPageAnns().push(ann);
        editorState.selectedId = ann.id;
        this.renderOverlay();
        return;
      }

      if (['line', 'arrow', 'underline', 'strike'].includes(tool)) {
        editorState.dragMode = 'create-line';
        editorState.dragStartPt = pt;
        const ann = {
          id: uid(),
          type: tool,
          x1: pt.x,
          y1: pt.y,
          x2: pt.x + 2,
          y2: pt.y,
          color: tool === 'underline' ? '#2563EB' : tool === 'strike' ? '#E11D48' : editorState.style.color,
          strokeWidth: tool === 'underline' || tool === 'strike' ? 2 : editorState.style.strokeWidth
        };
        getPageAnns().push(ann);
        editorState.selectedId = ann.id;
        this.renderOverlay();
      }
    },

    onPointerMove(e) {
      if (!editorState.isOpen || !editorState.dragMode) return;
      const pt = this.clientToPdfPt(e.clientX, e.clientY);
      const ann = getPageAnns().find(a => a.id === editorState.selectedId);
      if (!ann) return;

      if (editorState.dragMode === 'move') {
        const dx = pt.x - editorState.dragStartPt.x;
        const dy = pt.y - editorState.dragStartPt.y;
        const orig = editorState.dragOrigAnn;
        if (ann.type === 'draw' && orig.points) {
          ann.points = orig.points.map(p => ({ x: p.x + dx, y: p.y + dy }));
        } else if (['line', 'arrow', 'underline', 'strike'].includes(ann.type)) {
          ann.x1 = orig.x1 + dx;
          ann.y1 = orig.y1 + dy;
          ann.x2 = orig.x2 + dx;
          ann.y2 = orig.y2 + dy;
        } else {
          ann.x = clamp(orig.x + dx, 0, editorState.pageWidthPt - 10);
          ann.y = clamp(orig.y + dy, 0, editorState.pageHeightPt - 10);
        }
        this.renderOverlay();
      } else if (editorState.dragMode === 'resize') {
        const dx = pt.x - editorState.dragStartPt.x;
        const dy = pt.y - editorState.dragStartPt.y;
        const orig = editorState.dragOrigAnn;
        const hnd = editorState.resizeHandle;
        if (hnd.includes('e')) ann.w = Math.max(16, orig.w + dx);
        if (hnd.includes('s')) ann.h = Math.max(14, orig.h + dy);
        if (hnd.includes('w')) {
          const nw = Math.max(16, orig.w - dx);
          ann.x = orig.x + (orig.w - nw);
          ann.w = nw;
        }
        if (hnd.includes('n')) {
          const nh = Math.max(14, orig.h - dy);
          ann.y = orig.y + (orig.h - nh);
          ann.h = nh;
        }
        this.renderOverlay();
      } else if (editorState.dragMode === 'draw') {
        const pts = editorState.activeDrawPoints;
        const last = pts[pts.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
          pts.push({ x: pt.x, y: pt.y });
          this.renderOverlay();
        }
      } else if (editorState.dragMode === 'create-box') {
        const sx = editorState.dragStartPt.x;
        const sy = editorState.dragStartPt.y;
        ann.x = Math.min(sx, pt.x);
        ann.y = Math.min(sy, pt.y);
        ann.w = Math.max(10, Math.abs(pt.x - sx));
        ann.h = Math.max(10, Math.abs(pt.y - sy));
        this.renderOverlay();
      } else if (editorState.dragMode === 'create-line') {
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
    }
  };

  window.PDFMaxxEditor = PdfEditor;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => PdfEditor.init());
  } else {
    PdfEditor.init();
  }
})(window);
