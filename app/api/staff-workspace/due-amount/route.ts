import { NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { requireStaff } from '@/lib/staff/session';
import { requirePaymentAccess } from '@/lib/crm/payment-access';
import { dueAmountRequest, saveLegacyAmount } from '@/lib/crm/due-amount-server';

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const staff = await requireStaff();
    const parsed = dueAmountRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError('invalid_request');
    await requirePaymentAccess('legacyAmount', staff.email);
    return NextResponse.json(await saveLegacyAmount(parsed.data, staff), { headers });
  } catch (error) {
    const { code, status } = error instanceof AppError ? error : new AppError('service_unavailable', 503);
    return NextResponse.json({ error: code }, { status, headers });
  }
}
