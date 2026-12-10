import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { ClientBootstrap } from '@/components/ClientBootstrap';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { OmniViewerModal } from '@/components/OmniViewerModal';
import { PdfEditorModal } from '@/components/PdfEditorModal';
import { ToastBanner } from '@/components/ToastBanner';
import { VaultDrawer } from '@/components/VaultDrawer';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'PDFMaxx — All-in-One PDF Converter, Editor & AI Suite',
  description:
    '33-in-1 private, 100% client-side PDF converter, editor, image compressor, OCR, AI summarizer, and Universal File Viewer.',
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
  themeColor: '#E11D48',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} light`} suppressHydrationWarning>
      <body className="min-h-screen flex flex-col selection:bg-rose-500 selection:text-white">
        <ClientBootstrap />
        <Header />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">{children}</main>
        <Footer />
        <OmniViewerModal />
        <PdfEditorModal />
        <VaultDrawer />
        <ToastBanner />
      </body>
    </html>
  );
}
