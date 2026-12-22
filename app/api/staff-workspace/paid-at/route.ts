import { NextResponse } from 'next/server';
import { z } from 'zod';
import { canEditLegacyPaidAt, type PaidAtResult } from '@/lib/crm/paid-at';
import { editLegacyPayment } from '@/lib/crm/payment-store';
import { requirePaymentAccess } from '@/lib/crm/payment-access';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { canAccessOffice, requireStaff } from '@/lib/staff/session';

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const instant = z.iso.datetime({ offset: true });
const target = z.object({
  source: z.literal('legacy'),
  kind: z.literal('formal'),
  id: z.uuid(),
  office: z.string().max(100).nullable(),
  status: z.string().min(1).max(50),
  payment_status: z.string().max(50),
  updated_at: instant,
  previous: instant.nullable(),
});
const change = z.discriminatedUnion('action', [
  target.extend({ action: z.literal('set'), paid_at: z.iso.datetime({ precision: 3 }) }).strict(),
  target.extend({ action: z.literal('clear') }).strict(),
]);

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const staff = await requireStaff();
    const parsed = change.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError('invalid_request');
    const input = parsed.data;
    if (!canAccessOffice(staff, input.office)) throw new AppError('access_denied', 403);
    await requirePaymentAccess('legacyPaidAt', staff.email);
    if (!canEditLegacyPaidAt(input)) throw new AppError('paid_at_locked', 409);
    const next = input.action === 'clear' ? null : input.paid_at;
    const saved = await editLegacyPayment(staff, input, {
      action: 'paid_at',
      previous: input.previous,
      paidAt: next,
    });
    const result: PaidAtResult = {
      paid_at: saved.paid_at,
      updated_at: saved.updated_at,
      // Pending and expired dates are presets until payment is confirmed.
      completion: null,
    };
    return NextResponse.json(result, { headers });
  } catch (error) {
    const failure = error instanceof AppError ? error : new AppError('service_unavailable', 503);
    return NextResponse.json({ error: failure.code }, { status: failure.status, headers });
  }
}
