import { describe, expect, it } from 'vitest';
import { getRazorpayPlans, isValidCheckoutUrl, openRazorpayCheckout } from '@/lib/billing-config';

describe('billing-config (Razorpay Option A)', () => {
  it('validates HTTPS checkout URLs and rejects empty or unsafe schemes', () => {
    expect(isValidCheckoutUrl(undefined)).toBe(false);
    expect(isValidCheckoutUrl('')).toBe(false);
    expect(isValidCheckoutUrl('javascript:alert(1)')).toBe(false);
    expect(isValidCheckoutUrl('http://rzp.io/l/test')).toBe(false);
    expect(isValidCheckoutUrl('https://rzp.io/l/pdfmaxx-donate')).toBe(true);
    expect(isValidCheckoutUrl('https://pages.razorpay.com/pdfmaxx')).toBe(true);
  });

  it('returns donation, monthly, and annual Razorpay plans with valid metadata', () => {
    const plans = getRazorpayPlans();
    expect(plans).toHaveLength(3);
    expect(plans.map((p) => p.kind)).toEqual(['donation', 'subscription', 'subscription']);
    for (const plan of plans) {
      expect(plan.title.trim().length).toBeGreaterThan(0);
      expect(plan.ctaLabel.trim().length).toBeGreaterThan(0);
      expect(plan.perks.length).toBeGreaterThan(0);
    }
  });

  it('returns false when attempting to open an unconfigured or unsafe checkout URL', () => {
    expect(openRazorpayCheckout('')).toBe(false);
    expect(openRazorpayCheckout('javascript:void(0)')).toBe(false);
  });
});
