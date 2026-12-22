import { NextResponse } from 'next/server';
import { z } from 'zod';
import { historySections } from '@/lib/crm/history-section';
import { paymentPreview } from '@/lib/crm/payment-preview';
import { requireCrmTestAccess } from '@/lib/crm/test-access';
import { serviceDetails } from '@/lib/crm/detail-presentation';
import { db } from '@/lib/preeval/db';
import { legacyAssessment } from '@/lib/preeval/legacy-assessment';
import { AppError } from '@/lib/preeval/domain';
import { productionMode } from '@/lib/preeval/production';
import { canAccessOffice, requireStaff } from '@/lib/staff/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};
const query = z
  .object({
    source: z.literal('legacy'),
    kind: z.enum(['formal', 'preeval', 'external']),
    id: z.uuid(),
    section: z.enum(historySections),
    office: z.string().max(100),
    updated_at: z.union([z.literal(''), z.iso.datetime({ offset: true })]),
  })
  .strict();

export async function GET(request: Request) {
  try {
    const production = productionMode();
    if (!production && !paymentPreview()) throw new AppError('not_found', 404);
    const staff = await requireStaff();
    if (!production) requireCrmTestAccess(staff.email);
    const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new AppError('invalid_request', 400);
    const { kind, id, section, office, updated_at } = parsed.data;
    if (kind === 'external' && section === 'education') throw new AppError('invalid_request', 400);
    if (!canAccessOffice(staff, office || null)) throw new AppError('access_denied', 403);
    if (!production) {
      if (kind !== 'formal') throw new AppError('not_found', 404);
      const row = await db().begin(async (tx) => {
        await tx`select set_config('aet.payment_offices', ${JSON.stringify(staff.offices)}, true)`;
        const [fixture] = await tx`select email, payment_id, timing, updated_at from aet_preview_payment.feed
          where id=${id} and office=${office}`;
        return fixture;
      });
      if (!row) throw new AppError('access_denied', 403);
      if (row.updated_at.getTime() !== Date.parse(updated_at)) throw new AppError('stale_version', 409);
      const details = {
        payment: { payment_id: row.payment_id, paid_at: row.timing.paid_at },
        overview: { email: row.email },
        service: { details: serviceDetails(row.timing.service_type) },
        education: { educations: [] },
      };
      return NextResponse.json(details[section], { headers });
    }

    // Membership, the actual office, current-record precedence and the
    // row version are verified again inside this single read-only statement.
    const [{ detail }] = await db()`select aet.crm_history_section(
      ${staff.id},${kind},${id},${section},${office || null},${updated_at || null}::text::timestamptz) as detail`;
    if (!detail) throw new AppError('access_denied', 403);
    if (kind === 'preeval' && Array.isArray(detail.results)) {
      detail.results = detail.results.flatMap((entry: { school?: string }) => {
        const result = legacyAssessment(entry);
        return result ? [{ ...result, school: entry.school }] : [];
      });
    }
    const result = section === 'service' && kind === 'formal' ? { details: serviceDetails(detail) } : detail;
    return NextResponse.json(result, { headers });
  } catch (error) {
    if (error instanceof AppError)
      return NextResponse.json({ error: error.code }, { status: error.status, headers });
    const code = (error as { code?: string })?.code;
    const [reason, status] =
      code === '42501'
        ? (['access_denied', 403] as const)
        : code === '40001'
          ? (['stale_version', 409] as const)
          : code === '42883'
            ? (['history_unavailable', 503] as const)
            : (['service_unavailable', 503] as const);
    return NextResponse.json({ error: reason }, { status, headers });
  }
}
