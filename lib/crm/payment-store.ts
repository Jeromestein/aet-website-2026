import 'server-only';
import { randomUUID } from 'node:crypto';
import type { TransactionSql } from 'postgres';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { paymentSchema } from './payment-preview';
import { db } from '../preeval/db';
import { AppError } from '../preeval/domain';
import { canEditLegacyAmount } from './due-amount';
import { canEditLegacyPaidAt } from './paid-at';
import { legacyPaymentActions, type PaymentAction, type PaymentEvent } from './payment-status';

type Snapshot = {
  id: string;
  office: string | null;
  status: string;
  payment_status: string;
  updated_at: string;
};

type LockedPayment = Snapshot & {
  samePaidAt: boolean;
  paid_at: string | null;
  amountMatches: boolean;
  timeMatches: boolean;
  versionMatches: boolean;
};

type Edit =
  | { action: 'due_amount'; previous: number | null; amount: number | null }
  | { action: 'paid_at'; previous: string | null; paidAt: string | null }
  | { action: 'payment_status'; method: PaymentAction; amount: number | null; paidAt: string | null };

function paymentFailure(error: unknown, action?: Edit['action']): never {
  if (error instanceof AppError) throw error;
  const code = (error as { code?: string })?.code;
  if (code === '42501' || code === '44000') throw new AppError('access_denied', 403);
  if (code === '40001') throw new AppError('stale_version', 409);
  if (code === '23514' && action) {
    const locked = { due_amount: 'quote_locked', paid_at: 'paid_at_locked', payment_status: 'payment_locked' };
    throw new AppError(locked[action], 409);
  }
  throw error;
}

// These settings exist only inside this transaction, including on a pooled connection.
// The database views recheck active membership, the stored office and current-case precedence.
async function bindCase(tx: TransactionSql, staff: StaffSession, id: string) {
  const schema = paymentSchema();
  if (schema === 'aet_preview_payment') {
    // Test fixtures use the offices verified by requireStaff without reading or locking the live staff table.
    await tx`select set_config('aet.payment_offices', ${JSON.stringify(staff.offices)}, true)`;
  }
  await tx`select set_config('aet.payment_staff', ${staff.id}, true), set_config('aet.payment_case', ${id}, true)`;
  return schema;
}

async function lockPayment(tx: TransactionSql, staff: StaffSession, input: Snapshot, edit: Edit) {
  const schema = await bindCase(tx, staff, input.id);
  const [member] = await tx<{ email: string }[]>`select email from ${tx(schema)}.member`;
  if (!member) throw new AppError('access_denied', 403);

  // A manual receipt or refund confirms both fields. Other edits confirm just their own field.
  const amount = edit.action === 'due_amount' ? edit.previous : edit.action === 'payment_status' ? edit.amount : null;
  const paidAt = edit.action === 'paid_at' ? edit.previous : edit.action === 'payment_status' ? edit.paidAt : null;
  const nextPaidAt = edit.action === 'paid_at' ? edit.paidAt : null;
  // Match the UI's millisecond record version but retain all six digits of Paid At.
  const [row] = await tx<LockedPayment[]>`
    select id, office, status, coalesce(payment_status, 'unknown') as payment_status,
      to_jsonb(updated_at) as updated_at, to_jsonb(paid_at) as paid_at,
      date_trunc('milliseconds', updated_at) = date_trunc('milliseconds', ${input.updated_at}::text::timestamptz) as "versionMatches",
      due_amount * 100 is not distinct from ${amount}::integer as "amountMatches",
      paid_at is not distinct from ${nextPaidAt}::text::timestamptz as "samePaidAt",
      paid_at is not distinct from ${paidAt}::text::timestamptz as "timeMatches"
    from ${tx(schema)}.cases where id = ${input.id} for update`;
  if (!row || !canAccessOffice(staff, row.office)) throw new AppError('access_denied', 403);
  if (
    row.office !== input.office ||
    row.status !== input.status ||
    row.payment_status !== input.payment_status ||
    !row.versionMatches ||
    (edit.action !== 'paid_at' && !row.amountMatches) ||
    (edit.action !== 'due_amount' && !row.timeMatches)
  )
    throw new AppError('stale_version', 409);
  return { ...row, actor: member.email, schema };
}

type Saved = Snapshot & {
  amount: number | null;
  paid_at: string | null;
  email: string;
  first_name: string;
  last_name: string;
  service_type: Record<string, unknown> | null;
};

// Re-evaluate the same rules as the UI on the locked record, then build a
// parameterized assignment for just the columns this operation can change.
function checkedFields(tx: TransactionSql, row: LockedPayment, edit: Edit) {
  const current = { ...row, kind: 'formal' as const };
  switch (edit.action) {
    case 'due_amount':
      if (edit.amount !== null && (!Number.isInteger(edit.amount) || edit.amount < 0 || edit.amount > 999999))
        throw new AppError('invalid_request');
      if (!canEditLegacyAmount(current)) throw new AppError('quote_locked', 409);
      if (edit.amount === edit.previous) throw new AppError('amount_unchanged', 409);
      return tx`due_amount = ${edit.amount}::numeric / 100`;
    case 'paid_at':
      if (!canEditLegacyPaidAt(current) || row.samePaidAt) throw new AppError('paid_at_locked', 409);
      return tx`paid_at = ${edit.paidAt}::text::timestamptz`;
    case 'payment_status':
      if (!legacyPaymentActions(current).includes(edit.method)) throw new AppError('payment_locked', 409);
      return edit.method === 'refund'
        ? tx`payment_status = 'refunded', due_amount = null`
        : tx`payment_status = 'paid', paid_at = coalesce(paid_at, stamp.at)`;
  }
}

function auditChanges(row: LockedPayment, edit: Edit, saved: Saved) {
  switch (edit.action) {
    case 'due_amount':
      if (saved.amount !== edit.amount) throw new AppError('quote_locked', 409);
      return { from_cents: edit.previous, to_cents: saved.amount, notice: saved.amount ? 'pending' : 'skipped' };
    case 'paid_at':
      return { from: row.paid_at, to: saved.paid_at };
    case 'payment_status': {
      const refund = edit.method === 'refund';
      if (saved.payment_status !== (refund ? 'refunded' : 'paid') || saved.amount !== (refund ? null : edit.amount))
        throw new AppError('payment_locked', 409);
      return {
        from: row.payment_status,
        to: saved.payment_status,
        method: refund ? null : edit.method,
        from_cents: edit.amount,
        to_cents: saved.amount,
        previous_paid_at: row.paid_at,
        paid_at: saved.paid_at,
      };
    }
  }
}

async function commitPayment(tx: TransactionSql, row: LockedPayment & { actor: string; schema: string }, edit: Edit) {
  const fields = checkedFields(tx, row, edit);
  const [saved] = await tx<Saved[]>`
    update ${tx(row.schema)}.cases set ${fields}, updated_at = stamp.at
    from (select clock_timestamp() as at) stamp where id = ${row.id}
    returning id, office, status, payment_status, to_jsonb(updated_at) as updated_at,
      to_jsonb(paid_at) as paid_at, to_jsonb(due_amount * 100) as amount, email, first_name, last_name, service_type`;
  if (!saved) throw new AppError('access_denied', 403);

  const changes = auditChanges(row, edit, saved);
  const eventId = randomUUID();
  await tx`insert into ${tx(row.schema)}.entries
    (id, kind, record_id, actor, action, before_version, after_version, created_at, changes)
    values (${eventId}, 'formal', ${row.id}, ${row.actor}, ${edit.action},
      ${row.updated_at}, ${saved.updated_at}, ${saved.updated_at}::text::timestamptz, ${tx.json(changes)})`;
  return { ...saved, event_id: eventId };
}

export async function editLegacyPayment(
  staff: StaffSession,
  input: Snapshot & { source: 'legacy'; kind: 'formal' },
  edit: Edit,
) {
  if (input.source !== 'legacy' || input.kind !== 'formal') throw new AppError('access_denied', 403);
  return db()
    .begin(async (tx) => {
      const row = await lockPayment(tx, staff, input, edit);
      return commitPayment(tx, row, edit);
    })
    .catch((error) => paymentFailure(error, edit.action));
}

export async function finishFeeNotice(staff: StaffSession, id: string, eventId: string, outcome: 'sent' | 'failed') {
  await db()
    .begin(async (tx) => {
      const schema = await bindCase(tx, staff, id);
      const result = await tx`update ${tx(schema)}.notices
      set changes = jsonb_set(changes, '{notice}', to_jsonb(${outcome}::text)) where id = ${eventId} and changes->>'notice' = 'pending'`;
      if (result.count !== 1) throw new AppError('access_denied', 403);
    })
    .catch((error) => paymentFailure(error));
}

type ManualEvent = {
  at: string;
  changes: { to: PaymentEvent['payment_status']; method: PaymentEvent['method']; from_cents: number | null };
};

export async function paymentHistory(staff: StaffSession, id: string): Promise<PaymentEvent[]> {
  return db()
    .begin(async (tx) => {
      const schema = await bindCase(tx, staff, id);
      const [row] = await tx`select office from ${tx(schema)}.cases where id = ${id}`;
      if (!row || !canAccessOffice(staff, row.office)) throw new AppError('access_denied', 403);
      const events = await tx<ManualEvent[]>`
      select to_jsonb(created_at) as at, changes from ${tx(schema)}.events order by created_at desc, id`;
      return events.map(({ at, changes }) => ({
        at,
        payment_status: changes.to,
        method: changes.method,
        amount: changes.from_cents,
      }));
    })
    .catch((error) => paymentFailure(error));
}
