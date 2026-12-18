import type { Metadata } from 'next';
import Link from 'next/link';
import { STUDIO_HOME_PATH } from '@/lib/app-routes';

export const metadata: Metadata = {
  title: 'Terms of Service — PDFMaxx',
  description: 'Terms of Service for using the PDFMaxx local-first document converter, editor, and desktop app.',
};

export default function TermsOfServicePage() {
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
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-[11px] font-semibold uppercase tracking-wider">
          Legal
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-light-on-surface dark:text-dark-on-surface">
          Terms of Service
        </h1>
        <p className="font-body text-sm sm:text-base text-light-on-surface-variant dark:text-dark-on-surface-variant">
          By using PDFMaxx (Web, PWA, or Desktop app), you agree to the terms below.
        </p>
      </header>

      <section className="space-y-6 font-body text-sm sm:text-base text-light-on-surface dark:text-dark-on-surface leading-relaxed">
        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">1. Local Software &amp; Acceptable Use</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            PDFMaxx provides client-side tools to convert, edit, sign, redact, organize, and inspect documents locally on
            your device. You are solely responsible for the files you process and for ensuring you have the legal right
            to modify, unlock, redact, or convert those documents.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">2. Backups &amp; Document Accuracy</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Always keep backups of important original documents before running destructive operations such as deletion,
            flattening, redaction, compression, or encryption. You should review all exported, converted, OCR-extracted,
            or AI-summarized outputs before relying on them for legal, financial, or official submissions.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">3. Donations &amp; Subscriptions</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Voluntary donations and supporter subscriptions on the{' '}
            <Link href="/support" className="text-brand-red dark:text-dark-primary-accent underline font-semibold">
              Support page
            </Link>{' '}
            are processed externally by Razorpay. Subscriptions can be cancelled anytime through Razorpay&apos;s
            subscription management link or UPI AutoPay mandate settings in your banking/UPI app.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">4. Disclaimer of Warranties &amp; Liability</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            PDFMaxx is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind,
            express or implied. To the fullest extent permitted by law, the author (Arjun Dinesh Menon) shall not be
            liable for any indirect, incidental, or consequential damages, or any loss of data arising from use of the
            application.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-headline text-xl font-bold">5. Intellectual Property &amp; Changes</h2>
          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The PDFMaxx name, branding, and application code remain the property of Arjun Dinesh Menon. These terms may
            be updated as new features are released; continued use of PDFMaxx indicates acceptance of the latest
            terms.
          </p>
        </div>
      </section>
    </article>
  );
}
