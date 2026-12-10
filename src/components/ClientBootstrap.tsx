'use client';

import { useEffect } from 'react';
import { withBasePath } from '@/lib/libraries';
import { isNativeMobile } from '@/lib/native-bridge';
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
    if (isNativeMobile()) return;
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register(withBasePath('/sw.js')).catch((err) => {
        console.warn('Service Worker registration skipped:', err);
      });
    }
  }, []);

  return null;
}
