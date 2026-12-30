import { coreTable } from './connection';
import { productionMode } from '../preeval/production';
import { compact } from './compact-files';
import type { Sql, TransactionSql } from 'postgres';
type DB = Sql | TransactionSql;
/** A recorded synthetic exemption is not money received. Never infer it from zero price. */
export const testPaymentExemption = (sql:DB) => productionMode()?sql`false`:compact()?sql`exists(select 1 from ${coreTable(sql,'aet_service_detail')} x where x.application_id=a.id and x.service_type='pre-evaluation'
  and x.amount_cents=0 and x.details->'payment_exemption' @> '{"scope":"synthetic-test","confirmed":true}'::jsonb
  and not exists(select 1 from ${coreTable(sql,'aet_payments')} p where p.application_id=a.id))`:sql`exists(
  select 1 from ${coreTable(sql,'aet_service_detail')} x join ${coreTable(sql,'aet_audit')} e
    on e.id::text=x.details->'payment_exemption'->>'audit_id' and e.application_id=x.application_id
  join ${coreTable(sql,'aet_audit')} original on original.id::text=x.details->'payment_exemption'->>'source_audit_id'
    and original.application_id=x.application_id
  where x.application_id=a.id and x.service_type='pre-evaluation' and x.amount_cents=0
    and x.details->'payment_exemption'->>'scope'='synthetic-test'
    and e.actor='migration' and e.action='test.payment_exemption.confirmed'
    and original.actor='synthetic-e2e-test' and original.action='test.payment_fixture'
    and original.detail @> '{"synthetic":true,"noCharge":true}'::jsonb
    and not exists(select 1 from ${coreTable(sql,'aet_payments')} p where p.application_id=a.id))`;
// A reported transfer reserves the balance. Only the staff review transaction
// writes the confirmation and settlement time required for publication.
export function preEvaluationZelleScope(sql: DB) {
  return sql`p.source='pre-evaluation' and p.provider='zelle'
    and p.provider_mode=${productionMode() ? 'live' : 'test'} and p.currency='USD'
    and p.payment_id is not null and p.amount_cents>0
    and (p.payment_status='pending' or (p.payment_status='paid' and p.paid_at is not null
      and p.payer_snapshot->>'decision'='confirm' and nullif(p.payer_snapshot->>'reviewedBy','') is not null))`;
}
export function paymentScope(sql: DB) {
  const live = productionMode();
  if (!live && process.env.APPLICATION_CORE_MODE !== 'six-preview') return sql`p.source is distinct from 'formal-evaluation'`;
  return sql`((p.source is distinct from 'formal-evaluation' and p.provider='stripe'
    and p.provider_mode=${live ? 'live' : 'test'} and p.provider_account=${process.env.APPLICATION_CORE_PROVIDER_ACCOUNT || ''})
    or (${preEvaluationZelleScope(sql)}))`;
}
// Only formal orders can use Boston. Existing main-account orders remain visible
// even when their handling office changes. No API keys are needed for reads.
export function formalPaymentScope(sql: DB) {
  const main = process.env.APPLICATION_CORE_PROVIDER_ACCOUNT;
  const bos = process.env.APPLICATION_CORE_PROVIDER_ACCOUNT_BOS;
  const accounts = [main, bos].filter((account): account is string =>
    Boolean(account && /^acct_[a-zA-Z0-9_]+$/.test(account)));
  return sql`p.source='formal-evaluation' and p.provider_mode=${productionMode() ? 'live' : 'test'}
    and ((p.provider='stripe' and p.provider_account=any(${accounts}::text[]))
      or (p.provider='manual' and p.currency='USD' and p.payment_status='paid' and p.amount_cents>0
        and p.paid_at is not null and p.payer_snapshot->>'decision'='confirm'
        and nullif(p.payer_snapshot->>'reviewedBy','') is not null)
      or (p.provider='zelle' and p.currency='USD' and p.payment_id is not null and p.payment_status in ('pending','paid')))`;
}
// Completed charges take priority over an abandoned attempt for the same order.
export const recordedCheckoutTotal = (sql: DB, scope = paymentScope(sql)) => sql`(select p.amount_cents from ${coreTable(sql,'aet_payments')} p
  where p.application_id=a.id and ${scope} and p.payment_status in ('paid','refunded','partially_refunded','creating','open','pending','expired')
  order by case when p.payment_status in ('paid','refunded','partially_refunded') then 0
    when p.payment_status='expired' then 2 else 1 end, p.created_at desc nulls last,p.id limit 1)`;

export const convergedPaymentState = (sql:DB, scope = paymentScope(sql)) => sql`case
  when exists(select 1 from ${coreTable(sql,'aet_payments')} p where p.application_id=a.id and ${scope} and p.payment_status='refunded') then 'refunded'
  when exists(select 1 from ${coreTable(sql,'aet_payments')} p where p.application_id=a.id and ${scope} and p.payment_status='partially_refunded') then 'partially_refunded'
  when exists(select 1 from ${coreTable(sql,'aet_payments')} p where p.application_id=a.id and ${scope} and p.payment_status='paid') then 'paid'
  when exists(select 1 from ${coreTable(sql,'aet_payments')} p where p.application_id=a.id and ${scope} and p.payment_status in ('creating','open','pending')) then 'pending'
  when ${testPaymentExemption(sql)} then 'waived'
  else 'unpaid' end`;
export const convergedReleaseEligible = (state:string) => state==='paid'||state==='waived';
