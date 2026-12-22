import 'server-only';
import type { TransactionSql } from 'postgres';
import { paymentOffice } from '../customer-status/payment';
import { currentZelleEnabled, instructions, zelleConfirmation, zelleRequest } from '../customer-status/zelle';
import { db, type Row } from '../preeval/db';
import { AppError, PREVIOUS_BASE_CENTS } from '../preeval/domain';
import { preEvaluationPaymentMode } from '../preeval/payment-mode';
import { canCheckout } from '../preeval/readiness';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { coreTable } from './connection';
import { sixTableMode } from './convergence-mode';
import { readConverged, publishConverged } from './converged-store';
import { applyConvergedCheckout, expireAssessmentCheckout } from './converged-payments';

function validateOrder(app: Row, expected: { expectedAmount: number; expectedOffice: string }) {
  if (app.primary_service !== 'pre-evaluation' || !paymentOffice(app.office) ||
      app.office !== expected.expectedOffice || (app.base_cents ?? PREVIOUS_BASE_CENTS) !== expected.expectedAmount ||
      !['unpaid','pending'].includes(app.payment_status) || ['cancelled','completed'].includes(app.status))
    throw new AppError('payment_changed', 409);
  return instructions('pre-evaluation-' + app.id, app.office, expected.expectedAmount, false);
}

// The application row lock serializes checkout creation, transfers and staff decisions.
// Check the raw attempts too, so an unknown account cannot silently permit a second payment.
async function outstanding(tx: TransactionSql, id: string) {
  return tx`select * from ${coreTable(tx, 'aet_payments')} where application_id=${id}
    and payment_status in ('creating','open','pending','paid','refunded','partially_refunded') for update`;
}

async function touch(tx: TransactionSql, id: string) {
  await tx`update ${coreTable(tx, 'aet_core_applications')} set version=version+1,updated_at=now() where id=${id}`;
}

export async function preEvaluationZelle(id: string, raw: unknown) {
  if (!sixTableMode(db()) || !currentZelleEnabled()) throw new AppError('payment_unavailable', 403);
  const parsed = zelleRequest.safeParse(raw);
  if (!parsed.success) throw new AppError('invalid_request');
  const input = parsed.data;
  const result = await db().begin(async tx => {
    const app = await readConverged(id, tx, true);
    if (!app) throw new AppError('not_found', 404);
    const details = validateOrder(app, input);
    if (app.transfer && input.action === 'reportZelle' && app.transfer.payment_id === input.memo &&
        input.memo === details.memo) return { reported: true };
    if (!canCheckout(app)) throw new AppError('assessment_not_ready', 409);
    const active = await outstanding(tx, id);
    if (active.length) {
      if (input.action !== 'switchToZelle' || active.length !== 1 || active[0].provider !== 'stripe' ||
          app.payment_status !== 'pending') throw new AppError('payment_locked', 409);
      const paid = await expireAssessmentCheckout(tx, id, true);
      if (paid) return { paid };
      if ((await outstanding(tx, id)).length) throw new AppError('payment_locked', 409);
    }
    if (input.action !== 'reportZelle') return { details };
    if (input.memo !== details.memo) throw new AppError('payment_changed', 409);
    await tx`insert into ${coreTable(tx, 'aet_payments')}
      (application_id,amount_cents,payment_status,provider,provider_mode,source,payment_id,payer_snapshot)
      values(${id},${input.expectedAmount},'pending','zelle',${preEvaluationPaymentMode()},'pre-evaluation',
        ${details.memo},${tx.json({office:app.office,reported:true})})`;
    await touch(tx, id);
    return { reported: true };
  });
  if (result.paid) {
    const session = result.paid;
    await applyConvergedCheckout(session, 'reconcile:' + session.id, 'checkout.reconciled');
    throw new AppError('already_paid', 409);
  }
  return result.details ?? { reported: true };
}

export async function reviewPreEvaluationZelle(id: string, raw: unknown, staff: StaffSession) {
  if (!sixTableMode(db())) throw new AppError('access_denied', 403);
  const parsed = zelleConfirmation.safeParse(raw);
  if (!parsed.success) throw new AppError('invalid_request');
  const input = parsed.data;
  const received = input.action === 'confirm';
  await db().begin(async tx => {
    const app = await readConverged(id, tx, true);
    if (!app || !canAccessOffice(staff, app.office)) throw new AppError('access_denied', 403);
    if (app.version !== input.version) throw new AppError('stale_version', 409);
    const details = validateOrder(app, input);
    const rows = await outstanding(tx, id);
    const receipt = rows[0];
    if (rows.length !== 1 || receipt.provider !== 'zelle' || receipt.source !== 'pre-evaluation' ||
        receipt.provider_mode !== preEvaluationPaymentMode() || receipt.payment_status !== 'pending' ||
        receipt.currency !== 'USD' || receipt.amount_cents !== input.expectedAmount ||
        receipt.payment_id !== input.memo || details.memo !== input.memo ||
        !receipt.payer_snapshot?.reported || receipt.payer_snapshot.office !== app.office)
      throw new AppError('payment_changed', 409);
    await tx`update ${coreTable(tx,'aet_payments')} set payment_status=${received ? 'paid' : 'failed'},
      paid_at=case when ${received} then now() else null end,updated_at=now(),
      payer_snapshot=payer_snapshot||${tx.json({reviewedBy:staff.email,decision:input.action})}::jsonb
      where id=${receipt.id}`;
    await touch(tx, id);
  });
  // The same locked publication guard used by Stripe also checks the current assessment.
  if (received) await publishConverged(id);
  return { ok: true };
}
