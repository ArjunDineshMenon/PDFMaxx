'use client';

import { useState } from 'react';
import {
  CURRENT_APP_VERSION,
  getAutoUpdateEnabled,
  installAppUpdate,
  setAutoUpdateEnabled,
  setSkippedUpdateVersion,
} from '@/lib/updater';
import { useAppStore } from '@/store/useAppStore';

export function UpdateModal() {
  const availableUpdate = useAppStore((s) => s.availableUpdate);
  const updateModalOpen = useAppStore((s) => s.updateModalOpen);
  const setUpdateModalOpen = useAppStore((s) => s.setUpdateModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const [installing, setInstalling] = useState(false);
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [autoCheck, setAutoCheck] = useState(() => getAutoUpdateEnabled());

  if (!updateModalOpen || !availableUpdate) return null;

  const handleInstall = async () => {
    setInstalling(true);
    setProgressPct(null);
    setStatusMsg(`Starting update to v${availableUpdate.latestVersion}...`);
    try {
      const outcome = await installAppUpdate(availableUpdate, (pct, msg) => {
        setProgressPct(pct);
        setStatusMsg(msg);
      });
      if (outcome === 'android_installer') {
        showToast('Opening Android package installer...', '#10B981');
        setUpdateModalOpen(false);
      } else if (outcome === 'browser') {
        showToast('Opened update download in browser.', '#0284C7');
        setUpdateModalOpen(false);
      }
    } catch (err) {
      const msg = (err as Error)?.message || 'Update failed';
      setStatusMsg(`Update error: ${msg}`);
      showToast(`Update failed: ${msg}`, '#E11D48');
    } finally {
      setInstalling(false);
    }
  };

  const handleSkip = () => {
    setSkippedUpdateVersion(availableUpdate.latestVersion);
    setUpdateModalOpen(false);
    showToast(`Skipped update v${availableUpdate.latestVersion}`, '#64748B');
  };

  const toggleAutoCheck = (next: boolean) => {
    setAutoCheck(next);
    setAutoUpdateEnabled(next);
  };

  return (
    <div
      id="appUpdateModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="appUpdateHeading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-red text-pure-white font-label text-[10px] font-bold uppercase tracking-wider">
              New Release
            </span>
            <h2
              id="appUpdateHeading"
              className="font-display text-xl font-extrabold text-light-on-surface dark:text-dark-on-surface"
            >
              PDFMaxx v{availableUpdate.latestVersion} Available
            </h2>
            <p className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Installed: v{availableUpdate.currentVersion || CURRENT_APP_VERSION} → Latest: v
              {availableUpdate.latestVersion}
            </p>
          </div>
          {!installing && (
            <button
              type="button"
              onClick={() => setUpdateModalOpen(false)}
              aria-label="Dismiss update dialog"
              className="p-1 rounded-lg text-light-on-surface-variant hover:text-brand-red"
            >
              ✕
            </button>
          )}
        </div>

        <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container p-3.5 border border-light-outline-variant dark:border-dark-outline-variant text-xs text-light-on-surface dark:text-dark-on-surface max-h-36 overflow-y-auto custom-scrollbar whitespace-pre-wrap">
          {availableUpdate.notes}
        </div>

        {(installing || statusMsg) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="truncate">{statusMsg}</span>
              {progressPct !== null && <span className="shrink-0 font-bold">{progressPct}%</span>}
            </div>
            <div className="h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
              <div
                className={`h-full bg-brand-red transition-all duration-200 ${
                  progressPct === null && installing ? 'animate-pulse w-2/3' : ''
                }`}
                style={progressPct !== null ? { width: `${progressPct}%` } : undefined}
              />
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoCheck}
            disabled={installing}
            onChange={(e) => toggleAutoCheck(e.target.checked)}
            className="rounded text-brand-red focus:ring-brand-red"
          />
          <span>Automatically check for updates on startup</span>
        </label>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={installing}
            onClick={handleSkip}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface disabled:opacity-50"
          >
            Skip Version
          </button>
          <button
            type="button"
            disabled={installing}
            onClick={() => setUpdateModalOpen(false)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container disabled:opacity-50"
          >
            Later
          </button>
          <button
            type="button"
            disabled={installing}
            onClick={handleInstall}
            className="px-4 py-2 rounded-xl text-xs font-extrabold bg-brand-red text-pure-white hover:opacity-95 disabled:opacity-50 shadow-sm"
          >
            {installing ? 'Updating...' : 'Update Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
