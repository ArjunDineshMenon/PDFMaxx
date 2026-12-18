import type { Metadata } from 'next';
import Link from 'next/link';
import { STUDIO_HOME_PATH } from '@/lib/app-routes';

export const metadata: Metadata = {
  title: 'Privacy Policy — PDFMaxx',
  description: 'PDFMaxx runs 100% locally on your device with zero file uploads to remote servers.',
};

export default function PrivacyPolicyPage() {
  return (
    <article className="max-w-3xl mx-auto space-y-8">
      <div className="flex items-center justify-between gap-4">
        <Link
          href={STUDIO_HOME_PATH}
          className="pressable inline-flex items-center gap-1.5 font-label text-sm font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-brand-red dark:hover:text-dark-primary-accent"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Back to PDFMaxx</span>
        </Link>
        <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Effective: December 18, 2026
        </span>
      </div>

      <header className="space-y-3 border-b border-light-outline-variant dark:border-dark-outline-variant pb-6">
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-brand-red text-pure-white font-label text-[11px] font-semibold uppercase tracking-wider">
          0 Bytes Uploaded
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-light-on-surface dark:text-dark-on-surface">
          Privacy Policy
        </h1>
        <p className="font-body text-sm sm:text-base text-light-on-surface-variant dark:text-dark-on-surface-variant">
          PDFMaxx is built as a local-first document studio. Your PDFs, Office files, images, and signatures stay on
          your device.
        </p>
      </header>

      <section className="space-y-6 font-body text-sm sm:text-base text-light-on-surface dark:text-dark-on-surface leading-relaxed">
        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">1. No Document Uploads or Server Storage</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            All 33 tools—including PDF merging, splitting, compression, OCR, AI summarization, Visual Studio editing,
            and Office conversions—execute directly on your device using WebAssembly, Web Workers, and native WebView2
            (in the Tauri desktop app). PDFMaxx does not upload, transmit, log, or store your documents on any remote
            server.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">2. Local Device Storage</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            PDFMaxx uses your browser or desktop app&apos;s local storage solely for convenience features on your own
            machine:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <li>
              <strong>Local Privacy Vault (IndexedDB):</strong> Stores up to 10 recent processed files locally on your
              device so you can re-download or chain tools offline. You can clear the Vault anytime.
            </li>
            <li>
              <strong>Preferences &amp; Workflow Recipes (localStorage):</strong> Remembers your Light/Dark mode theme
              and any custom multi-step Workflow Recipes you save.
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">3. Live Network Telemetry</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The header telemetry badge (&ldquo;0 B Uploaded&rdquo;) monitors browser network calls strictly in local
            memory to show you whether any external bytes were transmitted during your session. This telemetry is never
            sent anywhere.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">4. Voluntary Donations &amp; Subscriptions</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            If you choose to donate or subscribe on the{' '}
            <Link href="/support" className="text-brand-red dark:text-dark-primary-accent underline font-semibold">
              Support page
            </Link>
            , you are redirected to Razorpay&apos;s hosted checkout page. Payment details (UPI, cards, billing email)
            are handled directly by Razorpay under Razorpay&apos;s own privacy policy and security standards; PDFMaxx
            never collects or stores your payment card or bank credentials.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">5. Contact</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            PDFMaxx is maintained by Arjun Dinesh Menon. For privacy questions, reach out via the official PDFMaxx
            GitHub repository.
          </p>
        </div>
      </section>
    </article>
  );
}
