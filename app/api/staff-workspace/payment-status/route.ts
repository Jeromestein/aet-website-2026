import { NextResponse } from 'next/server';
import { z } from 'zod';
import { workspaceTiming } from '@/lib/crm/workspace-timing';
import { legacyPaymentActions, paymentActions, type PaymentResult } from '@/lib/crm/payment-status';
import { editLegacyPayment, paymentHistory } from '@/lib/crm/payment-store';
import { requirePaymentAccess } from '@/lib/crm/payment-access';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { canAccessOffice, requireStaff } from '@/lib/staff/session';

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const instant = z.iso.datetime({ offset: true });
const change = z.strictObject({
  source: z.literal('legacy'),
  kind: z.literal('formal'),
  id: z.uuid(),
  office: z.string().max(100).nullable(),
  status: z.string().min(1).max(50),
  payment_status: z.string().max(50),
  updated_at: instant,
  paid_at: instant.nullable(),
  amount: z.number().int().min(0).max(999999).nullable(),
  action: z.enum(paymentActions),
});

async function authorizedStaff() {
  const staff = await requireStaff();
  await requirePaymentAccess('legacyPayment', staff.email);
  return staff;
}

function failure(error: unknown) {
  const failure = error instanceof AppError ? error : new AppError('service_unavailable', 503);
  return NextResponse.json({ error: failure.code }, { status: failure.status, headers });
}

export async function GET(request: Request) {
  try {
    const staff = await authorizedStaff();
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'));
    if (!id.success) throw new AppError('invalid_request');
    const history = await paymentHistory(staff, id.data);
    return NextResponse.json(history, { headers });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const staff = await authorizedStaff();
    const parsed = change.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError('invalid_request');
    const input = parsed.data;
    if (!canAccessOffice(staff, input.office)) throw new AppError('access_denied', 403);
    if (!legacyPaymentActions(input).includes(input.action)) throw new AppError('payment_locked', 409);
    // paid_at and amount describe the confirmation snapshot, never a proposed replacement.
    const saved = await editLegacyPayment(staff, input, {
      action: 'payment_status',
      method: input.action,
      amount: input.amount,
      paidAt: input.paid_at,
    });
    const result: PaymentResult = {
      payment_status: input.action === 'refund' ? 'refunded' : 'paid',
      amount: saved.amount,
      paid_at: saved.paid_at,
      updated_at: saved.updated_at,
      completion: workspaceTiming({ ...saved, kind: 'formal', historical: true }, saved).completion,
    };
    return NextResponse.json(result, { headers });
  } catch (error) {
    return failure(error);
  }
}
