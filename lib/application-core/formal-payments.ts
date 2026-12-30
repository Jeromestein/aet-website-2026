import { formalStatusPath, type ApplicationRecord } from '../evaluation-application/workflow';
import { coreTable } from './connection';
import 'server-only';
import { z } from 'zod';
import { manualReceipt } from '../crm/manual-payment';
import type Stripe from 'stripe';
import type { TransactionSql } from 'postgres';
import { db,type Row } from '../preeval/db';
import { configuration } from '../preeval/config';
import { AppError } from '../preeval/domain';
import {
  bosWebhookSecret, formalMerchant, merchantAccount, requireOpenOrExpired,
  savedMerchant, verifiedStripeClient, type Merchant,
} from './stripe-accounts';
import { paymentModeMatches, preEvaluationPaymentMode as mode } from '../preeval/payment-mode';
import { applicationRecipient } from '../preeval/recipients';
import { formalPaymentScope } from './converged-payment-state';
import { checkAttempts, checkoutFilter, type ReconciliationSource } from './stripe-reconciliation';
import { canRecordPayment, readFormal, touchFormal, queueFormalNotification, formalCore } from './formal-store';
import { zelleFields, currentZelleEnabled, instructions, zelleRequest, zelleConfirmation } from '../customer-status/zelle';
import { paymentOffice } from '../customer-status/payment';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { checkoutTotal, applicationLineItems } from '../application/checkout-pricing';
import { checkoutAnalytics, schedulePurchase } from '../ga4-purchase';
const intentId=(value:string|{id:string}|null)=>typeof value==='string'?value:value?.id;
const formalTag = () => mode() === 'live' ? 'aet-formal-2026-production' : 'aet-formal-2026-local';

async function recordRefund(tx:TransactionSql,p:Row,intent:string,amount:number) {
  const refunded=Math.max(p.refunded_cents,amount);
  const status=refunded>=p.amount_cents?'refunded':'partially_refunded';
  if(p.refunded_cents===refunded && p.payment_status===status && p.payment_intent_id===intent)return;
  await tx`update ${coreTable(tx,'aet_payments')} set payment_status=${status},payer_snapshot=payer_snapshot-'ga4',payment_intent_id=${intent},refunded_cents=${refunded},updated_at=now() where id=${p.id}`;
  await tx`update ${coreTable(tx,'aet_service_detail')} set result=case when result is null then null else
    jsonb_set(jsonb_set(result,'{status}','"draft"'::jsonb),'{released_at}','null'::jsonb) end,updated_at=now()
    where application_id=${p.application_id} and service_type='evaluation'`;
  const a=await readFormal(p.application_id,tx);
  if(a?.status==='completed')await touchFormal(tx,p.application_id,'reviewing');
}
function validateCharge(c:Stripe.Charge,intent:string,p:Row) {
  if(!paymentModeMatches(c) || intentId(c.payment_intent)!==intent || c.currency!=='usd' || c.amount!==p.amount_cents ||
    !Number.isSafeInteger(c.amount_refunded) || c.amount_refunded<0 || c.amount_refunded>p.amount_cents)throw new AppError('invalid_payment');
}
// Lock the application first. Search all merchants so that a pre-cutover
// Checkout cannot remain payable in parallel with a new Boston session.
async function outstandingPayment(tx: TransactionSql, id: string) {
  const [manual] = await tx`select id from ${coreTable(tx,'aet_payments')}
    where application_id=${id} and provider in ('zelle','manual') and provider_mode=${mode()}
      and source='formal-evaluation' and payment_status in ('pending','paid')`;
  if (manual) throw new AppError('payment_locked',409);
  const rows = await tx`select * from ${coreTable(tx,'aet_payments')}
    where application_id=${id} and provider='stripe' and provider_mode=${mode()}
      and source='formal-evaluation' and payment_status in
        ('creating','open','pending','paid','partially_refunded','refunded') for update`;
  if (!rows.length) return;
  const p = rows[0];
  if (rows.length !== 1 || !p.checkout_session_id || !['open','pending'].includes(p.payment_status))
    throw new AppError('payment_reconciliation_required', 409);
  const merchant = savedMerchant(p.provider_account);
  const stripe = await verifiedStripeClient(merchant);
  const session = await stripe.checkout.sessions.retrieve(p.checkout_session_id);
  validateSession(session, p);
  return { p, merchant, stripe, session };
}

function validateSession(s: Stripe.Checkout.Session, p: Row) {
  if (!paymentModeMatches(s) || s.id !== p.checkout_session_id || s.mode !== 'payment' ||
      s.metadata?.pilot !== formalTag() || s.metadata?.applicationId !== p.application_id ||
      s.client_reference_id !== p.application_id || s.currency !== 'usd' || s.amount_total !== p.amount_cents)
    throw new AppError('invalid_payment');
}

type OutstandingPayment = NonNullable<Awaited<ReturnType<typeof outstandingPayment>>>;
async function closeSession(tx: TransactionSql, {p, session, stripe}: OutstandingPayment) {
  if (requireOpenOrExpired(session) === 'open') {
    // If payment wins the race, Stripe rejects expiry. Do not issue another URL.
    const expired = await stripe.checkout.sessions.expire(session.id);
    validateSession(expired, p);
    if (requireOpenOrExpired(expired) !== 'expired')
      throw new AppError('payment_reconciliation_required', 409);
  }
  await tx`update ${coreTable(tx,'aet_payments')} set payment_status='expired',payer_snapshot=payer_snapshot-'ga4',updated_at=now() where id=${p.id}`;
}

export async function checkoutFormalCore(id: string, expected?: {office:string; amount:number; total:number}) {
  return db().begin(async tx => {
    const a = await readFormal(id, tx, true);
    if (expected && (a.status === 'completed' || a.office !== expected.office ||
        a.amount_cents !== expected.amount || (a.checkout_cents ?? checkoutTotal(a.amount_cents)) !== expected.total))
      throw new AppError('payment_changed',409);
    if (a.payment_status === 'waived') throw new AppError('payment_not_required', 409);
    if (a.status === 'cancelled') throw new AppError('application_cancelled', 409);
    if (['paid','partially_refunded','refunded'].includes(a.payment_status)) throw new AppError('already_paid', 409);
    if (!Number.isSafeInteger(a.amount_cents) || a.amount_cents <= 0) throw new AppError('quote_required', 409);

    const merchant = formalMerchant(a.office);
    const account = merchantAccount(merchant);
    if (merchant === 'bos') bosWebhookSecret();
    const existing = await outstandingPayment(tx, id);
    if (existing && requireOpenOrExpired(existing.session) === 'open' && existing.merchant === merchant) {
      if (expected && existing.p.amount_cents !== expected.total) throw new AppError('payment_changed',409);
      if (!existing.session.url) throw new AppError('invalid_payment');
      return existing.session.url;
    }
    // Verify the destination before expiring a Checkout on the original account.
    const stripe = existing?.merchant === merchant ? existing.stripe : await verifiedStripeClient(merchant);
    if (existing) await closeSession(tx, existing);
    const total = a.checkout_cents ?? checkoutTotal(a.amount_cents);
    const [p] = await tx`insert into ${coreTable(tx,'aet_payments')}
      (application_id,amount_cents,payment_status,provider,provider_account,provider_mode,source)
      values (${id},${total},'creating','stripe',${account},${mode()},'formal-evaluation') returning id`;
    const statusUrl = configuration().origin + formalStatusPath(a as ApplicationRecord);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', allowed_payment_method_types: ['card','alipay'],
      line_items: applicationLineItems('Formal Credential Evaluation', a.amount_cents, total),
      client_reference_id: id, customer_email: applicationRecipient(a.email),
      metadata: {applicationId:id, paymentType:'formal-evaluation', pilot:formalTag()},
      success_url: statusUrl + '&checkout=success', cancel_url: statusUrl + '&checkout=cancelled',
      expires_at: Math.floor(Date.now()/1000) + 1800,
    }, { idempotencyKey: 'formal-checkout-' + p.id });
    if (!paymentModeMatches(session) || !session.url || !session.id) throw new AppError('invalid_payment');
    const attribution = await checkoutAnalytics(session.livemode);
    await tx`update ${coreTable(tx,'aet_payments')} set checkout_session_id=${session.id},
      payer_snapshot=${attribution ? tx.json(attribution) : null},
      payment_status='open', updated_at=now() where id=${p.id}`;
    return session.url;
  });
}

export async function applyFormalCheckout(
  s: Stripe.Checkout.Session, eventId: string, eventType: string, merchant: Merchant = 'main',
  verifiedClient?: Stripe,
) {
  if(s.metadata?.pilot!==formalTag())return;
  if(!paymentModeMatches(s) || s.mode!=='payment')throw new AppError('invalid_payment');
  const id=s.metadata?.applicationId;if(!id)throw new AppError('invalid_payment');
  const purchase = await db().begin(async tx=>{
    const a=await readFormal(id,tx,true);
    const [p]=await tx`select * from ${coreTable(tx,'aet_payments')} where application_id=${id} and checkout_session_id=${s.id}
      and provider='stripe' and provider_account=${merchantAccount(merchant)} and provider_mode=${mode()} and source='formal-evaluation' for update`;
    if(!p)throw new AppError('unknown_payment',409);
    validateSession(s, p);
    if(p.amount_cents!==a.amount_cents && p.amount_cents!==checkoutTotal(a.amount_cents))throw new AppError('invalid_payment');
    let refunded=p.refunded_cents>0;const intent=intentId(s.payment_intent);
    // Reconcile provider state even for a repeated event: a paid Session can later be refunded.
    if(s.payment_status==='paid'){
      if(!intent || (p.payment_intent_id && p.payment_intent_id!==intent))throw new AppError('invalid_payment');
      const current=await (verifiedClient ?? await verifiedStripeClient(merchant)).paymentIntents.retrieve(intent,{expand:['latest_charge']});
      if(current.id!==intent || !paymentModeMatches(current) || current.status!=='succeeded' || current.currency!=='usd' || current.amount!==p.amount_cents || !current.latest_charge || typeof current.latest_charge==='string')throw new AppError('invalid_payment');
      validateCharge(current.latest_charge,intent,p);
      refunded=refunded||current.latest_charge.amount_refunded>0;
      if(refunded)await recordRefund(tx,p,intent,current.latest_charge.amount_refunded);
    }
    if(refunded)return;
    // The application/payment locks serialize simultaneous deliveries. Only an
    // effective state change updates timestamps or writes business audit history.
    let changed: Row[]=[];
    if(s.payment_status==='paid' && !['refunded','partially_refunded'].includes(p.payment_status))
      changed=await tx`update ${coreTable(tx,'aet_payments')} set payment_status='paid',payer_snapshot=payer_snapshot-'ga4',payment_intent_id=${intent!},paid_at=coalesce(paid_at,now()),updated_at=now() where id=${p.id}
        and (payment_status is distinct from 'paid' or payment_intent_id is distinct from ${intent!} or paid_at is null) returning id`;
    else if((s.status==='expired'||eventType==='checkout.session.async_payment_failed')&&!['paid','refunded','partially_refunded'].includes(p.payment_status))
      changed=await tx`update ${coreTable(tx,'aet_payments')} set payment_status='expired',payer_snapshot=payer_snapshot-'ga4',updated_at=now() where id=${p.id}
        and payment_status is distinct from 'expired' returning id`;
    if(changed.length){await touchFormal(tx,id);if(s.payment_status==='paid')await queueFormalNotification(tx,id,'payment','payment:'+p.id,{payment_id:p.id});}
    if (changed.length && s.payment_status === 'paid' && p.payment_status !== 'paid' && !p.paid_at)
      return { paymentId: p.id, cents: p.amount_cents, analytics: p.payer_snapshot?.ga4 };
  });
  if (purchase) schedulePurchase('evaluation', purchase, s.livemode);
  return id;
}
export async function refundFormalCore(event:Stripe.Event, merchant: Merchant = 'main') {
  const c=event.data.object as Stripe.Charge,intent=intentId(c.payment_intent);
  if(!intent)throw new AppError('unresolved_refund',409);
  let [p]=await db()`select * from ${coreTable(db(),'aet_payments')} where payment_intent_id=${intent} and provider='stripe' and provider_account=${merchantAccount(merchant)} and provider_mode=${mode()}`;
  if (p && p.source !== 'formal-evaluation') return;
  if(!p){
    const sessions=await (await verifiedStripeClient(merchant)).checkout.sessions.list({payment_intent:intent,limit:2});
    if(sessions.has_more||sessions.data.length!==1)throw new AppError('unresolved_refund',409);
    const s=sessions.data[0];
    if(!paymentModeMatches(s)||intentId(s.payment_intent)!==intent)throw new AppError('invalid_payment');
    if(s.metadata?.pilot!==formalTag())return;
    if(!s.metadata.applicationId || s.client_reference_id!==s.metadata.applicationId || s.mode!=='payment' || s.currency!==c.currency || s.amount_total!==c.amount)throw new AppError('invalid_payment');
    [p]=await db()`select * from ${coreTable(db(),'aet_payments')} where application_id=${s.metadata.applicationId} and checkout_session_id=${s.id} and provider='stripe' and provider_account=${merchantAccount(merchant)} and provider_mode=${mode()} and source='formal-evaluation'`;
    if(!p)throw new AppError('unresolved_refund',409);
  }
  await db().begin(async tx=>{
    await readFormal(p.application_id,tx,true);
    const [locked]=await tx`select * from ${coreTable(tx,'aet_payments')} where id=${p.id} for update`;
    if(locked.payment_intent_id && locked.payment_intent_id!==intent)throw new AppError('invalid_payment');
    validateCharge(c,intent,locked);if(!c.amount_refunded)throw new AppError('invalid_payment');
    await recordRefund(tx,locked,intent,c.amount_refunded);
  });
}
export async function reconcileFormalCore(id: string, source: ReconciliationSource = 'customer') {
  const sql = db();
  const rows = await sql`select checkout_session_id, provider_account from ${coreTable(sql,'aet_payments')} p
    where application_id=${id} and p.provider='stripe' and ${formalPaymentScope(sql)}
      and ${checkoutFilter(source, 'formal')} order by created_at desc limit 3`;
  checkAttempts(source, rows.length);
  for (const p of rows) {
    const merchant = savedMerchant(p.provider_account);
    const stripe = await verifiedStripeClient(merchant);
    const session = await stripe.checkout.sessions.retrieve(p.checkout_session_id);
    if (session.id !== p.checkout_session_id || session.metadata?.applicationId !== id ||
        session.metadata?.pilot !== formalTag()) throw new AppError('invalid_payment');
    await applyFormalCheckout(session, `reconcile:${session.id}:${session.status}:${session.payment_status}`,
      'checkout.reconciled', merchant, stripe);
  }
}

export async function cancelFormalCore(id: string, actor: string, check?: (row: Row) => void) {
  const paid = await db().begin(async tx => {
    const a = await readFormal(id,tx,true);
    check?.(a);
    if (['paid','partially_refunded','refunded'].includes(a.payment_status))
      throw new AppError('contact_for_cancellation',409);
    if (a.status === 'cancelled') return;
    const existing = await outstandingPayment(tx, id);
    if (existing?.session.payment_status === 'paid') return existing;
    if (existing) await closeSession(tx, existing);
    await touchFormal(tx,id,'cancelled');
  });
  if (paid) {
    await applyFormalCheckout(paid.session, `cancel-check:${paid.session.id}`, 'checkout.reconciled', paid.merchant, paid.stripe);
    throw new AppError('contact_for_cancellation',409);
  }
}

function validateTransferOrder(a: Row, request: { expectedAmount: number; expectedOffice: string }) {
  if (
    ['completed', 'cancelled'].includes(a.status) ||
    !['unpaid', 'pending'].includes(a.payment_status) ||
    !paymentOffice(a.office) ||
    a.office !== request.expectedOffice ||
    a.amount_cents !== request.expectedAmount
  )
    throw new AppError('payment_changed', 409);
  return instructions(a.id, a.office, a.amount_cents, false);
}

async function transferReceipt(tx: TransactionSql, id: string) {
  const [row] = await tx`select * from ${coreTable(tx, 'aet_payments')}
    where application_id=${id} and provider='zelle' and provider_mode=${mode()}
      and source='formal-evaluation' and payment_status in ('paid','pending') for update`;
  return row;
}

async function reserveTransfer(tx: TransactionSql, a: Row, memo: string, reported: boolean) {
  const [p] = await tx`insert into ${coreTable(tx, 'aet_payments')}
    (application_id,amount_cents,payment_status,provider,provider_mode,source,payment_id,payer_snapshot)
    values(${a.id},${a.amount_cents},'pending','zelle',${mode()},'formal-evaluation',${memo},
      ${tx.json({ office: a.office, reported })}) returning *`;
  return p;
}

// A customer can report a transfer. Only the staff route can record money received.
export async function formalZelle(id: string, raw: unknown) {
  if (!formalCore() || !currentZelleEnabled()) throw new AppError('payment_unavailable', 403);
  const input = zelleRequest.parse(raw);
  const result = await db().begin(async (tx) => {
    const a = await readFormal(id, tx, true);
    const details = validateTransferOrder(a, input);
    const prior = await transferReceipt(tx, id);
    if (prior) {
      if (
        input.action === 'reportZelle' &&
        input.memo === prior.payment_id &&
        prior.payment_status === 'pending'
      )
        return { reported: true };
      throw new AppError('payment_locked', 409);
    }
    const existing = await outstandingPayment(tx, id);
    if (existing) {
      if (input.action !== 'switchToZelle') throw new AppError('payment_locked', 409);
      if (existing.session.payment_status === 'paid') return { paid: existing };
      await closeSession(tx, existing);
    }
    if (input.action !== 'reportZelle') return { details };
    if (details.memo !== input.memo) throw new AppError('payment_changed', 409);
    await reserveTransfer(tx, a, details.memo, true);
    await touchFormal(tx, id);
    return { reported: true };
  });
  if (result.paid) {
    const { session, merchant, stripe } = result.paid;
    await applyFormalCheckout(session, 'reconcile:' + session.id, 'checkout.reconciled', merchant, stripe);
    throw new AppError('already_paid', 409);
  }
  return result.details ?? { reported: true };
}

const paymentConfirmation = z.strictObject({
  ...zelleFields,
  version: z.number().int(),
  receipt: manualReceipt,
});

export async function recordFormalPayment(id: string, raw: unknown, staff: StaffSession) {
  if (!formalCore()) throw new AppError('access_denied', 403);
  const input = paymentConfirmation.parse(raw);
  return db().begin(async tx => {
    const a = await readFormal(id, tx, true);
    if (!canAccessOffice(staff, a.office)) throw new AppError('access_denied', 403);
    if (a.version !== input.version) throw new AppError('stale_version', 409);
    if (!canRecordPayment(a) || a.office !== input.expectedOffice || a.amount_cents !== input.expectedAmount)
      throw new AppError('payment_changed', 409);
    // Check every merchant, including accounts no longer configured for reads.
    const [existing] = await tx`select id from ${coreTable(tx,'aet_payments')}
      where application_id=${id} and source='formal-evaluation' and provider_mode=${mode()}
        and payment_status not in ('failed','expired') limit 1`;
    if (existing) throw new AppError('payment_locked', 409);
    const [payment] = await tx`insert into ${coreTable(tx,'aet_payments')}
      (application_id, amount_cents, payment_status, provider, provider_mode, source, paid_at, payer_snapshot)
      values (${id}, ${a.amount_cents}, 'paid', 'manual', ${mode()}, 'formal-evaluation', now(),
        ${tx.json({ office: a.office, reviewedBy: staff.email, decision: 'confirm', manualReceipt: input.receipt })})
      returning id`;
    await touchFormal(tx, id);
    await queueFormalNotification(tx, id, 'payment', 'payment:' + payment.id, { payment_id: payment.id });
    return { ok: true };
  });
}

export async function reviewFormalZelle(id: string, raw: unknown, staff: StaffSession) {
  if (!formalCore()) throw new AppError('access_denied', 403);
  const input = zelleConfirmation.extend({ receipt: manualReceipt.optional() }).parse(raw);
  return db().begin(async (tx) => {
    const a = await readFormal(id, tx, true);
    if (!canAccessOffice(staff, a.office)) throw new AppError('access_denied', 403);
    if (a.version !== input.version) throw new AppError('stale_version', 409);
    const { memo } = validateTransferOrder(a, input);
    if (memo !== input.memo) throw new AppError('payment_changed', 409);
    let p = await transferReceipt(tx, id);
    if (!p) {
      if (!currentZelleEnabled() || input.action !== 'confirm' || (await outstandingPayment(tx, id)))
        throw new AppError('payment_locked', 409);
      p = await reserveTransfer(tx, a, memo, false);
    }
    if (
      p.payment_status !== 'pending' ||
      p.currency !== 'USD' ||
      p.payment_id !== memo ||
      p.amount_cents !== a.amount_cents ||
      p.payer_snapshot.office !== a.office
    )
      throw new AppError('payment_changed', 409);
    const received = input.action === 'confirm';
    await tx`update ${coreTable(tx, 'aet_payments')} set payment_status=${received ? 'paid' : 'failed'},
      paid_at=case when ${received} then now() else null end,updated_at=now(),
      payer_snapshot=payer_snapshot||${tx.json({ reviewedBy: staff.email, decision: input.action, ...(received && input.receipt && { manualReceipt: input.receipt }) })}::jsonb
      where id=${p.id}`;
    await touchFormal(tx, id);
    if (received) await queueFormalNotification(tx, id, 'payment', 'payment:' + p.id, { payment_id: p.id });
    return { ok: true };
  });
}
