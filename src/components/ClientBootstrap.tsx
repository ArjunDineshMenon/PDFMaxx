'use client';

import { useEffect } from 'react';
import { withBasePath } from '@/lib/libraries';
import { isNativeMobile, isTauriDesktop } from '@/lib/native-bridge';
import { installNetworkMonitor } from '@/lib/network-monitor';
import { listVaultEntries } from '@/lib/vault';
import { useAppStore } from '@/store/useAppStore';

export function ClientBootstrap() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const setVaultEntries = useAppStore((s) => s.setVaultEntries);

  useEffect(() => {
    installNetworkMonitor();
    listVaultEntries().then(setVaultEntries).catch(() => {});
  }, [setVaultEntries]);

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
    if (isNativeMobile() || isTauriDesktop()) return;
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

  return null;
}
