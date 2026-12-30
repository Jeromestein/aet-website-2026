import { NextResponse } from 'next/server';
import { applicationUnavailableResponse } from '@/lib/application-release';
import { issueLink, linkInput } from '@/lib/crm/payment-link-server';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { requireStaff } from '@/lib/staff/session';

const headers = { 'Cache-Control': 'private, no-store' };
export async function POST(request: Request) {
  const unavailable = applicationUnavailableResponse();
  if (unavailable) return unavailable;
  try {
    sameOrigin(request);
    const staff = await requireStaff();
    const input = linkInput.safeParse(await request.json().catch(() => null));
    if (!input.success) throw new AppError('invalid_request');
    return NextResponse.json(await issueLink(staff, input.data), { headers });
  } catch (error) {
    const failure = error instanceof AppError ? error : new AppError('links_unavailable', 503);
    return NextResponse.json({ error: failure.code }, { status: failure.status, headers });
  }
}
