'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { STUDIO_HOME_PATH } from '@/lib/app-routes';
import { downloadOrSaveOutputFile, navigateApp } from '@/lib/native-bridge';
import { formatBytes, inspectUploadedFile } from '@/lib/pdf-engine';
import { deleteVaultEntry, getVaultEntry } from '@/lib/vault';
import { useAppStore } from '@/store/useAppStore';

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/**
 * Slide-over local IndexedDB vault drawer storing the last 10 processed outputs.
 */
export function VaultDrawer() {
  const router = useRouter();
  const vaultOpen = useAppStore((s) => s.vaultOpen);
  const setVaultOpen = useAppStore((s) => s.setVaultOpen);
  const vaultEntries = useAppStore((s) => s.vaultEntries);
  const setVaultEntries = useAppStore((s) => s.setVaultEntries);
  const setFiles = useAppStore((s) => s.setFiles);
  const setLastOutput = useAppStore((s) => s.setLastOutput);
  const openViewer = useAppStore((s) => s.openViewer);
  const wipeAllLocalData = useAppStore((s) => s.wipeAllLocalData);
  const showToast = useAppStore((s) => s.showToast);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const closeDrawer = () => {
    setConfirmWipe(false);
    setVaultOpen(false);
  };

  useEffect(() => {
    if (!vaultOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmWipe(false);
        setVaultOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [vaultOpen, setVaultOpen]);

  if (!vaultOpen) return null;

  const totalSize = vaultEntries.reduce((acc, item) => acc + item.size, 0);

  const loadVaultFile = async (id: string) => {
    const entry = await getVaultEntry(id);
    if (!entry) {
      showToast('Vault item was no longer found in IndexedDB.', '#E11D48');
      return null;
    }
    const safeBytes = new Uint8Array(entry.bytes);
    const file = new File([safeBytes], entry.filename, {
      type: entry.mime || 'application/octet-stream',
    });
    const inspected = await inspectUploadedFile(file, { onToast: showToast });
    return { entry, safeBytes, inspected };
  };

  const handleDownload = async (id: string) => {
    setBusyId(id);
    try {
      const entry = await getVaultEntry(id);
      if (!entry) {
        showToast('Vault item no longer available.', '#E11D48');
        return;
      }
      const outcome = await downloadOrSaveOutputFile({
        filename: entry.filename,
        bytes: new Uint8Array(entry.bytes),
        mimeType: entry.mime || 'application/octet-stream',
        title: entry.toolTitle,
      });
      if (outcome !== 'cancelled') {
        showToast(
          outcome === 'capacitor' ? `Ready to save or share ${entry.filename}` : `Downloaded ${entry.filename}`,
          '#10B981',
        );
      }
    } catch (err) {
      showToast(`Download failed: ${(err as Error).message}`, '#E11D48');
    } finally {
      setBusyId(null);
    }
  };

  const handleUseInTool = async (id: string) => {
    setBusyId(id);
    try {
      const loaded = await loadVaultFile(id);
      if (!loaded) return;
      setFiles([loaded.inspected]);
      setLastOutput(null);
      setVaultOpen(false);
      showToast(`Loaded ${loaded.entry.filename} into queue — pick a tool!`, '#6366F1');
      navigateApp(STUDIO_HOME_PATH, router);
    } finally {
      setBusyId(null);
    }
  };

  const handleView = async (id: string) => {
    setBusyId(id);
    try {
      const loaded = await loadVaultFile(id);
      if (!loaded) return;
      setVaultOpen(false);
      openViewer(loaded.inspected, { mode: 'render' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const updated = await deleteVaultEntry(id);
      setVaultEntries(updated);
      showToast('Removed item from local Vault', '#64748B');
    } finally {
      setBusyId(null);
    }
  };

  const handleWipeAll = async () => {
    await wipeAllLocalData();
    closeDrawer();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={closeDrawer}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Local File Vault"
        className="relative w-full max-w-md h-full bg-white dark:bg-gray-900 border-l border-slate-200 dark:border-gray-800 shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-gray-800 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Local File Vault</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800">
                {vaultEntries.length} / 10
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stored privately in browser IndexedDB • {formatBytes(totalSize)}
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close Vault"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {vaultEntries.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-gray-800 flex items-center justify-center text-xl mb-3">
                🗄️
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Your local Vault is empty</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Processed files are automatically saved here (up to the 10 most recent) so you can re-download or chain them into another tool anytime.
              </p>
            </div>
          ) : (
            vaultEntries.map((item) => {
              const isBusy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-800/50 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate" title={item.filename}>
                        {item.filename}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="px-1.5 py-0.5 rounded bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 font-semibold text-slate-600 dark:text-slate-300">
                          {item.toolTitle}
                        </span>
                        <span>•</span>
                        <span className="font-mono">{formatBytes(item.size)}</span>
                        <span>•</span>
                        <span>{formatRelativeTime(item.createdAt)}</span>
                      </div>
                      {item.summary && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {item.summary}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item.id)}
                      title="Delete from Vault"
                      aria-label={`Delete ${item.filename}`}
                      className="text-slate-400 hover:text-rose-500 px-1.5 py-0.5 text-xs transition-colors"
                    >
                      🗑
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownload(item.id)}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition-colors"
                    >
                      Download
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleUseInTool(item.id)}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 transition-colors"
                    >
                      Use in Tool
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleView(item.id)}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-gray-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-gray-700 hover:bg-slate-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
                    >
                      View
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-950/60">
          {confirmWipe ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                Erase Vault &amp; current workspace files?
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmWipe(false)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-gray-700 text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleWipeAll}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
                >
                  Confirm Wipe
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-900/60 transition-colors"
            >
              Wipe All Local Data
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
