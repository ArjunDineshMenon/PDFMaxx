'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { STUDIO_HOME_PATH } from '@/lib/app-routes';
import {
  getRazorpayPlans,
  isValidCheckoutUrl,
  openRazorpayCheckout,
  RAZORPAY_DONATION_AMOUNTS,
  type RazorpayPlan,
} from '@/lib/billing-config';
import { useAppStore } from '@/store/useAppStore';

export function SupportPage() {
  const showToast = useAppStore((s) => s.showToast);
  const plans = useMemo(() => getRazorpayPlans(), []);
  const hasAnyConfiguredLink = plans.some((p) => isValidCheckoutUrl(p.checkoutUrl));

  const handleCheckout = (plan: RazorpayPlan) => {
    if (openRazorpayCheckout(plan.checkoutUrl)) {
      showToast(`Opening Razorpay checkout for ${plan.title}...`, '#C8141C');
      return;
    }
    showToast(
      `Add your Razorpay ${plan.kind === 'donation' ? 'Payment Page' : 'Subscription Link'} URL in .env.local to activate this button.`,
      '#C8141C',
    );
  };

  return (
    <section className="space-y-8 sm:space-y-10 max-w-6xl mx-auto">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between gap-4">
        <Link
          href={STUDIO_HOME_PATH}
          className="pressable inline-flex items-center gap-1.5 font-label text-sm font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-brand-red dark:hover:text-dark-primary-accent"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Back to all tools</span>
        </Link>
        <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Razorpay Hosted Checkout · 0 PDF bytes uploaded
        </span>
      </div>

      {/* Hero Banner */}
      <div className="rounded-2xl bg-ink text-pure-white p-6 sm:p-10 border border-light-outline-variant dark:border-dark-outline-variant space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-brand-red text-pure-white font-label text-[11px] font-semibold uppercase tracking-wider">
            Support PDFMaxx
          </span>
          <span className="font-mono text-xs text-pure-white/75">
            UPI · Cards · NetBanking · AutoPay via Razorpay
          </span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
          Keep PDFMaxx 100% private, offline, and ad-free.
        </h1>

        <p className="font-body text-sm sm:text-base text-pure-white/85 max-w-2xl leading-relaxed">
          All 33 PDF, OCR, AI, and Visual Studio tools run locally on your device with zero server uploads. Support
          development with a one-time donation or a Razorpay supporter subscription.
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-mono text-pure-white/70 mr-1">Suggested donations:</span>
          {RAZORPAY_DONATION_AMOUNTS.map((amt) => (
            <span
              key={amt}
              className="px-3 py-1 rounded-full bg-pure-white/10 border border-pure-white/20 font-mono text-xs text-pure-white"
            >
              {amt}
            </span>
          ))}
        </div>
      </div>

      {/* Donation + Subscription Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {plans.map((plan) => {
          const isConfigured = isValidCheckoutUrl(plan.checkoutUrl);
          return (
            <article
              key={plan.id}
              className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border transition-all ${
                plan.highlighted
                  ? 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-2 border-brand-red shadow-lg'
                  : 'bg-light-surface dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold uppercase tracking-wide ${
                      plan.highlighted
                        ? 'bg-brand-red text-pure-white'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {plan.badge}
                  </span>
                  <span className="material-symbols-outlined text-[22px] text-brand-red dark:text-dark-primary-accent" aria-hidden="true">
                    {plan.kind === 'donation' ? 'volunteer_activism' : 'workspace_premium'}
                  </span>
                </div>

                <div>
                  <h2 className="font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface">
                    {plan.title}
                  </h2>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-extrabold text-light-on-surface dark:text-dark-on-surface">
                      {plan.priceLabel}
                    </span>
                    <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {plan.cadence}
                    </span>
                  </div>
                  <p className="mt-2 font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                    {plan.description}
                  </p>
                </div>

                <ul className="space-y-2 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                  {plan.perks.map((perk) => (
                    <li
                      key={perk}
                      className="flex items-start gap-2 text-xs sm:text-sm text-light-on-surface dark:text-dark-on-surface"
                    >
                      <span
                        className="material-symbols-outlined text-[16px] text-brand-red dark:text-dark-primary-accent mt-0.5 shrink-0"
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleCheckout(plan)}
                  className={`pressable w-full py-3 px-4 rounded-xl font-label text-sm font-semibold flex items-center justify-center gap-2 transition-opacity cursor-pointer ${
                    plan.highlighted || isConfigured
                      ? 'bg-brand-red text-pure-white hover:opacity-95'
                      : 'bg-ink dark:bg-pure-white text-pure-white dark:text-ink hover:opacity-90'
                  }`}
                >
                  <span>{plan.ctaLabel}</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
                </button>
                <p className="text-center font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {isConfigured ? 'Opens secure Razorpay checkout' : 'Pending Razorpay link in .env.local'}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Zero-Backend Razorpay Setup Instructions */}
      <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-brand-red dark:text-dark-primary-accent" aria-hidden="true">
              payments
            </span>
            <h2 className="font-headline text-lg font-bold text-light-on-surface dark:text-dark-on-surface">
              Razorpay Setup Checklist (Zero-Backend Option A)
            </h2>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold ${
              hasAnyConfiguredLink
                ? 'bg-emerald-600 text-pure-white'
                : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {hasAnyConfiguredLink ? 'Live Link Configured' : 'Setup Needed'}
          </span>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant list-decimal pl-5">
          <li>
            <strong className="text-light-on-surface dark:text-dark-on-surface">Donations:</strong> In Razorpay
            Dashboard → <em>Payment Pages</em>, create a donation page (enable customer-chosen amount or preset ₹99 /
            ₹299 / ₹999) and copy its <code className="font-mono">https://rzp.io/...</code> URL.
          </li>
          <li>
            <strong className="text-light-on-surface dark:text-dark-on-surface">Subscriptions:</strong> In Razorpay
            Dashboard → <em>Subscriptions → Plans</em>, create Monthly (₹199) and Yearly (₹1,599) plans, then generate
            hosted <em>Subscription Links</em>.
          </li>
          <li>
            <strong className="text-light-on-surface dark:text-dark-on-surface">Configure `.env.local`:</strong> Copy{' '}
            <code className="font-mono">.env.example</code> to <code className="font-mono">.env.local</code> and paste
            your three <code className="font-mono">NEXT_PUBLIC_RAZORPAY_*</code> URLs.
          </li>
          <li>
            <strong className="text-light-on-surface dark:text-dark-on-surface">Rebuild App:</strong> Run{' '}
            <code className="font-mono">npm run build</code> (or <code className="font-mono">npm run tauri:build</code>)
            so the static web &amp; desktop builds embed your live links.
          </li>
        </ol>
      </div>
    </section>
  );
}
