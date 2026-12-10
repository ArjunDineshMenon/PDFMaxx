'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { PrivacyBadge } from '@/components/PrivacyBadge';
import { TOOLS } from '@/lib/tools-config';
import { useAppStore } from '@/store/useAppStore';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const emptySubscribe = () => () => {};

function getIsIosInstallable(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return isIos && !isStandalone;
}

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const setSelectedCategory = useAppStore((s) => s.setSelectedCategory);
  const vaultEntries = useAppStore((s) => s.vaultEntries);
  const setVaultOpen = useAppStore((s) => s.setVaultOpen);

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosModal, setShowIosModal] = useState(false);
  const [promptInstallable, setPromptInstallable] = useState(false);
  const iosInstallable = useSyncExternalStore(emptySubscribe, getIsIosInstallable, () => false);
  const canInstall = promptInstallable || iosInstallable;

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setPromptInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === 'accepted') {
        setPromptInstallable(false);
      }
      setDeferredPrompt(null);
    } else {
      setShowIosModal(true);
    }
  };

  const handleCategoryJump = (cat: string) => {
    setSelectedCategory(cat);
    if (pathname !== '/') {
      router.push('/');
    }
  };

  return (
    <>
      <header className="app-header sticky top-0 z-40 backdrop-blur-md bg-white/90 dark:bg-gray-900/90 border-b border-slate-200 dark:border-gray-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 text-left group focus:outline-none">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 via-red-500 to-orange-500 flex items-center justify-center text-white shadow-md shadow-rose-500/20 group-hover:scale-105 transition-transform">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
                  PDF<span className="text-rose-600 dark:text-rose-500">Maxx</span>
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                  {TOOLS.length} Tools
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                100% Client-Side Conversion, Editing &amp; AI Suite
              </p>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleCategoryJump('all')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors"
            >
              All {TOOLS.length} Tools
            </button>
            <button
              type="button"
              onClick={() => handleCategoryJump('Organize')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors"
            >
              Organize
            </button>
            <button
              type="button"
              onClick={() => handleCategoryJump('Convert from PDF')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors"
            >
              Convert PDF
            </button>
            <button
              type="button"
              onClick={() => handleCategoryJump('Edit & Annotate')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors"
            >
              Edit &amp; Sign
            </button>
            <button
              type="button"
              onClick={() => handleCategoryJump('AI & Smart')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/50 transition-colors flex items-center gap-1"
            >
              <span>AI &amp; New</span>
              <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <PrivacyBadge />

            <Link
              href="/recipes"
              aria-label="Open Workflow Recipes"
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                pathname.startsWith('/recipes')
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-800'
              }`}
            >
              <span>⚡</span>
              <span className="hidden sm:inline">Recipes</span>
            </Link>

            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              aria-label="Open Local File Vault"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-gray-700 transition-colors"
            >
              <span>🗄️</span>
              <span className="hidden sm:inline">Vault</span>
              {vaultEntries.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white leading-none">
                  {vaultEntries.length}
                </span>
              )}
            </button>

            {canInstall && (
              <button
                type="button"
                onClick={handleInstallClick}
                aria-label="Install PDFMaxx App"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white shadow-sm transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle White and Dark Mode"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm hover:opacity-90 transition-all"
            >
              {theme === 'dark' ? (
                <svg className="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ) : (
                <svg className="w-4 h-4 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              )}
              <span className="hidden md:inline">{theme === 'dark' ? 'White Mode' : 'Dark Mode'}</span>
            </button>
          </div>
        </div>
      </header>

      {showIosModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-gray-700 text-slate-800 dark:text-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center font-bold text-sm">P</div>
                <h3 className="font-bold text-base">Install PDFMaxx</h3>
              </div>
              <button type="button" onClick={() => setShowIosModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Install PDFMaxx on your iPhone or iPad for 100% offline access and full-screen experience:
            </p>
            <ol className="text-xs space-y-2.5 text-slate-600 dark:text-slate-300 list-decimal pl-4">
              <li>
                Tap the <strong className="text-slate-900 dark:text-white">Share button</strong> (⎋) at the bottom of Safari.
              </li>
              <li>
                Scroll down the share sheet and tap <strong className="text-slate-900 dark:text-white">&quot;Add to Home Screen&quot;</strong> (⊕).
              </li>
              <li>
                Tap <strong className="text-slate-900 dark:text-white">&quot;Add&quot;</strong> at top-right. PDFMaxx will appear on your Home Screen!
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosModal(false)}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </>
  );
}
