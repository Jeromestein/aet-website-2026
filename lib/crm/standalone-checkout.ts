import 'server-only';
import type Stripe from 'stripe';
import { applicationLineItems } from '../application/checkout-pricing';
import {
  formalMerchant,
  merchantAccount,
  verifiedStripeClient,
  type Merchant,
} from '../application-core/stripe-accounts';
import { db } from '../preeval/db';
import { configuration } from '../preeval/config';
import { AppError } from '../preeval/domain';
import { paymentModeMatches } from '../preeval/payment-mode';
import type { LinkQuote } from './payment-link';

const source = 'aet-crm-standalone';
export const linkTable = () =>
  db()(configuration().production ? 'aet_links.requests' : 'aet_preview_links.requests');
const invalid = () => new AppError('invalid_payment', 409);

export async function standaloneCheckout(id: string, quote: LinkQuote, token: string) {
  const merchant = formalMerchant(quote.office);
  const stripe = await verifiedStripeClient(merchant);
  return db().begin(async (tx) => {
    const [row] = await tx`select * from ${linkTable()} where id=${id} and expires_at > now()
      and paid_at is null and quote->>'target' is null for update`;
    if (!row || row.account !== merchantAccount(merchant)) throw invalid();
    const { origin, production } = configuration();
    const back = origin + '/pay/' + token;
    const metadata = { source, request_id: id, office: quote.office };
    // A single Checkout per request. Retry a lost creation response with the same key.
    const session = row.session_id
      ? await stripe.checkout.sessions.retrieve(row.session_id)
      : await stripe.checkout.sessions.create(
          {
            mode: 'payment',
            allowed_payment_method_types: ['card', 'alipay'],
            line_items: applicationLineItems(
              (production ? '' : '[Test] ') + quote.description,
              quote.amount,
              quote.total,
            ),
            metadata,
            payment_intent_data: { metadata },
            success_url: back + '?return=1',
            cancel_url: back,
          },
          { idempotencyKey: 'crm-standalone-' + id },
        );
    if (
      !paymentModeMatches(session) ||
      session.metadata?.request_id !== id ||
      session.amount_total !== quote.total ||
      session.currency !== 'usd' ||
      session.payment_status !== 'unpaid' ||
      session.status !== 'open' ||
      !session.url
    )
      throw invalid();
    if (!row.session_id) await tx`update ${linkTable()} set session_id=${session.id} where id=${id}`;
    return session.url;
  });
}

// Called only after signature and endpoint-account verification.
export async function handleStandaloneEvent(event: Stripe.Event, merchant: Merchant) {
  if (
    event.type !== 'checkout.session.completed' &&
    event.type !== 'checkout.session.async_payment_succeeded'
  )
    return false;
  const session = event.data.object;
  if (session.metadata?.source !== source) return false;
  if (session.payment_status === 'unpaid') return true;
  const intent =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (
    !paymentModeMatches(session) ||
    session.payment_status !== 'paid' ||
    !intent ||
    session.mode !== 'payment' ||
    session.currency !== 'usd' ||
    !session.metadata.request_id ||
    !session.amount_total
  )
    throw invalid();
  const [saved] =
    await db()`update ${linkTable()} set intent_id=${intent},paid_at=coalesce(paid_at, to_timestamp(${event.created}))
    where id=${session.metadata.request_id} and account=${merchantAccount(merchant)} and session_id=${session.id}
      and quote->>'target' is null and (quote->>'total')::int=${session.amount_total}
      and (intent_id is null or intent_id=${intent}) returning id`;
  if (!saved) throw invalid();
  return true;
}
