import { NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { productionMode } from '@/lib/preeval/production';
import { requireStaff } from '@/lib/staff/session';
import { statusAccess } from '@/lib/crm/status-server';
import { dueAmountRequest, saveLegacyAmount } from '@/lib/crm/due-amount-server';

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const staff = await requireStaff();
    const parsed = dueAmountRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError('invalid_request');
    if (!productionMode() || (await statusAccess(true, false, false)).legacyAmount !== 'enabled')
      throw new AppError('legacy_read_only', 403);
    return NextResponse.json(await saveLegacyAmount(parsed.data, staff), { headers });
  } catch (error) {
    const { code, status } = error instanceof AppError ? error : new AppError('service_unavailable', 503);
    return NextResponse.json({ error: code }, { status, headers });
  }
}
