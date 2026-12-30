import 'server-only';
import type Stripe from 'stripe';
import type { TransactionSql } from 'postgres';
import { z } from 'zod';
import { applicationLineItems, checkoutTotal } from '@/lib/application/checkout-pricing';
import { compact } from '@/lib/application-core/compact-files';
import {
  bosWebhookSecret,
  formalMerchant,
  merchantAccount,
  savedMerchant,
  verifiedStripeClient,
  type Merchant,
} from '@/lib/application-core/stripe-accounts';
import { db, type Row } from '@/lib/preeval/db';
import { AppError, locales } from '@/lib/preeval/domain';
import { preEvaluationPaymentMode, preEvaluationWebhookSecret } from '@/lib/preeval/payment-mode';
import { productionMode, productionOrigin } from '@/lib/preeval/production';
import { instructions, memoSchema, zelleFields } from './zelle';
import { checkoutLifetime, legacyBalance, legacyPaymentSource, type LegacyPaymentState } from './payment';

const changed = () => new AppError('payment_changed', 409);
const invalid = () => new AppError('invalid_payment', 409);
const active = ['creating', 'open', 'pending'];
const settled = ['paid', 'partially_refunded', 'refunded'];
const applicationId = z.string().toLowerCase().pipe(z.uuid());

export const legacyAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('reconcile'), applicationId }).strict(),
  z.strictObject({
    action: z.literal('reportZelle'),
    applicationId,
    locale: z.enum(locales),
    ...zelleFields,
    memo: memoSchema,
  }),
  z
    .object({
      action: z.enum(['stripe', 'zelle', 'switchToZelle']),
      applicationId,
      locale: z.enum(locales),
      expectedAmount: z.number().int().positive(),
      expectedOffice: z.string().max(64),
    })
    .strict(),
]);
type Start = Exclude<z.infer<typeof legacyAction>, { action: 'reconcile' }>;

function liveRuntime() {
  return productionMode() && compact() && preEvaluationPaymentMode() === 'live';
}

async function findReceipt(
  id: string,
  sql: TransactionSql | ReturnType<typeof db> = db(),
): Promise<Row | undefined> {
  const [p] = await sql`select * from aet.aet_payments where source='legacy-formal-status'
    and application_id is null and payer_snapshot->>'legacyId'=${id}
    and payment_status in ('creating','open','pending','paid','partially_refunded','refunded')`;
  return p;
}

export async function legacyPaymentState(
  id: string,
  order?: { amount: number | null; office: string | null },
): Promise<LegacyPaymentState | undefined> {
  const enabled = process.env.STATUS_LEGACY_PAYMENTS === 'true';
  try {
    if (!enabled && !productionMode()) return;
    if (!liveRuntime()) return 'unavailable';
    const existing = await findReceipt(id);
    if (existing) {
      if (existing.provider === 'zelle' && existing.payment_status === 'pending') {
        if (
          order &&
          (order.office !== existing.payer_snapshot.office || order.amount !== existing.amount_cents)
        )
          return 'review';
        return 'reported';
      }
      if (active.includes(existing.payment_status)) return enabled ? 'active' : 'unavailable';
      if (existing.notes) return 'review';
      return existing.payment_status === 'partially_refunded' ? 'partial' : 'settled';
    }
    if (!enabled) return;
    const [access] = await db()`select
      has_function_privilege('aet_status_payment.lock_case(uuid)','EXECUTE') and
      has_function_privilege('aet_status_payment.apply_receipt(text)','EXECUTE') as ready`;
    return access.ready ? 'ready' : 'unavailable';
  } catch {
    // An uninstalled checkout must not make the underlying status unavailable.
    return 'unavailable';
  }
}

// The legacy "settled" state also covers refunds. Only show a matching Stripe receipt.
export async function legacyLinkPaid(id: string, office: string, amount: number) {
  if (!liveRuntime()) return false;
  const receipt = await findReceipt(id);
  if (!receipt || receipt.payment_status !== 'paid' || receipt.notes || receipt.provider !== 'stripe')
    return false;
  checkReceipt(receipt, formalMerchant(office));
  return receipt.payer_snapshot.office === office && receipt.payer_snapshot.base === amount;
}

export async function checkBalance(tx: TransactionSql, input: Start) {
  const [row] = await tx`select * from aet_status_payment.lock_case(${input.applicationId})`;
  const balance =
    row &&
    legacyBalance(
      {
        office: row.office,
        status: row.status,
        payment: row.payment,
        amount: Number(row.cents),
        submitted: row.submitted?.toISOString() ?? '',
      },
      Date.now(),
    );
  if (
    !balance ||
    balance.office !== input.expectedOffice ||
    balance.amount !== input.expectedAmount ||
    (input.action !== 'stripe' && row.payment !== 'pending')
  )
    throw changed();
  return balance;
}

function checkReceipt(p: Row, merchant: Merchant) {
  if (
    !p ||
    p.source !== legacyPaymentSource ||
    p.application_id !== null ||
    p.provider !== 'stripe' ||
    p.provider_mode !== 'live' ||
    p.currency !== 'USD' ||
    p.provider_account !== merchantAccount(merchant) ||
    formalMerchant(p.payer_snapshot.office) !== merchant ||
    p.amount_cents !== checkoutTotal(p.payer_snapshot.base)
  )
    throw invalid();
}

function validateSession(p: Row, s: Stripe.Checkout.Session) {
  if (
    !s.livemode ||
    s.mode !== 'payment' ||
    s.currency !== 'usd' ||
    s.amount_total !== p.amount_cents ||
    !s.id.startsWith('cs_live_') ||
    (p.checkout_session_id && p.checkout_session_id !== s.id) ||
    s.metadata?.source !== legacyPaymentSource ||
    s.metadata.receipt !== p.id ||
    s.metadata.legacy_id !== p.payer_snapshot.legacyId
  )
    throw invalid();
}

const reference = (value: { id: string } | string | null) => (typeof value === 'string' ? value : value?.id);

// Use the provider's latest charge, including any refund that raced a delayed
// completion. Never trust a return URL, the browser, or event delivery order.
async function synchronize(p: Row, session: Stripe.Checkout.Session, stripe: Stripe, refund?: Stripe.Charge) {
  validateSession(p, session);
  const intent = reference(session.payment_intent);
  if (session.payment_status !== 'paid') {
    if (refund) throw invalid();
    if (session.status === 'expired') {
      await db()`update aet.aet_payments set payment_status='expired', updated_at=now()
        where id=${p.id} and payment_status in ('creating','open','pending')`;
    }
    return;
  }
  if (session.status !== 'complete' || !intent || (p.payment_intent_id && p.payment_intent_id !== intent))
    throw invalid();
  const pi = await stripe.paymentIntents.retrieve(intent, { expand: ['latest_charge'] });
  const c = pi.latest_charge;
  if (
    pi.id !== intent ||
    !pi.livemode ||
    pi.status !== 'succeeded' ||
    pi.amount !== p.amount_cents ||
    pi.amount_received !== p.amount_cents ||
    pi.currency !== 'usd' ||
    pi.metadata.receipt !== p.id ||
    pi.metadata.source !== legacyPaymentSource ||
    pi.metadata.legacy_id !== p.payer_snapshot.legacyId ||
    !c ||
    typeof c === 'string' ||
    !c.paid ||
    !c.captured ||
    c.amount_captured !== p.amount_cents ||
    !c.livemode ||
    reference(c.payment_intent) !== intent ||
    c.currency !== 'usd' ||
    c.amount !== p.amount_cents ||
    !Number.isSafeInteger(c.amount_refunded) ||
    c.amount_refunded < 0 ||
    c.amount_refunded > c.amount ||
    (refund &&
      (refund.id !== c.id ||
        reference(refund.payment_intent) !== intent ||
        refund.amount_refunded <= 0 ||
        refund.amount_refunded > c.amount_refunded))
  )
    throw invalid();

  await db().begin(async (tx) => {
    const [locked] = await tx`select * from aet.aet_payments where id=${p.id} for update`;
    validateSession(locked, session);
    if (locked.payment_intent_id && locked.payment_intent_id !== intent) throw invalid();
    const refunded = Math.max(locked.refunded_cents, c.amount_refunded);
    const state = refunded === c.amount ? 'refunded' : refunded ? 'partially_refunded' : 'paid';
    if (
      locked.payment_status === state &&
      locked.refunded_cents === refunded &&
      locked.payment_intent_id === intent
    )
      return;
    await tx`update aet.aet_payments set payment_status=${state}, refunded_cents=${refunded},
      checkout_session_id=${session.id}, payment_intent_id=${intent},
      paid_at=coalesce(paid_at,to_timestamp(${c.created})), updated_at=now() where id=${p.id}`;
    const [result] = await tx`select aet_status_payment.apply_receipt(${p.id}) as applied`;
    if (!result.applied) {
      // Preserve the receipt even if the legacy office changed the order in flight.
      await tx`update aet.aet_payments set notes='Legacy payment requires office review' where id=${p.id}`;
    }
  });
}

async function reconcile(id: string) {
  const p = await findReceipt(id);
  if (!p || p.provider !== 'stripe' || !p.checkout_session_id || settled.includes(p.payment_status)) return;
  const merchant = savedMerchant(p.provider_account);
  checkReceipt(p, merchant);
  const stripe = await verifiedStripeClient(merchant);
  await synchronize(p, await stripe.checkout.sessions.retrieve(p.checkout_session_id), stripe);
}

async function closeOpenSession(id: string) {
  const receipt = await findReceipt(id);
  if (receipt?.payment_status === 'creating' && !receipt.checkout_session_id) {
    // The URL is never returned until attachment succeeds. A concurrent
    // attachment and this cancellation cannot both win the conditional update.
    const [cancelled] = await db()`update aet.aet_payments set payment_status='expired', updated_at=now()
      where id=${receipt.id} and payment_status='creating' and checkout_session_id is null returning id`;
    if (!cancelled) throw changed();
    return;
  }
  if (!receipt || receipt.payment_status !== 'open' || !receipt.checkout_session_id) throw changed();
  const merchant = savedMerchant(receipt.provider_account);
  checkReceipt(receipt, merchant);
  const stripe = await verifiedStripeClient(merchant);
  let session = await stripe.checkout.sessions.retrieve(receipt.checkout_session_id);
  validateSession(receipt, session);
  if (session.status === 'open' && session.payment_status === 'unpaid') {
    session = await stripe.checkout.sessions.expire(session.id);
  }
  await synchronize(receipt, session, stripe);
  if (session.status !== 'expired' || session.payment_status !== 'unpaid') throw changed();
}

export async function runLegacyAction(input: z.infer<typeof legacyAction>) {
  if (!liveRuntime() || process.env.STATUS_LEGACY_PAYMENTS !== 'true')
    throw new AppError('legacy_read_only', 403);
  if (input.action === 'reconcile') {
    await reconcile(input.applicationId);
    return { ok: true };
  }
  const id = input.applicationId;
  let client: Stripe | undefined;
  if (input.action === 'stripe') {
    const balance = await db().begin((tx) => checkBalance(tx, input));
    client = await verifiedStripeClient(formalMerchant(balance.office));
  }
  if (input.action === 'switchToZelle') {
    await db().begin((tx) => checkBalance(tx, input));
    await closeOpenSession(id);
  }
  // Commit the reservation before creating Checkout. A retry after a lost
  // response uses the same receipt, parameters and provider idempotency key.
  const p = await db().begin(async (tx) => {
    const { office, amount, deadline } = await checkBalance(tx, input);
    let existing = await findReceipt(id, tx);
    // A creation retry must use exactly the original parameters. Once that
    // expiry is too near for Stripe, release only an undelivered reservation.
    if (
      existing?.payment_status === 'creating' &&
      !existing.checkout_session_id &&
      existing.payer_snapshot.expires * 1000 <= Date.now() + 1800000
    ) {
      const [released] = await tx`update aet.aet_payments set payment_status='expired',updated_at=now()
        where id=${existing.id} and payment_status='creating' and checkout_session_id is null returning id`;
      if (!released) throw changed();
      existing = undefined;
    }
    if (existing) {
      if (existing.provider === 'zelle') {
        if (
          input.action === 'reportZelle' &&
          existing.payment_status === 'pending' &&
          input.memo === existing.payment_id &&
          amount === existing.amount_cents &&
          office === existing.payer_snapshot.office
        )
          return null;
        throw changed();
      }
      if (
        input.action !== 'stripe' ||
        !active.includes(existing.payment_status) ||
        existing.payer_snapshot.base !== amount ||
        existing.payer_snapshot.office !== office ||
        existing.payer_snapshot.deadline !== deadline
      )
        throw changed();
      return existing;
    }
    if (input.action === 'reportZelle') {
      const { memo } = instructions(id, office, amount, true);
      if (input.memo !== memo) throw changed();
      const snapshot = { legacyId: id, office, base: amount, deadline, reported: true };
      await tx`insert into aet.aet_payments
        (provider,provider_mode,source,amount_cents,payment_status,payment_id,payer_snapshot)
        values ('zelle','live','legacy-formal-status',${amount},'pending',${memo},${tx.json(snapshot)})`;
      return null;
    }
    if (input.action !== 'stripe') return null;
    const merchant = formalMerchant(office);
    const account = merchantAccount(merchant);
    if (merchant === 'bos') bosWebhookSecret();
    else preEvaluationWebhookSecret();
    const expires = Math.floor(Date.now() / 1000) + checkoutLifetime;
    const total = checkoutTotal(amount);
    if (total < 50 || expires * 1000 > deadline) throw changed();
    const snapshot = {
      legacyId: id,
      base: amount,
      office,
      deadline,
      expires,
      locale: input.locale,
      origin: productionOrigin(),
    };
    const [created] = await tx`insert into aet.aet_payments
      (provider, provider_account, provider_mode, source, amount_cents, payment_status, payer_snapshot)
      values ('stripe',${account},'live','legacy-formal-status',${total},'creating',${tx.json(snapshot)}) returning *`;
    return created;
  });
  if (!p) {
    if (input.action === 'reportZelle') return { reported: true };
    return instructions(id, input.expectedOffice, input.expectedAmount, true);
  }
  const merchant = formalMerchant(p.payer_snapshot.office);
  checkReceipt(p, merchant);
  if (!client) throw invalid();
  const stripe = client;
  const data = p.payer_snapshot;
  const statusUrl =
    data.origin + (data.locale === 'en' ? '' : '/' + data.locale) + '/status?applicationId=' + id;
  // The old portal consumes client_reference_id and metadata.applicationId.
  // Use a separate receipt namespace so only this signed handler owns settlement.
  const metadata = { source: legacyPaymentSource, receipt: p.id, legacy_id: id };
  const session = p.checkout_session_id
    ? await stripe.checkout.sessions.retrieve(p.checkout_session_id)
    : await stripe.checkout.sessions.create(
        {
          mode: 'payment',
          allowed_payment_method_types: ['card'],
          locale: data.locale,
          line_items: applicationLineItems('Formal Credential Evaluation', data.base, p.amount_cents),
          metadata,
          payment_intent_data: { metadata },
          expires_at: data.expires,
          success_url: statusUrl + '&checkout=success#status-payment',
          cancel_url: statusUrl + '&checkout=cancelled#status-payment',
        },
        { idempotencyKey: 'legacy-status-' + p.id },
      );
  validateSession(p, session);
  if (session.status !== 'open' || session.payment_status !== 'unpaid' || !session.url) {
    await synchronize(p, session, stripe);
    throw changed();
  }
  const url = new URL(session.url);
  if (url.origin !== 'https://checkout.stripe.com' || url.username || url.password) throw invalid();
  const [attached] =
    await db()`update aet.aet_payments set checkout_session_id=${session.id},payment_status='open',updated_at=now()
    where id=${p.id} and payment_status in ('creating','open')
    and (checkout_session_id is null or checkout_session_id=${session.id}) returning id`;
  if (!attached) throw changed();
  await db().begin((tx) => checkBalance(tx, input));
  return { url: url.href };
}

// Called only after the existing main/BOS route has authenticated the raw event.
export async function handleLegacyPaymentEvent(event: Stripe.Event, merchant: Merchant) {
  const refund = event.type === 'charge.refunded';
  if (
    !refund &&
    ![
      'checkout.session.completed',
      'checkout.session.expired',
      'checkout.session.async_payment_succeeded',
      'checkout.session.async_payment_failed',
    ].includes(event.type)
  )
    return false;
  const object = event.data.object as Stripe.Charge | Stripe.Checkout.Session;
  let receiptId = object.metadata?.source === legacyPaymentSource ? object.metadata.receipt : null;
  // Charges may lack metadata. Resolve a known intent only in its own account.
  if (!receiptId && refund && event.livemode && liveRuntime()) {
    const intent = reference((object as Stripe.Charge).payment_intent);
    if (intent) {
      const [match] = await db()`select id from aet.aet_payments where payment_intent_id=${intent}
        and source='legacy-formal-status' and provider='stripe' and provider_mode='live'
        and provider_account=${merchantAccount(merchant)}`;
      receiptId = match?.id;
    }
  }
  if (!receiptId) return false;
  // Keep processing existing receipts even after disabling new checkout creation.
  if (
    !liveRuntime() ||
    !event.livemode ||
    !object.livemode ||
    (event.account && event.account !== merchantAccount(merchant))
  )
    throw invalid();
  const [p] = await db()`select * from aet.aet_payments where id=${receiptId}`;
  checkReceipt(p, merchant);
  const stripe = await verifiedStripeClient(merchant);
  const sessionId = refund ? p.checkout_session_id : object.id;
  if (!sessionId) throw invalid();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.id !== sessionId) throw invalid();
  await synchronize(p, session, stripe, refund ? (object as Stripe.Charge) : undefined);
  return true;
}
