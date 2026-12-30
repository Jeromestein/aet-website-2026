import 'server-only';
import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import type { ConnectedService } from './application/submission';
import { ga4Id } from './ga4';

const clientPattern = /^\d{1,20}\.\d{1,20}$/;
const sessionPattern = /^[1-9]\d{0,14}$/;

function apiSecret() {
  return process.env.VERCEL_ENV === 'production' && process.env.GA4_API_SECRET?.trim();
}

// Status has no Google tag. Use only the existing web stream's first-party
// identifiers at checkout, never a cookie from the webhook or staff verifier.
export async function checkoutAnalytics(live: boolean) {
  if (!live || !apiSecret()) return null;
  try {
    const jar = await cookies();
    const client = /^GA\d+\.\d+\.(.+)$/.exec(jar.get('_ga')?.value ?? '')?.[1];
    const stream = jar.get('_ga_' + ga4Id.slice(2))?.value ?? '';
    const session = /^GS1\.\d+\.(\d+)\./.exec(stream)?.[1] ??
      /^GS2\.\d+\.s(\d+)(?:\$|$)/.exec(stream)?.[1];
    if (!client || !clientPattern.test(client) || !session || !sessionPattern.test(session)) return null;
    return { ga4: { client, session } };
  } catch {
    return null;
  }
}

type Purchase = { paymentId: string; cents: number; analytics: unknown };

// Schedule only after commit. No network calls inside payment transactions.
export function schedulePurchase(service: ConnectedService, purchase: Purchase, live: boolean) {
  try {
    const secret = apiSecret();
    const { paymentId, cents, analytics } = purchase;
    if (!live || !secret || !paymentId || !Number.isSafeInteger(cents) || cents <= 0 ||
        !analytics || typeof analytics !== 'object' || !('client' in analytics) || !('session' in analytics)) return;
    const { client, session } = analytics;
    if (typeof client !== 'string' || !clientPattern.test(client) ||
        typeof session !== 'string' || !sessionPattern.test(session)) return;

    const value = cents / 100;
    const transaction = createHash('sha256').update('aet-ga4:' + paymentId).digest('hex');
    const body = JSON.stringify({
      client_id: client,
      events: [{ name: 'purchase', params: {
        currency: 'USD', value, transaction_id: transaction,
        session_id: Number(session), engagement_time_msec: 1,
        items: [{ item_id: service, item_name: service === 'evaluation' ? 'Credential Evaluation' : 'Pre-Evaluation',
          price: value, quantity: 1 }],
      } }],
    });
    after(async () => {
      try {
        const endpoint = new URL('https://www.google-analytics.com/mp/collect');
        endpoint.searchParams.set('measurement_id', ga4Id);
        endpoint.searchParams.set('api_secret', secret);
        const response = await fetch(endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
          cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000),
        });
        if (!response.ok) console.warn('GA4 purchase delivery rejected', response.status);
      } catch {
        // Never log the URL (contains the secret) or the payload.
        console.warn('GA4 purchase delivery failed');
      }
    });
  } catch {
    console.warn('GA4 purchase scheduling failed');
  }
}
