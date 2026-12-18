import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Commissioner, Red_Hat_Mono } from 'next/font/google';
import { ClientBootstrap } from '@/components/ClientBootstrap';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { OmniViewerModal } from '@/components/OmniViewerModal';
import { PdfEditorModal } from '@/components/PdfEditorModal';
import { ToastBanner } from '@/components/ToastBanner';
import { VaultDrawer } from '@/components/VaultDrawer';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
});

const commissioner = Commissioner({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-commissioner',
  display: 'swap',
});

const redHatMono = Red_Hat_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-redhat-mono',
  display: 'swap',
});

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'PDFMaxx — Local-First Document Studio',
  description:
    '33-in-1 private, 100% client-side PDF converter, visual editor, workflow automation, OCR, AI summarizer, and Universal File Viewer.',
  manifest: `${basePath}/manifest.json`,
  icons: {
    icon: `${basePath}/icons/icon-192.png`,
    apple: `${basePath}/icons/icon-192.png`,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'PDFMaxx',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#C8141C',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${commissioner.variable} ${redHatMono.variable} light`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased selection:bg-brand-red selection:text-pure-white">
        <ClientBootstrap />
        <Header />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">{children}</main>
        <Footer />
        <OmniViewerModal />
        <PdfEditorModal />
        <VaultDrawer />
        <ToastBanner />
      </body>
    </html>
  );
}
