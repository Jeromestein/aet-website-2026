import { NextResponse } from 'next/server';
import { requireIntakePreview } from '@/lib/application/intake-server';
import { liveEnabled } from '@/lib/crm/live-db';
import { saveStatus, statusAccess, statusRequest } from '@/lib/crm/status-server';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { productionMode } from '@/lib/preeval/production';
import { requireStaff } from '@/lib/staff/session';
import { requireCrmTestAccess } from '@/lib/crm/test-access';

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const staff = await requireStaff();
    const parsed = statusRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError('invalid_request');
    const input = parsed.data;
    const production = productionMode();
    const live = !production && liveEnabled() && !input.preview;
    if (!production && !live) requireCrmTestAccess(staff.email);
    if (input.preview) {
      if (production) throw new AppError('access_denied', 403);
      requireIntakePreview();
    }
    const access = await statusAccess(production, live, input.preview);
    return NextResponse.json(await saveStatus(input, staff, access), { headers });
  } catch (error) {
    const { code, status } = error instanceof AppError ? error : new AppError('service_unavailable', 503);
    return NextResponse.json({ error: code }, { status, headers });
  }
}
