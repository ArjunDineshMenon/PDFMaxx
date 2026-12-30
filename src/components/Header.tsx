'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { PrivacyBadge } from '@/components/PrivacyBadge';
import { IS_WEBSITE_ONLY, STUDIO_HOME_PATH } from '@/lib/app-routes';
import { navigateApp, normalizeStaticPath } from '@/lib/native-bridge';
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

const isWebsiteOnly = IS_WEBSITE_ONLY;
const homeHref = STUDIO_HOME_PATH;
const normalizedHomePath = normalizeStaticPath(homeHref);

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setSelectedCategory = useAppStore((s) => s.setSelectedCategory);
  const vaultEntries = useAppStore((s) => s.vaultEntries);
  const setVaultOpen = useAppStore((s) => s.setVaultOpen);
  const availableUpdate = useAppStore((s) => s.availableUpdate);
  const setUpdateModalOpen = useAppStore((s) => s.setUpdateModalOpen);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag || '')
      ) {
        e.preventDefault();
        const target = window.innerWidth >= 768 ? searchInputRef.current : mobileSearchInputRef.current;
        target?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setSelectedCategory('all');
    if (val.trim() && normalizeStaticPath(pathname || '/') !== normalizedHomePath) {
      navigateApp(homeHref, router);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (normalizeStaticPath(pathname || '/') !== normalizedHomePath) {
      navigateApp(homeHref, router);
    }
  };

  const hasQuery = searchQuery.trim().length > 0;

  return (
    <>
      <header className="app-header sticky top-0 z-40 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 md:py-0 md:h-16 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4">
          <div className="flex items-center justify-between gap-2 md:gap-4 w-full md:w-auto min-w-0">
            {/* Logo */}
            <Link
              href={homeHref}
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red focus-visible:ring-offset-2 shrink-0"
            >
              <span className="w-8 h-8 md:w-9 md:h-9 rounded-lg bg-gradient-to-br from-rose-500 via-red-500 to-orange-500 text-pure-white flex items-center justify-center shrink-0 shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
              <span className="font-display text-lg md:text-xl font-extrabold tracking-tight text-light-on-surface dark:text-dark-on-surface">
                PDF<span className="text-brand-red dark:text-dark-primary-accent">Maxx</span>
              </span>
            </Link>

            {/* Mobile Right Actions */}
            <nav aria-label="Mobile primary actions" className="flex md:hidden items-center gap-1.5 shrink-0 min-w-0">
              {!isWebsiteOnly && (
                <>
                  <Link
                    href="/recipes"
                    aria-label="Workflow Recipes"
                    title="Workflow Recipes"
                    className="pressable inline-flex items-center justify-center gap-1 px-2 min-[420px]:px-2.5 h-8 rounded bg-light-surface text-light-on-surface border border-light-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant font-label text-xs font-semibold"
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">bolt</span>
                    <span className="hidden min-[420px]:inline">Recipes</span>
                  </Link>

                  <Link
                    href="/support"
                    aria-label="Support and subscriptions"
                    title="Support & Subscriptions"
                    className="pressable inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface text-brand-red border border-light-outline-variant dark:bg-dark-surface-container-low dark:text-dark-primary-accent dark:border-dark-outline-variant"
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">volunteer_activism</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setVaultOpen(true)}
                    aria-label="Open local file vault"
                    title="Local File Vault"
                    className="pressable inline-flex items-center justify-center gap-1 px-2 min-[420px]:px-2.5 h-8 rounded bg-light-surface text-light-on-surface border border-light-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant font-label text-xs font-semibold"
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">folder_open</span>
                    <span className="hidden min-[420px]:inline">Vault</span>
                    {vaultEntries.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-brand-red text-pure-white">
                        {vaultEntries.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setUpdateModalOpen(true)}
                    aria-label="App updates"
                    title={availableUpdate ? `Update v${availableUpdate.latestVersion} available` : 'App updates'}
                    className={`pressable relative inline-flex items-center justify-center w-8 h-8 rounded border ${
                      availableUpdate
                        ? 'bg-brand-red text-pure-white border-brand-red'
                        : 'bg-light-surface text-light-on-surface border-light-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">system_update</span>
                    {availableUpdate && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white" />
                    )}
                  </button>

                  {canInstall && (
                    <button
                      type="button"
                      onClick={handleInstallClick}
                      aria-label="Install PDFMaxx app"
                      className="pressable inline-flex items-center justify-center w-8 h-8 rounded bg-brand-red text-pure-white"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle light and dark mode"
                aria-pressed={theme === 'dark'}
                className="pressable inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface text-light-on-surface border border-light-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">contrast</span>
              </button>
            </nav>
          </div>

          {/* Desktop Centered Searchbar */}
          {!isWebsiteOnly && (
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="hidden md:flex search-expand relative items-center flex-1 max-w-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-brand-red dark:focus-within:border-dark-primary-accent rounded-xl"
            >
              <span
                className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant pl-3.5 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                ref={searchInputRef}
                id="toolSearchInput"
                type="search"
                aria-label="Search all 33 PDF tools"
                placeholder="Search all 33 tools..."
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full py-2 px-3 bg-transparent border-0 text-sm text-light-on-surface dark:text-dark-on-surface placeholder-light-on-surface-variant dark:placeholder-dark-on-surface-variant focus:ring-0 focus:outline-none"
              />
              {hasQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="pressable mr-2 px-2 py-0.5 rounded text-[11px] font-semibold bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  Esc
                </button>
              ) : (
                <kbd className="mr-3 px-2 py-0.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  /
                </kbd>
              )}
            </form>
          )}

          {/* Mobile Search Row */}
          {!isWebsiteOnly && (
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="flex md:hidden search-expand relative items-center w-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-brand-red rounded-xl"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant pl-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                ref={mobileSearchInputRef}
                type="search"
                aria-label="Search all 33 PDF tools"
                placeholder="Search all tools..."
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full py-2 px-2.5 bg-transparent border-0 text-sm text-light-on-surface dark:text-dark-on-surface placeholder-light-on-surface-variant dark:placeholder-dark-on-surface-variant focus:ring-0 focus:outline-none"
              />
              {hasQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mr-2 px-2 py-0.5 rounded text-[11px] font-semibold bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant"
                >
                  Clear
                </button>
              )}
            </form>
          )}

          {/* Desktop Right Actions */}
          <nav aria-label="Primary actions" className="hidden md:flex items-center gap-2 shrink-0">
            {!isWebsiteOnly && (
              <>
                <PrivacyBadge />

                <Link
                  href="/recipes"
                  className={`pressable inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border font-label text-xs sm:text-sm font-semibold transition-colors ${
                    pathname === '/recipes'
                      ? 'bg-brand-red text-pure-white border-brand-red'
                      : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant dark:hover:border-dark-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">bolt</span>
                  <span>Recipes</span>
                </Link>
              </>
            )}

            <Link
              href="/support"
              className={`pressable inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border font-label text-xs sm:text-sm font-semibold transition-colors ${
                pathname === '/support'
                  ? 'bg-brand-red text-pure-white border-brand-red'
                  : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-brand-red dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant dark:hover:border-dark-primary-accent'
              }`}
            >
              <span className="material-symbols-outlined text-[18px] text-brand-red dark:text-dark-primary-accent" aria-hidden="true">
                {pathname === '/support' ? 'favorite' : 'volunteer_activism'}
              </span>
              <span>Support</span>
            </Link>

            {!isWebsiteOnly && (
              <>
                <button
                  type="button"
                  onClick={() => setVaultOpen(true)}
                  aria-label="Open local file vault"
                  className="pressable inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-light-surface text-light-on-surface border border-light-outline-variant hover:border-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant dark:hover:border-dark-on-surface font-label text-xs sm:text-sm font-semibold transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">folder_open</span>
                  <span>Vault</span>
                  {vaultEntries.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-brand-red text-pure-white">
                      {vaultEntries.length}
                    </span>
                  )}
                </button>

                {canInstall && (
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    aria-label="Install PDFMaxx app"
                    className="pressable inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-brand-red text-pure-white font-label text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
                    <span>Install</span>
                  </button>
                )}
              </>
            )}

            {!isWebsiteOnly && (
              <button
                type="button"
                onClick={() => setUpdateModalOpen(true)}
                aria-label="App updates"
                title={availableUpdate ? `Update v${availableUpdate.latestVersion} available` : 'Check for updates'}
                className={`pressable relative inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border font-label text-xs sm:text-sm font-semibold transition-colors ${
                  availableUpdate
                    ? 'bg-brand-red text-pure-white border-brand-red'
                    : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant dark:hover:border-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">system_update</span>
                <span>{availableUpdate ? 'Update Available' : 'Updates'}</span>
              </button>
            )}

            <button
              id="themeToggleBtn"
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light and dark mode"
              aria-pressed={theme === 'dark'}
              className="pressable inline-flex items-center justify-center w-9 h-9 rounded-lg bg-light-surface text-light-on-surface border border-light-outline-variant hover:border-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:border-dark-outline-variant dark:hover:border-dark-on-surface transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">contrast</span>
            </button>
          </nav>
        </div>
      </header>

      {showIosModal && (
        <div
          id="iosInstallModal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-2xl max-w-sm w-full p-6 border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-light-on-surface dark:text-dark-on-surface">
                Install PDFMaxx on iOS
              </h3>
              <button
                type="button"
                onClick={() => setShowIosModal(false)}
                className="text-light-on-surface-variant hover:text-brand-red text-lg font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              Add PDFMaxx to your Home Screen for full-screen app mode &amp; offline use:
            </p>
            <ol className="text-xs text-light-on-surface dark:text-dark-on-surface space-y-2 list-decimal pl-4">
              <li>
                Tap the <strong>Share</strong> icon in Safari&apos;s toolbar
              </li>
              <li>
                Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>
              </li>
              <li>
                Tap <strong>Add</strong> in the top right
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosModal(false)}
              className="w-full py-2.5 rounded-xl bg-brand-red text-pure-white font-semibold text-xs hover:opacity-95"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
