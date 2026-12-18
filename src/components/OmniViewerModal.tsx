'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { navigateApp } from '@/lib/native-bridge';
import { PDFMaxxViewer } from '@/lib/viewer-engine';
import { useAppStore } from '@/store/useAppStore';

export function OmniViewerModal() {
  const router = useRouter();
  const viewerModal = useAppStore((s) => s.viewerModal);
  const openEditor = useAppStore((s) => s.openEditor);

  useEffect(() => {
    PDFMaxxViewer.setCallbacks({
      onNavigateTool: (toolId: string) => {
        navigateApp(`/tools/${toolId}`, router);
      },
      onOpenEditor: (file: Parameters<typeof openEditor>[0], page: number) => {
        openEditor(file, page);
      },
    });
    PDFMaxxViewer.init();
  }, [router, openEditor]);

  useEffect(() => {
    if (viewerModal.isOpen && viewerModal.file) {
      PDFMaxxViewer.open(viewerModal.file, {
        page: viewerModal.page || 1,
        mode: viewerModal.mode || 'render',
      });
    }
  }, [viewerModal]);

  return (
    <div id="universalViewerModal" className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-md hidden flex-col transition-all">
      <header className="px-3 sm:px-4 py-2 bg-white/95 dark:bg-gray-900/95 border-b border-slate-200 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2 shrink-0 select-none">
        <div className="order-1 flex items-center gap-2 sm:gap-3 min-w-0 flex-1 md:flex-initial">
          <button
            id="omniSidebarToggle"
            type="button"
            className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors shrink-0"
            title="Toggle Sidebar"
            aria-label="Toggle pages sidebar"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h7" />
            </svg>
          </button>
          <div className="truncate min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span id="omniFileName" className="font-bold text-xs sm:text-base text-slate-900 dark:text-white truncate">
                Document
              </span>
              <span
                id="omniFormatBadge"
                className="px-1.5 sm:px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-slate-300 uppercase shrink-0"
              >
                PDF
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
              <span id="omniFileSize">0 KB</span> • <span id="omniPageCounter">Page 1 of 1</span>
            </p>
          </div>
        </div>

        <div className="order-3 md:order-2 w-full md:w-auto flex items-center justify-between md:justify-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5 md:pb-0">
          <div id="omniModeSwitcher" className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-xs shrink-0">
            <button
              id="omniModeRender"
              type="button"
              className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-semibold bg-white dark:bg-gray-700 text-slate-900 dark:text-white shadow-sm transition-all whitespace-nowrap"
            >
              View
            </button>
            <button
              id="omniModeText"
              type="button"
              className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all whitespace-nowrap"
            >
              Text
            </button>
            <button
              id="omniModeHex"
              type="button"
              className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all whitespace-nowrap"
            >
              Hex
            </button>
            <button
              id="omniModeMeta"
              type="button"
              className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all whitespace-nowrap"
            >
              Info
            </button>
          </div>

          <div className="flex md:hidden items-center bg-slate-100 dark:bg-gray-800 rounded-lg p-0.5 border border-slate-200 dark:border-gray-700 text-xs shrink-0">
            <span className="text-[10px] font-mono px-1 text-slate-500">Search:</span>
            <input
              id="omniSearchInputMobileProxy"
              type="text"
              placeholder="Find..."
              onChange={(e) => {
                const target = document.getElementById('omniSearchInput') as HTMLInputElement | null;
                if (target) {
                  target.value = e.target.value;
                  target.dispatchEvent(new Event('input', { bubbles: true }));
                }
              }}
              className="w-20 px-1.5 py-0.5 rounded bg-white dark:bg-gray-900 text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>
        </div>

        <div className="order-2 md:order-3 flex items-center gap-1 sm:gap-2 shrink-0">
          <div className="relative hidden md:block">
            <input
              id="omniSearchInput"
              type="text"
              placeholder="Search..."
              className="w-28 lg:w-40 pl-7 pr-3 py-1 rounded-xl text-xs bg-slate-100 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
            <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-gray-800 rounded-xl p-0.5 border border-slate-200 dark:border-gray-700 text-xs">
            <button
              id="omniZoomOut"
              type="button"
              className="px-1.5 sm:px-2 py-1 hover:bg-white dark:hover:bg-gray-700 rounded-lg text-slate-600 dark:text-slate-300 font-bold"
              title="Zoom Out"
            >
              −
            </button>
            <span id="omniZoomLevel" className="px-1 sm:px-1.5 text-[10px] sm:text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
              100%
            </span>
            <button
              id="omniZoomIn"
              type="button"
              className="px-1.5 sm:px-2 py-1 hover:bg-white dark:hover:bg-gray-700 rounded-lg text-slate-600 dark:text-slate-300 font-bold"
              title="Zoom In"
            >
              +
            </button>
            <button
              id="omniZoomFit"
              type="button"
              className="px-1.5 sm:px-2 py-1 hover:bg-white dark:hover:bg-gray-700 rounded-lg text-slate-600 dark:text-slate-300 text-[10px] font-bold"
              title="Fit to Width"
            >
              Fit
            </button>
          </div>

          <button id="omniRotateBtn" type="button" className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-800 hidden xs:inline-flex sm:inline-flex" title="Rotate 90°">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button id="omniInvertBtn" type="button" className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-800 hidden sm:inline-flex" title="Toggle Invert / Dark Filter">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          </button>

          <button id="omniDownloadBtn" type="button" className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-800" title="Download File" aria-label="Download file">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
          <button id="omniPrintBtn" type="button" className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-800 hidden sm:block" title="Print Document">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
          </button>

          <button
            id="closeViewerBtn"
            type="button"
            className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-gray-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-600 hover:text-rose-600 dark:text-slate-300 transition-colors ml-0.5 sm:ml-1"
            title="Close Viewer (Esc)"
            aria-label="Close Viewer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden relative">
        <aside id="omniSidebar" className="hidden absolute inset-y-0 left-0 z-20 md:static w-60 sm:w-72 border-r border-slate-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 overflow-y-auto shrink-0 transition-all shadow-xl md:shadow-none custom-scrollbar" />
        <main id="omniViewportStage" className="flex-1 overflow-auto bg-slate-200/50 dark:bg-gray-950 p-2 sm:p-6 custom-scrollbar relative" />
      </div>

      <footer className="min-h-12 px-3 sm:px-4 py-1.5 bg-white/95 dark:bg-gray-900/95 border-t border-slate-200 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 select-none">
        <div id="omniNavControls" className="flex items-center gap-1.5 sm:gap-2">
          <button id="omniPrevBtn" type="button" className="px-2.5 sm:px-3 py-1 rounded-xl bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold text-slate-700 dark:text-slate-300">
            ◀ <span className="hidden sm:inline">Prev</span>
          </button>
          <button id="omniNextBtn" type="button" className="px-2.5 sm:px-3 py-1 rounded-xl bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold text-slate-700 dark:text-slate-300">
            <span className="hidden sm:inline">Next </span>▶
          </button>
        </div>

        <div className="hidden md:flex items-center gap-2 text-slate-400 font-mono text-[11px]">
          <span>100% Client-Side Engine</span>
          <span>•</span>
          <span>Zero Server Uploads</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            id="omniEditPdfBtn"
            type="button"
            className="hidden px-2.5 sm:px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] sm:text-xs shadow flex items-center gap-1 transition-colors"
          >
            <span>✏️ <span className="hidden sm:inline">Edit in Studio</span><span className="sm:hidden">Edit</span></span>
          </button>
          <button
            id="omniConvertShortcutBtn"
            type="button"
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] sm:text-xs shadow flex items-center gap-1 transition-colors"
          >
            <span><span className="hidden sm:inline">Convert in PDFMaxx</span><span className="sm:hidden">Convert</span></span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        </div>
      </footer>
    </div>
  );
}
