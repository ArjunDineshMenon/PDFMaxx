export type BillingKind = 'donation' | 'subscription';

export interface RazorpayPlan {
  id: string;
  kind: BillingKind;
  title: string;
  badge: string;
  priceLabel: string;
  cadence: string;
  description: string;
  perks: string[];
  ctaLabel: string;
  checkoutUrl: string;
  highlighted?: boolean;
}

/** Validate that a configured hosted payment URL uses HTTPS. */
export function isValidCheckoutUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const RAZORPAY_DONATION_AMOUNTS = ['₹99', '₹299', '₹999', 'Custom'] as const;

/**
 * Razorpay Option A (Zero-Backend Hosted Payment Links / Payment Pages).
 * Populate NEXT_PUBLIC_RAZORPAY_* values in `.env.local` before building.
 */
export function getRazorpayPlans(): RazorpayPlan[] {
  const donateUrl = process.env.NEXT_PUBLIC_RAZORPAY_DONATE_URL?.trim() || '';
  const monthlyUrl = process.env.NEXT_PUBLIC_RAZORPAY_PRO_MONTHLY_URL?.trim() || '';
  const yearlyUrl = process.env.NEXT_PUBLIC_RAZORPAY_PRO_YEARLY_URL?.trim() || '';

  return [
    {
      id: 'razorpay-donate',
      kind: 'donation',
      title: 'One-Time Donation',
      badge: 'Buy Me a Coffee',
      priceLabel: '₹99+',
      cadence: 'one-time · UPI / Card / NetBanking',
      description:
        'Help keep PDFMaxx free, ad-free, and 100% private with zero server uploads. Choose any amount on Razorpay.',
      perks: [
        'Instant UPI, RuPay, Visa/Mastercard & NetBanking',
        'Supports ongoing offline OCR, AI & Visual Studio updates',
        'No account or recurring commitment required',
      ],
      ctaLabel: 'Donate via Razorpay',
      checkoutUrl: donateUrl,
    },
    {
      id: 'razorpay-pro-monthly',
      kind: 'subscription',
      title: 'Supporter Monthly',
      badge: 'Flexible Plan',
      priceLabel: '₹199',
      cadence: '/ month · Cancel anytime',
      description:
        'Monthly backing for power users and freelancers who rely on PDFMaxx daily across Desktop and Web.',
      perks: [
        'UPI AutoPay & card recurring billing via Razorpay',
        'Priority feature requests & early Desktop releases',
        'Covers both Tauri Desktop & Web/PWA usage',
      ],
      ctaLabel: 'Subscribe Monthly',
      checkoutUrl: monthlyUrl,
    },
    {
      id: 'razorpay-pro-yearly',
      kind: 'subscription',
      title: 'Supporter Annual',
      badge: 'Best Value · Save 33%',
      priceLabel: '₹1,599',
      cadence: '/ year · Billed annually',
      description:
        'Full year of supporter backing for PDFMaxx updates, desktop builds, and privacy-first document tools.',
      perks: [
        'Save 33% compared to monthly backing',
        'Commercial & freelance peace-of-mind support',
        'Direct priority bug fixes & workflow recipe requests',
      ],
      ctaLabel: 'Subscribe Yearly',
      checkoutUrl: yearlyUrl,
      highlighted: true,
    },
  ];
}

/** Open a Razorpay hosted Payment Page or Subscription Link in a new browser tab/window. */
export function openRazorpayCheckout(url: string): boolean {
  if (!isValidCheckoutUrl(url) || typeof window === 'undefined') {
    return false;
  }
  window.open(url.trim(), '_blank', 'noopener,noreferrer');
  return true;
}
