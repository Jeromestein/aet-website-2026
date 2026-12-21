import 'server-only';
import { z } from 'zod';
import { db } from '../preeval/db';
import { AppError } from '../preeval/domain';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { canEditLegacyAmount, type AmountResult } from './due-amount';
import type { SavedFee } from './due-amount-email';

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
  let saved: SavedFee;
  try {
    const [row] = await db()`select aet_crm.change_due_amount(${staff.id},${input.id},${input.office},
      ${input.payment_status},${input.updated_at},${input.previous},${amount}) as saved`;
    saved = row.saved;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === '42501') throw new AppError('access_denied', 403);
    if (code === '40001') throw new AppError('stale_version', 409);
    if (code === '23514') throw new AppError('quote_locked', 409);
    throw error;
  }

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
      await db()`select aet_crm.finish_due_amount_notice(${staff.id},${saved.event_id},${result.notice})`;
    } catch {
      console.error('Unable to record the due amount notification outcome', saved.event_id);
    }
  }
  return result;
}
