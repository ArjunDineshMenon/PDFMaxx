'use client';

import { useEffect, useRef, useState } from 'react';
import { formatBytes } from '@/lib/pdf-engine';
import { useAppStore } from '@/store/useAppStore';

/**
 * Header pill and live telemetry popover proving zero bytes are uploaded to external servers.
 */
export function PrivacyBadge() {
  const networkStats = useAppStore((s) => s.networkStats);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const hasExternal = networkStats.bytesUploaded > 0 || networkStats.externalRequests > 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Live local-processing telemetry"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
          hasExternal
            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40'
        }`}
      >
        <span className="relative flex h-2 w-2">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              hasExternal ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              hasExternal ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
          />
        </span>
        <span className="hidden xl:inline">100% Offline •</span>
        <span>{formatBytes(networkStats.bytesUploaded)} Uploaded</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Zero-Upload Telemetry"
          className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 shadow-2xl p-4 z-50 text-xs"
        >
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-gray-800">
            <div>
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Zero-Upload Privacy Proof
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Live browser fetch telemetry from this session.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1"
              aria-label="Close telemetry"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 my-3">
            <div className="rounded-xl bg-slate-50 dark:bg-gray-800/70 p-2.5 border border-slate-100 dark:border-gray-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">Bytes Uploaded</div>
              <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatBytes(networkStats.bytesUploaded)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-gray-800/70 p-2.5 border border-slate-100 dark:border-gray-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">External Requests</div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {networkStats.externalRequests}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-gray-800/70 p-2.5 border border-slate-100 dark:border-gray-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">Local Assets / Workers</div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {networkStats.localRequests}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-gray-800/70 p-2.5 border border-slate-100 dark:border-gray-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">Processed Locally</div>
              <div className="text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                {networkStats.filesProcessedLocally} {networkStats.filesProcessedLocally === 1 ? 'run' : 'runs'}
              </div>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 rounded-xl p-2.5">
            All PDF, Office, OCR, and image engines run inside Web Workers &amp; WebAssembly in your device. Your documents never touch a remote server.
            {networkStats.updateCheckRequests > 0 && (
              <span className="block mt-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                • {networkStats.updateCheckRequests} read-only release update check{networkStats.updateCheckRequests === 1 ? '' : 's'} (0 B document data sent)
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
