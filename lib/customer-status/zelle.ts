import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { productionMode } from '@/lib/preeval/production';
import { AppError, PREVIOUS_BASE_CENTS } from '@/lib/preeval/domain';
import type { Row } from '@/lib/preeval/db';
import { paymentOffice, type ZelleSummary } from './payment';
import bank from '@/content/payment/bank-details.json';

export const zelleFields = {
  expectedAmount: z.number().int().positive(),
  expectedOffice: z.string().min(1).max(64),
};
export const memoSchema = z.string().regex(/^AET-[0-9A-F]{12}$/);
export const zelleRequest = z.discriminatedUnion('action', [
  z.strictObject({ ...zelleFields, action: z.enum(['zelle', 'switchToZelle']) }),
  z.strictObject({ ...zelleFields, action: z.literal('reportZelle'), memo: memoSchema }),
]);
export const zelleConfirmation = z.strictObject({
  ...zelleFields,
  version: z.number().int(),
  memo: memoSchema,
  action: z.enum(['confirm', 'dismiss']),
});

export function currentZelleEnabled() {
  return productionMode()
    ? process.env.STATUS_ZELLE_ENABLED === 'true'
    : process.env.APPLICATION_CORE_MODE === 'six-preview';
}

export function preEvaluationZelleSummary(row: Row, ready: boolean): ZelleSummary | undefined {
  if (row.transfer) return {
    state: row.transfer.payment_status === 'paid' ? 'paid' : 'reported',
    memo: row.transfer.payment_id,
  };
  const amount = row.base_cents ?? PREVIOUS_BASE_CENTS;
  if (!ready || !currentZelleEnabled() || !paymentOffice(row.office) || amount <= 0) return;
  return {
    state: row.payment_status === 'pending' ? 'stripe' : 'ready',
    memo: zelleMemo('pre-evaluation-' + row.id, row.office, amount, false),
  };
}

// A memo is a reconciliation aid only. Never give a bank the customer's private Status link.
export function zelleMemo(id: string, office: string, amount: number, legacy: boolean) {
  const ref = [legacy ? 'legacy' : 'formal', id.toLowerCase(), office, amount].join('|');
  return 'AET-' + createHash('sha256').update(ref).digest('hex').slice(0, 12).toUpperCase();
}

export function instructions(id: string, office: string, amount: number, legacy: boolean) {
  const key = paymentOffice(office)?.payment;
  if (!key) throw new AppError('payment_office_unavailable', 409);
  const test = !productionMode();
  return {
    memo: zelleMemo(id, office, amount, legacy),
    test,
    businessName: test ? 'AET Test' : bank.zelle.businessName,
    email: test ? 'transfer@example.invalid' : bank.zelle.offices[key].email,
  };
}

export function currentZelleSummary(row: Row, receipt?: Row): ZelleSummary | undefined {
  if (receipt)
    return { memo: receipt.payment_id, state: receipt.payment_status === 'paid' ? 'paid' : 'reported' };
  if (
    !currentZelleEnabled() ||
    !row.office ||
    !paymentOffice(row.office) ||
    !row.amount_cents ||
    row.amount_cents < 0 ||
    !['unpaid', 'pending'].includes(row.payment_status) ||
    ['cancelled', 'completed'].includes(row.status)
  )
    return;
  return {
    memo: zelleMemo(row.id, row.office, row.amount_cents, false),
    state: row.payment_status === 'pending' ? 'stripe' : 'ready',
  };
}
