import { coreTable } from './connection';
import { checkAttempts, checkoutFilter, type ReconciliationSource } from './stripe-reconciliation';
import { sixTableMode } from './convergence-mode';
import 'server-only';
import { paymentStateOnlyMode } from './convergence-mode';
import type Stripe from 'stripe';
import type { TransactionSql } from 'postgres';
import { db,type Row } from '../preeval/db';
import { configuration } from '../preeval/config';
import { AppError,PREVIOUS_BASE_CENTS,resultPath,type Language } from '../preeval/domain';
import { verifiedPreEvaluationStripeClient, requireOpenOrExpired } from './stripe-accounts';
import { applicationRecipient } from '../preeval/recipients';
import { preEvaluationPaymentMode, preEvaluationPaymentTag, paymentModeMatches } from '../preeval/payment-mode';
import { readConverged,providerAccount,publishConverged,setStatus } from './converged-store';
import { checkoutTotal, applicationLineItems } from '../application/checkout-pricing';
import { checkoutAnalytics, schedulePurchase } from '../ga4-purchase';
import { canCheckout } from '../preeval/readiness';
const intentId=(value:string|{id:string}|null)=>typeof value==='string'?value:value?.id;
const client=verifiedPreEvaluationStripeClient;
const mode=preEvaluationPaymentMode;
const account=()=>providerAccount();
async function recordRefund(tx:TransactionSql,p:Row,intent:string,amount:number) {
  const refunded=Math.max(p.refunded_cents,amount);
  const status=refunded>=p.amount_cents?'refunded':'partially_refunded';
  if(p.refunded_cents===refunded && p.payment_status===status && p.payment_intent_id===intent)return;
  await tx`update ${coreTable(tx,'aet_payments')} set payment_status=${status},payer_snapshot=payer_snapshot-'ga4',payment_intent_id=${intent},refunded_cents=${refunded},updated_at=now() where id=${p.id}`;
  await tx`update ${coreTable(tx,'aet_service_detail')} set details=details-'previous_release',result=case when result is null then null else
    jsonb_set(jsonb_set(result,'{status}','"draft"'::jsonb),'{released_at}','null'::jsonb) end,updated_at=now()
    where application_id=${p.application_id} and service_type='pre-evaluation'`;
  const a=await readConverged(p.application_id,tx);
  if(a?.status==='completed')await setStatus(tx,p.application_id,'processing');
  if(!sixTableMode(db())) await tx`insert into ${coreTable(tx,'aet_audit')}(application_id,actor,action) values (${p.application_id},'stripe',${status})`;
}
function validateCharge(c:Stripe.Charge,intent:string,p:Row) {
  if(!paymentModeMatches(c) || intentId(c.payment_intent)!==intent || c.currency!=='usd' || c.amount!==p.amount_cents ||
    !Number.isSafeInteger(c.amount_refunded) || c.amount_refunded<0 || c.amount_refunded>p.amount_cents)throw new AppError('invalid_payment');
}
export async function checkoutConverged(id:string, locale?: Language, expected?: {office:string; amount:number; total:number}) {
  return db().begin(async tx=>{
    const a=await readConverged(id,tx,true);if(!a)throw new AppError('not_found',404);
    if(a.payment_status==='waived')throw new AppError('payment_not_required',409);
    if(a.status==='cancelled')throw new AppError('application_cancelled',409);
    if(['paid','partially_refunded','refunded'].includes(a.payment_status))throw new AppError('already_paid',409);
    if(a.transfer)throw new AppError('payment_locked',409);
    if(!canCheckout(a))throw new AppError('assessment_not_ready',409);
    const base = a.base_cents ?? PREVIOUS_BASE_CENTS;
    const total = a.checkout_cents ?? checkoutTotal(base);
    if (expected && (a.office !== expected.office || base !== expected.amount || total !== expected.total))
      throw new AppError('payment_changed',409);
    if (base <= 0 || total < base) throw new AppError('quote_required',409);
    const attempts=await tx`select * from ${coreTable(tx,'aet_payments')} where application_id=${id}
      and payment_status in ('creating','open','pending') and provider='stripe'
      and provider_account=${account()} and provider_mode=${mode()} and source is distinct from 'formal-evaluation' for update`;
    let [p]=attempts;
    if(attempts.length>1 || (p && p.payment_status!=='creating' && !p.checkout_session_id))
      throw new AppError('payment_reconciliation_required',409);
    if (expected && p && p.amount_cents !== expected.total) throw new AppError('payment_changed',409);
    if(p?.checkout_session_id){
      const old=await (await client()).checkout.sessions.retrieve(p.checkout_session_id);
      if(!paymentModeMatches(old) || old.metadata?.applicationId!==id || old.metadata?.pilot!==preEvaluationPaymentTag() || old.amount_total!==p.amount_cents)throw new AppError('invalid_payment');
      if(requireOpenOrExpired(old)==='open')return old.url!;
      await tx`update ${coreTable(tx,'aet_payments')} set payment_status='expired',payer_snapshot=payer_snapshot-'ga4',updated_at=now() where id=${p.id}`;p=undefined!;
    }
    if(!p)[p]=await tx`insert into ${coreTable(tx,'aet_payments')}(application_id,amount_cents,payment_status,provider,provider_account,provider_mode,source)
      values (${id},${total},'creating','stripe',${account()},${mode()},'pre-evaluation') returning *`;
    const session=await (await client()).checkout.sessions.create({mode:'payment',allowed_payment_method_types:['card','alipay'],
      line_items:applicationLineItems('Degree Equivalency Service', base, p.amount_cents),
      client_reference_id:id,customer_email:applicationRecipient(a.email),
      metadata:{applicationId:id,paymentType:'degree-equivalency',pilot:preEvaluationPaymentTag()},
      success_url:configuration().origin+resultPath(locale ?? a.locale,id)+'&checkout=success',cancel_url:configuration().origin+resultPath(locale ?? a.locale,id)+'&checkout=cancelled',
      expires_at:Math.floor(Date.now()/1000)+1800},{idempotencyKey:'preeval-checkout-'+p.id});
    if(!paymentModeMatches(session) || !session.url)throw new AppError('invalid_payment');
    const attribution = await checkoutAnalytics(session.livemode);
    await tx`update ${coreTable(tx,'aet_payments')} set checkout_session_id=${session.id},
      payer_snapshot=${attribution ? tx.json({ ...p.payer_snapshot, ...attribution }) : tx`payer_snapshot`},
      payment_status='open',updated_at=now() where id=${p.id}`;
    return session.url!;
  });
}
export async function applyConvergedCheckout(s:Stripe.Checkout.Session,eventId:string,eventType:string) {
  if(!paymentModeMatches(s))throw new AppError('invalid_payment');
  if(s.metadata?.pilot!==preEvaluationPaymentTag())return;
  const id=s.metadata?.applicationId;if(!id)throw new AppError('invalid_payment');
  const purchase = await db().begin(async tx=>{
    if (!await readConverged(id,tx,true)) throw new AppError('unknown_payment',409);
    const [p]=await tx`select * from ${coreTable(tx,'aet_payments')} where application_id=${id} and checkout_session_id=${s.id}
      and provider='stripe' and provider_account=${account()} and provider_mode=${mode()} and source is distinct from 'formal-evaluation' for update`;
    if(!p)throw new AppError('unknown_payment',409);
    if(s.client_reference_id!==id || s.currency!=='usd' || s.amount_total!==p.amount_cents)throw new AppError('invalid_payment');
    let refunded=p.refunded_cents>0;const intent=intentId(s.payment_intent);
    // Reconcile provider state even for a repeated event: a paid Session can later be refunded.
    if(s.payment_status==='paid'){
      if(!intent || (p.payment_intent_id && p.payment_intent_id!==intent))throw new AppError('invalid_payment');
      const current=await (await client()).paymentIntents.retrieve(intent,{expand:['latest_charge']});
      if(current.id!==intent || !paymentModeMatches(current) || current.status!=='succeeded' || current.currency!=='usd' || current.amount!==p.amount_cents || !current.latest_charge || typeof current.latest_charge==='string')throw new AppError('invalid_payment');
      validateCharge(current.latest_charge,intent,p);
      refunded=refunded||current.latest_charge.amount_refunded>0;
      if(refunded)await recordRefund(tx,p,intent,current.latest_charge.amount_refunded);
    }
    const stateOnly=paymentStateOnlyMode(db());
    if(!stateOnly){
      const events=await tx`insert into ${coreTable(tx,'aet_payment_events')}(id,type) values (${account()+':'+mode()+':'+eventId},${eventType}) on conflict do nothing returning id`;
      if(!events.length)return;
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
        and (${!stateOnly} or payment_status is distinct from 'expired') returning id`;
    if(!stateOnly||changed.length)
      if(!sixTableMode(db())) await tx`insert into ${coreTable(tx,'aet_audit')}(application_id,actor,action,detail) values (${id},'stripe',${eventType},${tx.json({session:s.id})})`;
    if (changed.length && s.payment_status === 'paid' && p.payment_status !== 'paid' && !p.paid_at)
      return { paymentId: p.id, cents: p.amount_cents, analytics: p.payer_snapshot?.ga4 };
  });
  if (purchase) schedulePurchase('pre-evaluation', purchase, s.livemode);
  // Payment may already be committed while publication previously failed.
  // A repeated callback must still resume the existing release/notification path.
  await publishConverged(id);
}
export async function refundConverged(event:Stripe.Event) {
  const c=event.data.object as Stripe.Charge,intent=intentId(c.payment_intent);
  if(!intent)throw new AppError('unresolved_refund',409);
  let [p]=await db()`select * from ${coreTable(db(),'aet_payments')} where payment_intent_id=${intent} and provider='stripe' and provider_account=${account()} and provider_mode=${mode()}`;
  // The shared main webhook also dispatches this event to the formal handler.
  if (p?.source === 'formal-evaluation' || p?.source === 'legacy-formal-status') return;
  if(!p){
    const sessions=await (await client()).checkout.sessions.list({payment_intent:intent,limit:2});
    if(sessions.has_more||sessions.data.length!==1)throw new AppError('unresolved_refund',409);
    const s=sessions.data[0];
    if(!paymentModeMatches(s)||intentId(s.payment_intent)!==intent)throw new AppError('invalid_payment');
    if(s.metadata?.pilot!==preEvaluationPaymentTag())return;
    if(!s.metadata.applicationId || s.client_reference_id!==s.metadata.applicationId || s.mode!=='payment' || s.currency!==c.currency || s.amount_total!==c.amount)throw new AppError('invalid_payment');
    [p]=await db()`select * from ${coreTable(db(),'aet_payments')} where application_id=${s.metadata.applicationId} and checkout_session_id=${s.id}
      and provider='stripe' and provider_account=${account()} and provider_mode=${mode()} and source is distinct from 'formal-evaluation'`;
    if(!p)throw new AppError('unresolved_refund',409);
  }
  await db().begin(async tx=>{
    await readConverged(p.application_id,tx,true);
    const [locked]=await tx`select * from ${coreTable(tx,'aet_payments')} where id=${p.id} for update`;
    if(locked.payment_intent_id && locked.payment_intent_id!==intent)throw new AppError('invalid_payment');
    validateCharge(c,intent,locked);if(!c.amount_refunded)throw new AppError('invalid_payment');
    if(!paymentStateOnlyMode(db()) && !(await tx`insert into ${coreTable(tx,'aet_payment_events')}(id,type) values (${account()+':'+mode()+':'+event.id},${event.type}) on conflict do nothing returning id`).length)return;
    await recordRefund(tx,locked,intent,c.amount_refunded);
  });
}
export async function reconcileConverged(id:string, source: ReconciliationSource = 'customer') {
  const rows=await db()`select checkout_session_id from ${coreTable(db(),'aet_payments')} p where application_id=${id}
    and provider='stripe' and provider_account=${account()} and provider_mode=${mode()} and source is distinct from 'formal-evaluation'
    and ${checkoutFilter(source, 'preeval')} order by created_at desc limit 3`;
  checkAttempts(source, rows.length);
  for(const p of rows){const s=await (await client()).checkout.sessions.retrieve(p.checkout_session_id);await applyConvergedCheckout(s,`reconcile:${s.id}:${s.status}:${s.payment_status}`,'checkout.reconciled');}
}
// The caller holds the application lock. A superseded assessment cannot keep
// a usable Checkout URL in a second tab.
export async function expireAssessmentCheckout(tx:TransactionSql,id:string,verifySwitch=false) {
    for(const p of await tx`select * from ${coreTable(tx,'aet_payments')} where application_id=${id}
        and provider='stripe' and provider_account=${account()} and provider_mode=${mode()} and source is distinct from 'formal-evaluation'
        and payment_status in ('open','pending')`){
      if(!p.checkout_session_id)throw new AppError('payment_reconciliation_required',409);
      const s=await (await client()).checkout.sessions.retrieve(p.checkout_session_id);
      if(!paymentModeMatches(s) || s.metadata?.applicationId!==id || s.metadata?.pilot!==preEvaluationPaymentTag())throw new AppError('invalid_payment');
      if(verifySwitch && (s.id!==p.checkout_session_id || s.client_reference_id!==id ||
          s.amount_total!==p.amount_cents || s.currency!=='usd' || s.mode!=='payment'))
        throw new AppError('invalid_payment',409);
      if(s.payment_status==='paid')return s;
      if(requireOpenOrExpired(s)==='open'){
        const expired = await (await client()).checkout.sessions.expire(s.id);
        if(verifySwitch && (expired.id!==s.id || expired.status!=='expired' || expired.payment_status!=='unpaid' || !paymentModeMatches(expired)))
          throw new AppError('payment_reconciliation_required',409);
      }
      await tx`update ${coreTable(tx,'aet_payments')} set payment_status='expired',payer_snapshot=payer_snapshot-'ga4',updated_at=now() where id=${p.id}`;
    }
    return null;
}
export async function cancelConverged(id:string,actor:string) {
  const paid=await db().begin(async tx=>{
    const a=await readConverged(id,tx,true);if(!a)throw new AppError('not_found',404);
    if(a.transfer || ['paid','partially_refunded'].includes(a.payment_status))throw new AppError('contact_for_cancellation',409);
    if(a.status==='cancelled')return null;
    const settled=await expireAssessmentCheckout(tx,id);
    if(settled)return settled;
    await setStatus(tx,id,'cancelled');await tx`update ${coreTable(tx,'aet_ai_runs')} set lease=null,locked_at=null,state='superseded' where application_id=${id} and current`;
    if(!sixTableMode(db())) await tx`insert into ${coreTable(tx,'aet_audit')}(application_id,actor,action) values (${id},${actor},'application.cancelled')`;return null;
  });
  if(paid){await applyConvergedCheckout(paid,`cancel-check:${paid.id}`,'checkout.reconciled');throw new AppError('contact_for_cancellation',409);}
}
