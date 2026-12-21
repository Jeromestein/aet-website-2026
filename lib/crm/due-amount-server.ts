import 'server-only';
import { z } from 'zod';
import { AppError } from '../preeval/domain';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { canEditLegacyAmount, type AmountResult } from './due-amount';
import { editLegacyPayment, finishFeeNotice } from './payment-store';

const cents = z.number().int().min(0).max(999999);
const target = z.object({
  source: z.literal('legacy'),
  kind: z.literal('formal'),
  id: z.uuid(),
  status: z.literal('submitted'),
  payment_status: z.string().max(50),
  office: z.string().max(100).nullable(),
  updated_at: z.iso.datetime({ offset: true }),
  previous: cents.nullable(),
});
export const dueAmountRequest = z.discriminatedUnion('action', [
  target.extend({ action: z.literal('set'), amount: cents }).strict(),
  target.extend({ action: z.literal('clear') }).strict(),
]);

export async function saveLegacyAmount(
  input: z.infer<typeof dueAmountRequest>,
  staff: StaffSession,
): Promise<AmountResult> {
  if (!canAccessOffice(staff, input.office)) throw new AppError('access_denied', 403);
  if (!canEditLegacyAmount(input)) throw new AppError('quote_locked', 409);
  const amount = input.action === 'clear' ? null : input.amount;
  if (amount === input.previous) throw new AppError('amount_unchanged', 409);
  const saved = await editLegacyPayment(staff, input, { action: 'due_amount', previous: input.previous, amount });

  // The edit has committed. Never report an email failure as a failed amount update.
  const result: AmountResult = { amount: saved.amount, updated_at: saved.updated_at, notice: 'skipped' };
  if (saved.amount !== null && saved.amount > 0) {
    try {
      const { notifyDueAmount } = await import('./due-amount-email');
      const { resendTransport } = await import('../evaluation-application/email');
      await notifyDueAmount(saved, resendTransport);
      result.notice = 'sent';
    } catch {
      result.notice = 'failed';
    }
    try {
      await finishFeeNotice(staff, saved.id, saved.event_id, result.notice);
    } catch {
      console.error('Unable to record the due amount notification outcome', saved.event_id);
    }
  }
  return result;
}
