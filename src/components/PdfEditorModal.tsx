'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { navigateApp } from '@/lib/native-bridge';
import { PDFMaxxEditor } from '@/lib/pdf-editor';
import { executeToolWorkflow } from '@/lib/processor';
import { getToolById } from '@/lib/tools-config';
import { saveToVault } from '@/lib/vault';
import { useAppStore } from '@/store/useAppStore';

export function PdfEditorModal() {
  const router = useRouter();
  const pathname = usePathname();
  const editorModal = useAppStore((s) => s.editorModal);

  useEffect(() => {
    PDFMaxxEditor.setCallbacks({
      onApplyAndExport: async () => {
        const store = useAppStore.getState();
        const editTool = getToolById('edit-pdf');
        if (!editTool || store.files.length === 0) return;

        try {
          store.showToast('Applying visual edits to PDF...', '#7C3AED');
          const result = await executeToolWorkflow(editTool, store.files, {
            options: {},
            signatureDataUrl: store.signatureDataUrl,
            visualEdits: store.visualEdits,
            formFields: store.formFields,
          });
          store.setLastOutput(result);
          store.incrementFilesProcessedLocally(store.files.length);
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
  }, [pathname, router]);

  useEffect(() => {
    if (editorModal.isOpen && editorModal.file) {
      PDFMaxxEditor.open(editorModal.file, editorModal.page || 1);
    }
  }, [editorModal]);

  return (
    <div id="pdfEditorModal" className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm hidden flex-col select-none">
      <header className="bg-white dark:bg-gray-900 border-b border-slate-200 dark:border-gray-800 px-2.5 sm:px-5 py-2 flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
              PDF Studio
            </span>
            <span id="pdfEdFileName" className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate max-w-[110px] sm:max-w-xs">
              document.pdf
            </span>
            <div className="flex items-center gap-1 ml-0.5 sm:ml-1 shrink-0">
              <button id="pdfEdUndoBtn" type="button" className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold" title="Undo (Ctrl+Z)">
                ↶
              </button>
              <button id="pdfEdRedoBtn" type="button" className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold" title="Redo (Ctrl+Y)">
                ↷
              </button>
              <button id="pdfEdDeleteSelectedBtn" type="button" className="hidden px-2 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 text-xs font-bold hover:bg-rose-200" title="Delete Selected (Del)">
                🗑<span className="hidden sm:inline"> Delete</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button id="pdfEdSaveStayBtn" type="button" className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-bold">
              <span className="sm:hidden">Save</span>
              <span className="hidden sm:inline">Save &amp; Close</span>
            </button>
            <button id="pdfEdApplyExportBtn" type="button" className="px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-md flex items-center gap-1.5">
              <span className="sm:hidden">Export</span>
              <span className="hidden sm:inline">Apply &amp; Export PDF</span>
            </button>
            <button id="pdfEdCloseBtn" type="button" className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40" title="Close" aria-label="Close Studio">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs overflow-x-auto custom-scrollbar pb-0.5">
          <select id="pdfEdFontFamily" className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-xs font-medium shrink-0" title="Font Family">
            <option value="Helvetica">Helvetica / Sans</option>
            <option value="Times">Times / Serif</option>
            <option value="Courier">Courier / Mono</option>
          </select>
          <input
            id="pdfEdFontSize"
            type="number"
            min="6"
            max="72"
            defaultValue={16}
            className="w-12 sm:w-14 px-2 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-xs font-mono shrink-0"
            title="Font Size (pt)"
          />
          <button id="pdfEdBoldBtn" type="button" className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-extrabold shrink-0" title="Bold">
            B
          </button>
          <button id="pdfEdItalicBtn" type="button" className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 italic font-serif font-bold shrink-0" title="Italic">
            I
          </button>
          <label className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 cursor-pointer shrink-0" title="Text / Stroke Color">
            <span className="text-[10px] font-semibold text-slate-500">Ink</span>
            <input id="pdfEdColor" type="color" defaultValue="#1E293B" className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0" />
          </label>
          <label className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 cursor-pointer shrink-0" title="Highlight / Fill Color">
            <span className="text-[10px] font-semibold text-slate-500">Fill</span>
            <input id="pdfEdFillColor" type="color" defaultValue="#FEF08A" className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0" />
          </label>
          <select id="pdfEdStrokeWidth" defaultValue="3" className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-xs font-mono shrink-0" title="Stroke Thickness">
            <option value="1">1px</option>
            <option value="2">2px</option>
            <option value="3">3px</option>
            <option value="5">5px</option>
            <option value="8">8px</option>
          </select>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-16 sm:w-44 bg-white dark:bg-gray-900 border-r border-slate-200 dark:border-gray-800 p-2 flex flex-col gap-1 overflow-y-auto custom-scrollbar shrink-0 text-xs">
          <button data-ed-tool="select" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Select, Move & Resize">
            <span className="text-base shrink-0">↖️</span><span className="hidden sm:inline">Select / Move</span>
          </button>
          <button data-ed-tool="edit-text" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Click Existing PDF Text to Edit">
            <span className="text-base shrink-0">✏️</span><span className="hidden sm:inline">Edit Text</span>
          </button>
          <button data-ed-tool="text" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Add New Text Box">
            <span className="text-base font-serif font-bold shrink-0">T</span><span className="hidden sm:inline">Add Text</span>
          </button>
          <button data-ed-tool="image" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Insert Image (PNG/JPG)">
            <span className="text-base shrink-0">🖼️</span><span className="hidden sm:inline">Add Image</span>
          </button>
          <input id="pdfEdImageInput" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" />

          <div className="my-1 border-t border-slate-200 dark:border-gray-800" />

          <button data-ed-tool="draw" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Freehand Draw">
            <span className="text-base shrink-0">🖊️</span><span className="hidden sm:inline">Freehand Draw</span>
          </button>
          <button data-ed-tool="highlight" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Highlight Text">
            <span className="text-base shrink-0">🖍️</span><span className="hidden sm:inline">Highlight</span>
          </button>
          <button data-ed-tool="underline" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Underline Text">
            <span className="text-base underline font-bold shrink-0">U</span><span className="hidden sm:inline">Underline</span>
          </button>
          <button data-ed-tool="strike" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Strikethrough Text">
            <span className="text-base line-through font-bold shrink-0">S</span><span className="hidden sm:inline">Strikethrough</span>
          </button>

          <div className="my-1 border-t border-slate-200 dark:border-gray-800" />

          <button data-ed-tool="rect" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Rectangle">
            <span className="text-base shrink-0">▭</span><span className="hidden sm:inline">Rectangle</span>
          </button>
          <button data-ed-tool="circle" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Circle / Ellipse">
            <span className="text-base shrink-0">◯</span><span className="hidden sm:inline">Circle</span>
          </button>
          <button data-ed-tool="line" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Straight Line">
            <span className="text-base shrink-0">╱</span><span className="hidden sm:inline">Line</span>
          </button>
          <button data-ed-tool="arrow" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Arrow">
            <span className="text-base shrink-0">➔</span><span className="hidden sm:inline">Arrow</span>
          </button>

          <div className="my-1 border-t border-slate-200 dark:border-gray-800" />

          <button data-ed-tool="check" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Insert Checkmark">
            <span className="text-base text-emerald-600 font-bold shrink-0">✓</span><span className="hidden sm:inline">Checkmark</span>
          </button>
          <button data-ed-tool="cross" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Insert Cross">
            <span className="text-base text-rose-600 font-bold shrink-0">✕</span><span className="hidden sm:inline">Cross Mark</span>
          </button>
          <button id="pdfEdStampBtn" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800" title="Insert Custom Stamp">
            <span className="text-base shrink-0">🏷️</span><span className="hidden sm:inline">Stamp</span>
          </button>
          <button data-ed-tool="whiteout" type="button" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl font-semibold transition-all text-left" title="Whiteout / Cover Area">
            <span className="text-base shrink-0">⬜</span><span className="hidden sm:inline">Whiteout</span>
          </button>
        </aside>

        <main className="flex-1 overflow-auto bg-[#525659] dark:bg-[#1e1e1e] p-4 sm:p-8 flex flex-col items-center custom-scrollbar">
          <div id="pdfEdPageWrapper" className="relative bg-white shadow-2xl shrink-0" style={{ touchAction: 'none' }}>
            <canvas id="pdfEdBgCanvas" className="block pointer-events-none" />
            <div id="pdfEdOverlayLayer" className="absolute inset-0 overflow-hidden" />
          </div>
        </main>
      </div>

      <footer className="h-11 px-4 bg-white dark:bg-gray-900 border-t border-slate-200 dark:border-gray-800 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-2">
          <button id="pdfEdPrevPageBtn" type="button" className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold">
            ◀
          </button>
          <span id="pdfEdPageCounter" className="font-mono font-semibold text-slate-700 dark:text-slate-200">
            Page 1 / 1
          </span>
          <button id="pdfEdNextPageBtn" type="button" className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold">
            ▶
          </button>
        </div>
        <span id="pdfEdToolHint" className="hidden md:inline text-slate-500 dark:text-slate-400 truncate max-w-xl" />
        <div className="flex items-center gap-1.5">
          <button id="pdfEdZoomOutBtn" type="button" className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold">
            −
          </button>
          <span id="pdfEdZoomLabel" className="font-mono font-semibold w-12 text-center">
            100%
          </span>
          <button id="pdfEdZoomInBtn" type="button" className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold">
            +
          </button>
        </div>
      </footer>
    </div>
  );
}
