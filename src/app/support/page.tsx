import type { Metadata } from 'next';
import { SupportPage } from '@/components/SupportPage';

export const metadata: Metadata = {
  title: 'Support & Subscriptions — PDFMaxx',
  description:
    'Support PDFMaxx with a one-time donation or recurring subscription via Razorpay (UPI, Cards, NetBanking).',
};

export default function SupportRoutePage() {
  return <SupportPage />;
}
