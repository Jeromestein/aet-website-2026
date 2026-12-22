import { NextResponse } from 'next/server';
import { applicationUnavailableResponse } from '@/lib/application-release';
import { readRequestBody } from '@/lib/application-core/request-body';
import { legacyAction, runLegacyAction } from '@/lib/customer-status/legacy-checkout';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { productionMode } from '@/lib/preeval/production';

export const runtime = 'nodejs';
const reply = (body: object, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  });

// The six-table runtime has no rate-limit table. Bound repeated provider
// requests per worker in addition to the database's single-checkout rule.
const attempts = new Map<string, { until: number; count: number }>();
function checkAttempts(id: string) {
  const now = Date.now();
  const entry = attempts.get(id);
  if (entry && entry.until > now) {
    if (++entry.count > 20) throw new AppError('too_many_requests', 429);
    return;
  }
  if (attempts.size >= 2000) {
    const oldest = attempts.keys().next().value;
    if (oldest) attempts.delete(oldest);
  }
  attempts.set(id, { until: now + 60000, count: 1 });
}

export async function POST(request: Request) {
  const unavailable = applicationUnavailableResponse();
  if (unavailable) return unavailable;
  try {
    sameOrigin(request);
    if (!productionMode() || new URL(request.url).search || process.env.STATUS_LEGACY_PAYMENTS !== 'true')
      throw new AppError('legacy_read_only', 403);
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
      throw new AppError('invalid_request', 415);
    const raw = await readRequestBody(request, 512);
    let value: unknown;
    try {
      value = JSON.parse(raw.toString());
    } catch {
      throw new AppError('invalid_request');
    }
    const parsed = legacyAction.safeParse(value);
    if (!parsed.success) throw new AppError('invalid_request');
    checkAttempts(request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || parsed.data.applicationId);
    return reply(await runLegacyAction(parsed.data));
  } catch (error) {
    return error instanceof AppError
      ? reply({ error: error.code }, error.status)
      : reply({ error: 'service_unavailable' }, 503);
  }
}
