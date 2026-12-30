import { handleStandaloneEvent } from '@/lib/crm/standalone-checkout';
import { after, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { applicationUnavailableResponse } from '@/lib/application-release';
import { readRequestBody } from '@/lib/application-core/request-body';
import { bosWebhookSecret, merchantAccount } from '@/lib/application-core/stripe-accounts';
import { handleStripeEvent } from '@/lib/evaluation-application/payments';
import { handleLegacyPaymentEvent } from '@/lib/customer-status/legacy-checkout';
import { flushFormalEmails } from '@/lib/evaluation-application/email';
import { AppError } from '@/lib/preeval/domain';

export const runtime = 'nodejs';

const reply = (data: object, status: number) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const unavailable = applicationUnavailableResponse();
  if (unavailable) return unavailable;
  try {
    const signature = request.headers.get('stripe-signature');
    if (!signature) throw new AppError('invalid_signature');
    const secret = bosWebhookSecret();
    const account = merchantAccount('bos');
    const raw = await readRequestBody(request, 1024 * 1024);
    let event: Stripe.Event;
    try {
      event = Stripe.webhooks.constructEvent(raw, signature, secret);
    } catch {
      throw new AppError('invalid_signature');
    }
    // Own-account events generally omit account. The signed endpoint binds the merchant.
    if (event.account && event.account !== account) throw new AppError('invalid_payment');
    if (await handleStandaloneEvent(event, 'bos') || await handleLegacyPaymentEvent(event, 'bos')) return reply({ received: true }, 200);
    const id = await handleStripeEvent(event, 'bos');
    if (id) after(() => flushFormalEmails(undefined, id));
    return reply({ received: true }, 200);
  } catch (error) {
    if (error instanceof AppError) return reply({ error: error.code }, error.status);
    return reply({ error: 'service_unavailable' }, 503);
  }
}
