import type { OfficeId } from '@/lib/contact';
import type { PaymentOffice } from '@/lib/payment';
import { paymentDeadline } from './payment-window';

export const legacyPaymentSource = 'legacy-formal-status';
export type LegacyPaymentState =
  'ready' | 'active' | 'review' | 'settled' | 'partial' | 'unavailable' | 'reported';
export type ZelleSummary = { memo: string; state: 'ready' | 'stripe' | 'reported' | 'paid' };
export type ZelleInstructions = { memo: string; businessName: string; email: string; test: boolean };

export function paymentOffice(name: string | null): { contact: OfficeId; payment: PaymentOffice } | null {
  switch (name) {
    case 'Boston':
      return { contact: 'boston', payment: 'boston' };
    case 'New York':
      return { contact: 'nyc', payment: 'nyc' };
    case 'Los Angeles':
      return { contact: 'la', payment: 'california' };
    case 'San Francisco':
      return { contact: 'sf', payment: 'california' };
    case 'Miami':
      return { contact: 'miami', payment: 'miami' };
    default:
      return null;
  }
}

// A staff-entered paid_at may be a preset. Payment status controls settlement.
// A historical estimate is never an authorization to charge.
export function legacyBalance(
  record: {
    status: string;
    payment: string;
    submitted: string;
    office: string | null;
    amount: number | null;
  },
  now: number,
) {
  const deadline = Date.parse(paymentDeadline(record.submitted) ?? '');
  const { amount, office } = record;
  if (
    !office ||
    !paymentOffice(office) ||
    !['submitted', 'processing'].includes(record.status) ||
    !['pending', 'failed'].includes(record.payment) ||
    !amount ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 999999 ||
    !Number.isFinite(deadline) ||
    Date.parse(record.submitted) > now ||
    deadline <= now
  )
    return null;
  return { amount, office, deadline };
}

// Leave a margin for the provider's 30-minute minimum session duration.
export const checkoutLifetime = 31 * 60;
