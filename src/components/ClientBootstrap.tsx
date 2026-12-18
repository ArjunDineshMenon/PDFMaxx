'use client';

import { useEffect } from 'react';
import { IS_CAPACITOR_APP } from '@/lib/app-routes';
import { withBasePath } from '@/lib/libraries';
import { isNativeMobile, isTauriDesktop, normalizeStaticPath } from '@/lib/native-bridge';
import { installNetworkMonitor } from '@/lib/network-monitor';
import { checkForAppUpdate } from '@/lib/updater';
import { listVaultEntries } from '@/lib/vault';
import { useAppStore } from '@/store/useAppStore';

export function ClientBootstrap() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const setVaultEntries = useAppStore((s) => s.setVaultEntries);
  const setAvailableUpdate = useAppStore((s) => s.setAvailableUpdate);
  const setUpdateModalOpen = useAppStore((s) => s.setUpdateModalOpen);

  useEffect(() => {
    installNetworkMonitor();
    listVaultEntries().then(setVaultEntries).catch(() => {});

    if (!IS_CAPACITOR_APP && typeof window !== 'undefined' && isNativeMobile()) {
      const p = window.location.pathname;
      if (p === '/' || p === '' || p === '/index.html') {
        window.location.replace(normalizeStaticPath('/app'));
      }
    }

    // Check tagged releases automatically on startup inside installed Desktop & Android builds.
    if (isTauriDesktop() || isNativeMobile()) {
      checkForAppUpdate()
        .then((update) => {
          if (update) {
            setAvailableUpdate(update);
            setUpdateModalOpen(true);
          }
        })
        .catch(() => {});
    }
  }, [setVaultEntries, setAvailableUpdate, setUpdateModalOpen]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('omnipdf_theme');
      if (saved === 'dark' || saved === 'light') {
        setTheme(saved);
      }
    } catch {
      // Ignore storage error
    }
  }, [setTheme]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    try {
      localStorage.setItem('omnipdf_theme', theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    if (isNativeMobile() || isTauriDesktop() || process.env.NEXT_PUBLIC_WEBSITE_ONLY === 'true') return;
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    // Never cache Next.js dev server chunks/HTML with a Service Worker, and clean up any old dev SW.
    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => reg.unregister());
      }).catch(() => {});
      if ('caches' in window) {
        caches.keys().then((keys) => {
          keys.forEach((k) => {
            if (k.startsWith('pdfmaxx-')) caches.delete(k);
          });
        }).catch(() => {});
      }
      return;
    }

    if (window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register(withBasePath('/sw.js')).catch((err) => {
        console.warn('Service Worker registration skipped:', err);
      });
    }
  }, []);

  // In Tauri 2 static export, missing RSC prefetch files fall back to index.html (200 OK),
  // which stalls Next.js <Link> soft navigation. Route internal clicks via full static HTML navigation.
  useEffect(() => {
    if (!isTauriDesktop()) return;
    const onCaptureClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute('download') || anchor.getAttribute('target') === '_blank') return;

      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) return;

      try {
        const resolved = new URL(rawHref, window.location.origin);
        if (resolved.origin !== window.location.origin) return;
        const target = normalizeStaticPath(`${resolved.pathname}${resolved.search}${resolved.hash}`);
        e.preventDefault();
        e.stopPropagation();
        window.location.assign(target);
      } catch {
        // Ignore malformed URLs
      }
    };
    document.addEventListener('click', onCaptureClick, true);
    return () => document.removeEventListener('click', onCaptureClick, true);
  }, []);

  return null;
}
