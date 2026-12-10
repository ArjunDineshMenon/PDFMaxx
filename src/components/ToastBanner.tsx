'use client';

import { useAppStore } from '@/store/useAppStore';

export function ToastBanner() {
  const toast = useAppStore((s) => s.toast);

  if (!toast.visible) return null;

  return (
    <div id="toastBanner" className="fixed bottom-5 right-5 z-50 transform transition-all duration-200">
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xl border border-slate-700 dark:border-slate-200 text-xs sm:text-sm font-semibold">
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: toast.color }} />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
