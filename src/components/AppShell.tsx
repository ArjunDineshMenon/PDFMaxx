'use client';

import { usePathname } from 'next/navigation';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';

/**
 * Renders the full-bleed Marketing Website on `/` without the app shell,
 * and renders the Document Studio Header + Main + Footer on all app routes.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isLanding = pathname === '/' || pathname === '';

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
