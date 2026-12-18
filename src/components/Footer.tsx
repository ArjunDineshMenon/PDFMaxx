import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-10 border-t border-light-outline-variant dark:border-dark-outline-variant py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span>
            <strong className="text-light-on-surface dark:text-dark-on-surface font-display">PDFMaxx</strong> · Local-First Document Studio
          </span>
          <div className="flex items-center gap-4">
            <Link href="/support" className="hover:text-brand-red dark:hover:text-dark-primary-accent font-semibold">
              Donate &amp; Subscriptions
            </Link>
            <span className="font-mono">0 B uploaded · Runs in your browser</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 text-[11px] text-light-on-surface-variant/85 dark:text-dark-on-surface-variant/85">
          <Link href="/privacy" className="hover:text-brand-red dark:hover:text-dark-primary-accent underline underline-offset-2">
            Privacy Policy
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-brand-red dark:hover:text-dark-primary-accent underline underline-offset-2">
            Terms of Service
          </Link>
        </div>
      </div>
    </footer>
  );
}
