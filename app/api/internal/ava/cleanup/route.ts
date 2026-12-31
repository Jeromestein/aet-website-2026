import { timingSafeEqual } from 'node:crypto';
import { cleanAva } from '@/lib/ava-records';
import { avaDataProtectionEnabled } from '@/lib/ava-privacy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from('Bearer ' + secret);
  const token = Buffer.from(request.headers.get('authorization') ?? '');
  const respond = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!secret || secret.length < 16 || token.length !== expected.length || !timingSafeEqual(token, expected)) return respond(401);
  // Retention is independent of whether chat currently accepts requests.
  if (process.env.VERCEL_ENV !== 'production') return respond(404);
  if (!avaDataProtectionEnabled()) return respond(204);
  try {
    await cleanAva();
    return respond(204);
  } catch {
    return respond(503);
  }
}
