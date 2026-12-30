import { checkoutTotal, NET_PER_THOUSAND, PROCESSING_FIXED_CENTS } from '@/lib/application/checkout-pricing';

export const STRIPE_MAX_TOTAL_CENTS = 99_999_999;
// Reserve room for the processing fee within the existing USD checkout limit.
export const STRIPE_MAX_BASE_CENTS =
  Math.floor(STRIPE_MAX_TOTAL_CENTS * NET_PER_THOUSAND / 1000) - PROCESSING_FIXED_CENTS;

export function standaloneStripeQuote(amount: string) {
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(amount)) return null;
  const [dollars, cents = ''] = amount.split('.');
  const baseCents = Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
  if (baseCents < 50 || baseCents > STRIPE_MAX_BASE_CENTS) return null;
  return { baseCents, totalCents: checkoutTotal(baseCents) };
}
