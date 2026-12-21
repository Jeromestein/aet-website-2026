import { NextResponse } from 'next/server';
import { z } from 'zod';
import { workspaceTiming } from '@/lib/crm/workspace-timing';
import { legacyPaymentActions, paymentActions, type PaymentResult } from '@/lib/crm/payment-status';
import { statusAccess } from '@/lib/crm/status-server';
import { sameOrigin } from '@/lib/preeval/auth';
import { db } from '@/lib/preeval/db';
import { AppError } from '@/lib/preeval/domain';
import { productionMode } from '@/lib/preeval/production';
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
  if (!productionMode() || (await statusAccess(true, false, false)).legacyPayment !== 'enabled')
    throw new AppError('legacy_read_only', 403);
  return staff;
}

function failure(error: unknown) {
  const code = (error as { code?: string })?.code;
  const failure =
    error instanceof AppError
      ? error
      : code === '42501'
        ? new AppError('access_denied', 403)
        : code === '40001'
          ? new AppError('stale_version', 409)
          : code === '23514'
            ? new AppError('payment_locked', 409)
            : new AppError('service_unavailable', 503);
  return NextResponse.json({ error: failure.code }, { status: failure.status, headers });
}

export async function GET(request: Request) {
  try {
    const staff = await authorizedStaff();
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'));
    if (!id.success) throw new AppError('invalid_request');
    const [{ history }] = await db()`select aet_crm.payment_history(${staff.id},${id.data}) as history`;
    if (history === null) throw new AppError('access_denied', 403);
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
    const [{ saved }] = await db()`select aet_crm.change_payment_status(
      ${staff.id},${input.id},${input.office},${input.status},${input.payment_status},
      ${input.updated_at}::text::timestamptz,${input.paid_at}::text::timestamptz,
      ${input.amount},${input.action}) as saved`;
    const result: PaymentResult = {
      payment_status: saved.payment_status,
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
