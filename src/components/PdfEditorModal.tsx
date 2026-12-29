'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { navigateApp } from '@/lib/native-bridge';
import { PDFMaxxEditor } from '@/lib/pdf-editor';
import { executeToolWorkflow } from '@/lib/processor';
import { getToolById } from '@/lib/tools-config';
import { saveToVault } from '@/lib/vault';
import { useAppStore } from '@/store/useAppStore';

const STAMP_PRESETS = ['APPROVED', 'CONFIDENTIAL', 'PAID', 'REVIEWED', 'DRAFT', 'VOID'];

interface ToolButtonDef {
  tool: string;
  icon: string;
  label: string;
  shortLabel: string;
  title: string;
  iconClass?: string;
}

const TOOL_GROUPS: ToolButtonDef[][] = [
  [
    { tool: 'select', icon: '↖', label: 'Select / Move', shortLabel: 'Select', title: 'Select, Move & Resize' },
    { tool: 'edit-text', icon: '✎', label: 'Edit Text', shortLabel: 'Edit Text', title: 'Click Existing PDF Text to Edit' },
    { tool: 'text', icon: 'T', label: 'Add Text', shortLabel: 'Text', title: 'Add New Text Box', iconClass: 'font-serif font-bold' },
    { tool: 'image', icon: '🖼', label: 'Add Image', shortLabel: 'Image', title: 'Insert Image (PNG/JPG/WebP)' },
  ],
  [
    { tool: 'draw', icon: '🖊', label: 'Freehand Draw', shortLabel: 'Draw', title: 'Freehand Draw' },
    { tool: 'highlight', icon: '🖍', label: 'Highlight', shortLabel: 'Highlight', title: 'Highlight Text' },
    { tool: 'underline', icon: 'U', label: 'Underline', shortLabel: 'Underline', title: 'Underline Text', iconClass: 'underline font-bold' },
    { tool: 'strike', icon: 'S', label: 'Strikethrough', shortLabel: 'Strike', title: 'Strikethrough Text', iconClass: 'line-through font-bold' },
  ],
  [
    { tool: 'rect', icon: '▭', label: 'Rectangle', shortLabel: 'Rect', title: 'Rectangle' },
    { tool: 'circle', icon: '◯', label: 'Circle', shortLabel: 'Circle', title: 'Circle / Ellipse' },
    { tool: 'line', icon: '╱', label: 'Line', shortLabel: 'Line', title: 'Straight Line' },
    { tool: 'arrow', icon: '➔', label: 'Arrow', shortLabel: 'Arrow', title: 'Arrow' },
  ],
  [
    { tool: 'check', icon: '✓', label: 'Checkmark', shortLabel: 'Check', title: 'Insert Checkmark', iconClass: 'text-emerald-600 font-bold' },
    { tool: 'cross', icon: '✕', label: 'Cross Mark', shortLabel: 'Cross', title: 'Insert Cross', iconClass: 'text-rose-600 font-bold' },
    { tool: 'whiteout', icon: '⬜', label: 'Whiteout', shortLabel: 'Whiteout', title: 'Whiteout / Cover Area' },
  ],
];

export function PdfEditorModal() {
  const router = useRouter();
  const pathname = usePathname();
  const editorModal = useAppStore((s) => s.editorModal);

  useEffect(() => {
    PDFMaxxEditor.setCallbacks({
      onApplyAndExport: async (file) => {
        const store = useAppStore.getState();
        const editTool = getToolById('edit-pdf');
        if (!editTool) return;

        try {
          store.showToast('Applying visual edits to PDF...', '#7C3AED');
          const result = await executeToolWorkflow(editTool, [file], {
            options: {},
            signatureDataUrl: store.signatureDataUrl,
            visualEdits: store.visualEdits,
            formFields: store.formFields,
          });
          store.setLastOutput(result);
          store.incrementFilesProcessedLocally(1);
          saveToVault({
            toolId: editTool.id,
            toolTitle: editTool.title,
            filename: result.filename,
            mime: result.mime,
            ext: result.ext,
            size: result.bytes.length,
            summary: result.summary,
            bytes: result.bytes,
          })
            .then((entries) => {
              if (entries.length > 0) store.setVaultEntries(entries);
            })
            .catch(() => {});
          store.showToast('Visual PDF edits exported! Ready to download.', '#7C3AED');
          if (!pathname.includes('/tools/edit-pdf')) {
            navigateApp('/tools/edit-pdf', router);
          }
        } catch (err) {
          store.showToast(`Export error: ${(err as Error).message}`, '#E11D48');
        }
      },
    });
    PDFMaxxEditor.init();
    return () => {
      PDFMaxxEditor.destroy();
    };
  }, [pathname, router]);

  useEffect(() => {
    if (editorModal.isOpen && editorModal.file) {
      PDFMaxxEditor.open(editorModal.file, editorModal.page || 1);
    }
    if (!editorModal.isOpen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, [editorModal]);

  return (
    <div
      id="pdfEditorModal"
      className="fixed inset-0 h-dvh z-[100] bg-slate-950/95 hidden flex-col select-none overflow-hidden"
      style={{ paddingTop: 'var(--sat)' }}
    >
      {/* Header + Formatting Bar */}
      <header
        id="pdfEdHeader"
        className="bg-white dark:bg-gray-900 border-b border-slate-200 dark:border-gray-800 px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-col gap-1.5 shrink-0 z-20"
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="hidden md:inline-block px-2 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
              PDF Studio
            </span>
            <span
              id="pdfEdFileName"
              className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate max-w-[96px] sm:max-w-[180px] md:max-w-xs"
            >
              document.pdf
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                id="pdfEdUndoBtn"
                type="button"
                className="min-w-[30px] h-7 sm:h-8 px-1.5 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 disabled:opacity-35 text-sm font-bold text-slate-700 dark:text-slate-200"
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                ↶
              </button>
              <button
                id="pdfEdRedoBtn"
                type="button"
                className="min-w-[30px] h-7 sm:h-8 px-1.5 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 disabled:opacity-35 text-sm font-bold text-slate-700 dark:text-slate-200"
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
              >
                ↷
              </button>
              <button
                id="pdfEdDeleteSelectedBtn"
                type="button"
                className="hidden h-7 sm:h-8 px-2 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-200 dark:hover:bg-rose-900/60"
                title="Delete Selected (Del)"
                aria-label="Delete Selected"
              >
                🗑<span className="hidden sm:inline ml-1">Delete</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="pdfEdSaveStayBtn"
              type="button"
              className="h-7 sm:h-8 px-2 sm:px-3 rounded-xl bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
            >
              <span className="sm:hidden">Save</span>
              <span className="hidden sm:inline">Save &amp; Close</span>
            </button>
            <button
              id="pdfEdApplyExportBtn"
              type="button"
              className="h-7 sm:h-8 px-2.5 sm:px-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-md flex items-center gap-1"
            >
              <span className="sm:hidden">Export</span>
              <span className="hidden sm:inline">Apply &amp; Export PDF</span>
            </button>
            <button
              id="pdfEdCloseBtn"
              type="button"
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              title="Close"
              aria-label="Close Studio"
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Formatting controls — scrollable horizontally on small viewports */}
        <div className="flex items-center gap-1.5 text-xs overflow-x-auto custom-scrollbar pb-0.5">
          <select
            id="pdfEdFontFamily"
            className="h-7 px-2 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-xs font-medium text-slate-800 dark:text-slate-100 shrink-0"
            title="Font Family"
            aria-label="Font Family"
          >
            <option value="Helvetica">Helvetica / Sans</option>
            <option value="Times">Times / Serif</option>
            <option value="Courier">Courier / Mono</option>
          </select>
          <label className="flex items-center gap-1 shrink-0" title="Font Size (pt)">
            <input
              id="pdfEdFontSize"
              type="number"
              min="2"
              max="144"
              step="0.5"
              defaultValue={14}
              className="w-14 h-7 px-2 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-xs font-mono text-slate-800 dark:text-slate-100"
              aria-label="Font Size (pt)"
            />
            <span className="hidden sm:inline text-[10px] font-semibold text-slate-500">pt</span>
          </label>
          <button
            id="pdfEdBoldBtn"
            type="button"
            className="h-7 min-w-[28px] px-2 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-extrabold text-slate-800 dark:text-slate-100 shrink-0"
            title="Bold"
            aria-label="Bold"
          >
            B
          </button>
          <button
            id="pdfEdItalicBtn"
            type="button"
            className="h-7 min-w-[28px] px-2 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 italic font-serif font-bold text-slate-800 dark:text-slate-100 shrink-0"
            title="Italic"
            aria-label="Italic"
          >
            I
          </button>
          <label
            className="h-7 flex items-center gap-1 px-1.5 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 cursor-pointer shrink-0"
            title="Text / Stroke Color"
          >
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Ink</span>
            <input
              id="pdfEdColor"
              type="color"
              defaultValue="#1E293B"
              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
            />
          </label>
          <label
            className="h-7 flex items-center gap-1 px-1.5 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 cursor-pointer shrink-0"
            title="Highlight / Fill Color"
          >
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Fill</span>
            <input
              id="pdfEdFillColor"
              type="color"
              defaultValue="#FEF08A"
              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
            />
          </label>
          <select
            id="pdfEdStrokeWidth"
            defaultValue="3"
            className="h-7 px-2 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-xs font-mono text-slate-800 dark:text-slate-100 shrink-0"
            title="Stroke Thickness"
            aria-label="Stroke Thickness"
          >
            <option value="1">1px</option>
            <option value="2">2px</option>
            <option value="3">3px</option>
            <option value="5">5px</option>
            <option value="8">8px</option>
          </select>
        </div>
      </header>

      {/* Main workspace: Desktop left sidebar + PDF stage */}
      <div className="group flex-1 flex flex-col md:flex-row overflow-hidden relative min-h-0">
        {/* Desktop Tool Sidebar */}
        <aside className="hidden md:flex w-44 bg-white dark:bg-gray-900 border-r border-slate-200 dark:border-gray-800 p-2 flex-col gap-1 overflow-y-auto custom-scrollbar shrink-0 text-xs">
          {TOOL_GROUPS.map((group, gIdx) => (
            <div key={gIdx} className="flex flex-col gap-1">
              {gIdx > 0 && <div className="my-1 border-t border-slate-200 dark:border-gray-800" />}
              {group.map((item) => (
                <button
                  key={item.tool}
                  data-ed-tool={item.tool}
                  type="button"
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800"
                  title={item.title}
                >
                  <span className={`text-base w-5 text-center shrink-0 ${item.iconClass || ''}`}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          ))}
          <button
            id="pdfEdStampBtn"
            type="button"
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800"
            title="Insert Custom Stamp"
          >
            <span className="text-base w-5 text-center shrink-0">🏷</span>
            <span className="truncate">Stamp</span>
          </button>
        </aside>

        {/* Scrollable PDF Stage — uses margin-auto inside flex so zoomed edges never clip */}
        <main
          id="pdfEdStageContainer"
          className="flex-1 relative overflow-auto bg-[#525659] dark:bg-[#1e1e1e] custom-scrollbar min-h-0 min-w-0"
          style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}
        >
          <div className="w-max min-w-full min-h-full p-2 sm:p-6 md:p-8 flex">
            <div
              id="pdfEdPageWrapper"
              className="relative bg-white shadow-2xl shrink-0 m-auto"
            >
              <canvas id="pdfEdBgCanvas" className="block pointer-events-none" />
              <div id="pdfEdOverlayLayer" className="absolute inset-0 overflow-hidden" />
            </div>
          </div>

          {/* Non-blocking status / loading overlay */}
          <div
            id="pdfEdStatusOverlay"
            className="hidden fixed md:absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] items-center justify-center text-sm font-semibold text-white pointer-events-none z-10 px-6 text-center"
          />
        </main>

        {/* In-UI Stamp Picker Popover (replaces native window.prompt) */}
        <div
          id="pdfEdStampPopover"
          className="hidden absolute left-1/2 -translate-x-1/2 top-1 md:top-4 max-h-full overflow-y-auto z-30 w-[min(92vw,340px)] bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-2xl shadow-2xl p-3 flex-col gap-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">Insert Stamp</span>
            <button
              id="pdfEdStampCancelBtn"
              type="button"
              className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white px-1.5 py-0.5 rounded"
            >
              Close
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STAMP_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                data-stamp-preset={preset}
                className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold tracking-wider hover:bg-rose-100"
              >
                {preset}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              id="pdfEdStampInput"
              type="text"
              placeholder="Custom stamp label"
              className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-[16px] sm:text-xs font-semibold text-slate-900 dark:text-white"
            />
            <button
              id="pdfEdStampApplyBtn"
              type="button"
              className="h-9 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shrink-0"
            >
              Add
            </button>
          </div>
        </div>

        {/* Mobile / Small-Text Synced Inline Edit Bar (16px font prevents iOS Safari auto-zoom) */}
        <div
          id="pdfEdMobileTextBar"
          className="hidden md:absolute md:bottom-0 md:left-44 md:right-0 bg-white dark:bg-gray-900 border-t border-violet-300 dark:border-violet-800 px-2.5 py-2 flex-col gap-1.5 shrink-0 z-20 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-violet-700 dark:text-violet-300">
              Editing Text
              <span id="pdfEdMobileTextMeta" className="ml-2 font-mono font-normal text-slate-500 dark:text-slate-400" />
            </span>
            <div className="flex items-center gap-1.5">
              <button
                id="pdfEdMobileTextDeleteBtn"
                type="button"
                className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 font-bold"
              >
                Delete
              </button>
              <button
                id="pdfEdMobileTextDoneBtn"
                type="button"
                className="px-2.5 py-1 rounded-lg bg-violet-600 text-white font-bold"
              >
                Done
              </button>
            </div>
          </div>
          <textarea
            id="pdfEdMobileTextInput"
            aria-label="Edit text"
            rows={2}
            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-[16px] leading-snug text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="Type replacement text..."
          />
        </div>

        {/* Mobile Horizontal Tool Dock */}
        <nav
          className="md:hidden group-has-[#pdfEdMobileTextBar.flex]:hidden bg-white dark:bg-gray-900 border-t border-slate-200 dark:border-gray-800 px-2 py-1.5 flex items-center gap-1 overflow-x-auto custom-scrollbar shrink-0 z-10"
          aria-label="Editor tools"
        >
          {TOOL_GROUPS.flat().map((item) => (
            <button
              key={item.tool}
              data-ed-tool={item.tool}
              type="button"
              className="flex flex-col items-center justify-center min-w-[54px] h-12 px-1.5 rounded-xl font-semibold transition-all text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800 shrink-0"
              title={item.title}
            >
              <span className={`text-base leading-none ${item.iconClass || ''}`}>{item.icon}</span>
              <span className="text-[10px] mt-1 leading-none whitespace-nowrap">{item.shortLabel}</span>
            </button>
          ))}
          <button
            data-stamp-open="1"
            type="button"
            className="flex flex-col items-center justify-center min-w-[54px] h-12 px-1.5 rounded-xl font-semibold transition-all text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800 shrink-0"
            title="Insert Custom Stamp"
          >
            <span className="text-base leading-none">🏷</span>
            <span className="text-[10px] mt-1 leading-none whitespace-nowrap">Stamp</span>
          </button>
        </nav>

        <input id="pdfEdImageInput" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" />
      </div>

      {/* Footer: Page Navigation + Hint + Zoom Controls */}
      <footer
        className="min-h-[44px] overflow-x-auto px-2.5 sm:px-4 bg-white dark:bg-gray-900 border-t border-slate-200 dark:border-gray-800 flex items-center justify-between gap-2 text-xs shrink-0 z-20"
        style={{ paddingBottom: 'max(0.25rem, var(--sab))' }}
      >
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            id="pdfEdPrevPageBtn"
            type="button"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 font-bold text-slate-700 dark:text-slate-200"
            title="Previous Page"
            aria-label="Previous Page"
          >
            ◀
          </button>
          <span
            id="pdfEdPageCounter"
            className="font-mono font-semibold text-slate-700 dark:text-slate-200 min-w-[48px] text-center"
          >
            1 / 1
          </span>
          <button
            id="pdfEdNextPageBtn"
            type="button"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 font-bold text-slate-700 dark:text-slate-200"
            title="Next Page"
            aria-label="Next Page"
          >
            ▶
          </button>
        </div>

        <span id="pdfEdToolHint" className="hidden lg:inline text-slate-500 dark:text-slate-400 truncate max-w-xl" />

        <div className="flex items-center gap-1 shrink-0">
          <button
            id="pdfEdZoomFitBtn"
            type="button"
            className="h-8 px-2 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 font-bold text-slate-700 dark:text-slate-200"
            title="Fit Page to Width (Ctrl+0)"
          >
            Fit
          </button>
          <button
            id="pdfEdZoomOutBtn"
            type="button"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 font-bold text-sm text-slate-700 dark:text-slate-200"
            title="Zoom Out (Ctrl+-)"
            aria-label="Zoom Out"
          >
            −
          </button>
          <button
            id="pdfEdZoomLabel"
            type="button"
            className="font-mono font-semibold w-12 h-8 text-center rounded-lg hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-800 dark:text-slate-100"
            title="Click to Fit Width"
          >
            100%
          </button>
          <button
            id="pdfEdZoomInBtn"
            type="button"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 font-bold text-sm text-slate-700 dark:text-slate-200"
            title="Zoom In (Ctrl++)"
            aria-label="Zoom In"
          >
            +
          </button>
        </div>
      </footer>
    </div>
  );
}
