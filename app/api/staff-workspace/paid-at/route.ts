import { NextResponse } from 'next/server';
import { z } from 'zod';
import { completionFor } from '@/lib/crm/completion';
import { canEditLegacyPaidAt, type PaidAtResult } from '@/lib/crm/paid-at';
import { statusAccess } from '@/lib/crm/status-server';
import { sameOrigin } from '@/lib/preeval/auth';
import { db } from '@/lib/preeval/db';
import { AppError } from '@/lib/preeval/domain';
import { productionMode } from '@/lib/preeval/production';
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
    if (!productionMode() || (await statusAccess(true, false, false)).legacyPaidAt !== 'enabled')
      throw new AppError('legacy_read_only', 403);
    if (!canEditLegacyPaidAt(input)) throw new AppError('paid_at_locked', 409);
    const next = input.action === 'clear' ? null : input.paid_at;
    // Bind ISO text first so the driver preserves PostgreSQL microseconds on legacy timestamps.
    const [{ saved }] = await db()`select aet_crm.change_paid_at(
      ${staff.id},${input.id},${input.office},${input.status},${input.payment_status},
      ${input.updated_at}::text::timestamptz,${input.previous}::text::timestamptz,${next}::text::timestamptz) as saved`;
    const result: PaidAtResult = {
      paid_at: saved.paid_at,
      updated_at: saved.updated_at,
      completion: completionFor('formal', saved),
    };
    return NextResponse.json(result, { headers });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const failure =
      error instanceof AppError
        ? error
        : code === '42501'
          ? new AppError('access_denied', 403)
          : code === '40001'
            ? new AppError('stale_version', 409)
            : code === '23514'
              ? new AppError('paid_at_locked', 409)
              : new AppError('service_unavailable', 503);
    return NextResponse.json({ error: failure.code }, { status: failure.status, headers });
  }
}
