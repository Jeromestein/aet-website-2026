import { checkoutTotal } from '../application/checkout-pricing';
import { paymentOffice } from '../customer-status/payment';

export type LinkTarget = {
  id: string;
  kind: 'formal' | 'preeval' | 'legacy';
};
export type LinkQuote = {
  target: LinkTarget | null;
  office: string;
  amount: number;
  total: number;
  description: string;
};

export function caseQuote(
  target: LinkTarget,
  office: string | null,
  amount: number | null,
  total?: number | null,
): LinkQuote | null {
  if (!office || !paymentOffice(office) || !amount || amount < 1) return null;
  return {
    target,
    office,
    amount,
    total: total ?? checkoutTotal(amount),
    description: target.kind === 'preeval' ? 'Pre-Evaluation' : 'Credential Evaluation',
  };
}
