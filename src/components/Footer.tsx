import { TOOLS } from '@/lib/tools-config';

export function Footer() {
  return (
    <footer className="mt-12 border-t border-slate-200 dark:border-gray-800 bg-white/60 dark:bg-gray-900/60 py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800 dark:text-slate-200">PDFMaxx</span>
          <span>— Complete {TOOLS.length}-Tool File Conversion, Editing, AI &amp; Viewer Suite</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span>White &amp; Dark Mode Ready</span>
          <span>•</span>
          <span>{TOOLS.length} Color-Distinguished Features</span>
          <span>•</span>
          <span>100% Local Browser Processing</span>
        </div>
      </div>
    </footer>
  );
}
