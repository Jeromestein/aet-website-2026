import { applicationUnavailableResponse } from '@/lib/application-release';
import { redeemLink } from '@/lib/crm/payment-link-server';
import { sameOrigin } from '@/lib/preeval/auth';
import { configuration } from '@/lib/preeval/config';

export async function POST(request: Request) {
  const unavailable = applicationUnavailableResponse();
  if (unavailable) return unavailable;
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  try {
    sameOrigin(request);
  } catch {
    return new Response(null, { status: 403, headers });
  }
  const token = new URLSearchParams(await request.text()).get('token') ?? '';
  if (!/^[0-9a-f]{48}$/.test(token)) return new Response(null, { status: 400, headers });
  const location = await redeemLink(token).catch(() => configuration().origin + '/pay/' + token + '?retry=1');
  return new Response(null, { status: 303, headers: { ...headers, location } });
}
