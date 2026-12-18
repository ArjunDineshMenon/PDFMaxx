'use client';

import { usePathname } from 'next/navigation';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { IS_CAPACITOR_APP } from '@/lib/app-routes';

/**
 * Renders the full-bleed Marketing Website on `/` without the app shell (for web/desktop builds),
 * and renders the Document Studio Header + Main + Footer on all app routes (and at `/` inside Capacitor builds).
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isLanding = !IS_CAPACITOR_APP && (pathname === '/' || pathname === '');

  if (isLanding) {
    return <main className="flex-1 w-full">{children}</main>;
  }

  return (
    <>
      <Header />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">{children}</main>
      <Footer />
    </>
  );
}
