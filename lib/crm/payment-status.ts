import type { ManualReceipt } from './manual-payment';
import type { WorkspaceRow } from './contracts';
import type { PaidAtResult } from './paid-at';

export const paymentActions = ['manual', 'zelle', 'paypal', 'refund'] as const;
export type PaymentAction = (typeof paymentActions)[number];
export type PaymentResult = PaidAtResult & {
  payment_status: 'paid' | 'refunded';
  amount: number | null;
};
export type PaymentEvent = Pick<PaymentResult, 'payment_status' | 'amount'> & {
  method: 'manual' | 'zelle' | 'paypal' | null;
  receipt?: ManualReceipt;
  at: string;
};

export function legacyPaymentActions(
  row: Pick<WorkspaceRow, 'kind' | 'payment_status' | 'status' | 'paid_at'>,
): PaymentAction[] {
  if (
    row.kind !== 'formal' ||
    row.paid_at === undefined ||
    (row.paid_at !== null && !Number.isFinite(Date.parse(row.paid_at)))
  )
    return [];
  if (row.payment_status === 'pending' || row.payment_status === 'expired') return ['manual', 'zelle', 'paypal'];
  if (row.payment_status === 'paid' && !['completed', 'cancelled'].includes(row.status)) return ['refund'];
  return [];
}
