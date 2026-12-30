import 'server-only';
import { db, table } from '../preeval/db';
import { AppError } from '../preeval/domain';
import { coreTable } from './connection';
import { convergedPaymentState, formalPaymentScope, paymentScope } from './converged-payment-state';

export type ReconciliationSource = 'customer' | 'crm';

// Customer refresh also checks for refunds. A staff request must still have a
// pending balance and a pending Stripe session when the button is clicked.
export function checkoutFilter(source: ReconciliationSource, kind: 'formal' | 'preeval') {
  const sql = db();
  if (source === 'customer') return sql`p.payment_status in ('open','pending','paid','partially_refunded')`;
  const scope = kind === 'formal' ? formalPaymentScope(sql) : paymentScope(sql);
  return sql`p.payment_status in ('open','pending') and nullif(trim(p.checkout_session_id),'') is not null
    and exists (select 1 from ${coreTable(sql, 'aet_core_applications')} a
      where a.id=p.application_id and a.status<>'cancelled' and ${convergedPaymentState(sql, scope)}='pending'
      and not exists (select 1 from ${coreTable(sql, 'aet_payments')} p
        where p.application_id=a.id and ${scope} and p.provider='zelle' and p.payment_status='pending'))`;
}

// The original pilot payment tables contain Stripe sessions only.
export async function pilotCheckouts(id: string, kind: 'evaluation' | 'preeval', source: ReconciliationSource) {
  const sql = db();
  const filter = source === 'crm'
    ? sql`p.status='open' and nullif(trim(p.session_id),'') is not null
        and exists (select 1 from ${table(kind + '.applications')} a
          where a.id=p.application_id and a.status<>'cancelled' and a.payment_status='pending')`
    : sql`p.status in ('open','paid','partially_refunded')`;
  const rows = await sql`select p.session_id from ${table(kind + '.payments')} p
    where p.application_id=${id} and ${filter} order by p.created_at desc limit 3`;
  checkAttempts(source, rows.length);
  return rows;
}

export function checkAttempts(source: ReconciliationSource, count: number) {
  if (source === 'crm' && !count) throw new AppError('payment_changed', 409);
}
