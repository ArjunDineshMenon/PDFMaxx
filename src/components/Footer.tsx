'use client';

import { useState } from 'react';
import Link from 'next/link';
import { checkForAppUpdate, CURRENT_APP_VERSION } from '@/lib/updater';
import { useAppStore } from '@/store/useAppStore';

export function Footer() {
  const [checking, setChecking] = useState(false);
  const setAvailableUpdate = useAppStore((s) => s.setAvailableUpdate);
  const setUpdateModalOpen = useAppStore((s) => s.setUpdateModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const handleManualUpdateCheck = async () => {
    setUpdateModalOpen(true);
    if (checking) return;
    setChecking(true);
    try {
      const update = await checkForAppUpdate({ force: true });
      if (update) {
        setAvailableUpdate(update);
      } else {
        setAvailableUpdate(null);
        showToast(`You're up to date (v${CURRENT_APP_VERSION})`, '#10B981');
      }
    } catch {
      showToast('Could not reach GitHub Releases right now.', '#E11D48');
    } finally {
      setChecking(false);
    }
  };

  return (
    <footer className="mt-10 border-t border-light-outline-variant dark:border-dark-outline-variant py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span>
            <strong className="text-light-on-surface dark:text-dark-on-surface font-display">PDFMaxx</strong> · Local-First Document Studio{' '}
            <span className="font-mono opacity-80">v{CURRENT_APP_VERSION}</span>
          </span>
          <div className="flex items-center gap-4">
            <Link href="/support" className="hover:text-brand-red dark:hover:text-dark-primary-accent font-semibold">
              Donate &amp; Subscriptions
            </Link>
            <span className="font-mono">0 B uploaded · Runs on device</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 text-[11px] text-light-on-surface-variant/85 dark:text-dark-on-surface-variant/85">
          <button
            type="button"
            disabled={checking}
            onClick={handleManualUpdateCheck}
            className="hover:text-brand-red dark:hover:text-dark-primary-accent underline underline-offset-2 disabled:opacity-50"
          >
            {checking ? 'Checking for updates...' : 'Check for Updates'}
          </button>
          <span aria-hidden="true">·</span>
          <Link href="/privacy" className="hover:text-brand-red dark:hover:text-dark-primary-accent underline underline-offset-2">
            Privacy Policy
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-brand-red dark:hover:text-dark-primary-accent underline underline-offset-2">
            Terms of Service
          </Link>
        </div>
      </div>
    </footer>
  );
}
