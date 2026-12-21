import 'server-only';
import { z } from 'zod';
import { applicationsEnabled } from '../application-release';
import { formalCore, readFormal } from '../application-core/formal-store';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { db, type Row } from '../preeval/db';
import { AppError } from '../preeval/domain';
import { statusActions, type StatusAccess, type StatusResult } from './application-status';
import { paymentPreview } from './payment-preview';

export const statusRequest = z
  .object({
    id: z.uuid(),
    kind: z.enum(['formal', 'external']),
    source: z.enum(['legacy', 'current']),
    preview: z.boolean(),
    status: z.string().min(1).max(50),
    payment_status: z.string().max(50),
    office: z.string().max(100).nullable(),
    updated_at: z.iso.datetime({ offset: true }),
    next: z.enum(['processing', 'completed', 'cancelled']),
  })
  .strict();

type Change = z.infer<typeof statusRequest>;

export async function statusAccess(production: boolean, live: boolean, preview: boolean): Promise<StatusAccess> {
  if (live) {
    const access = process.env.NODE_ENV === 'development' ? 'preview' : 'off';
    return { legacy: access, legacyAmount: access, legacyPaidAt: access, legacyPayment: access, current: false };
  }
  const current = applicationsEnabled() && formalCore();
  const fixtures = !production && preview && paymentPreview();
  if (!(production && !preview) && !fixtures) return { legacy: 'off', current };
  // Check once per feed, never per row. A pending migration must not block the list.
  const [capability] = await db()`
    with permissions as (
      select c.relname, c.oid from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where n.nspname = ${fixtures ? 'aet_preview_payment' : 'aet_payment'} and c.relkind = 'v'
        and has_schema_privilege(n.oid, 'USAGE')
    ), access as (
      select (select oid from permissions where relname = 'cases') as cases,
        (select oid from permissions where relname = 'member') as member,
        (select oid from permissions where relname = 'entries') as entries,
        (select oid from permissions where relname = 'events') as events,
        (select oid from permissions where relname = 'notices') as notices
    )
    select exists (
      select from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
      where n.nspname='aet_crm' and p.proname='change_application_status'
        and has_schema_privilege(n.oid, 'USAGE') and has_function_privilege(p.oid, 'EXECUTE')
    ) as enabled,
    has_column_privilege(member, 'email', 'SELECT') and has_table_privilege(cases, 'SELECT')
      and has_table_privilege(entries, 'INSERT') and has_column_privilege(cases, 'updated_at','UPDATE') as writable,
    has_column_privilege(cases, 'due_amount', 'UPDATE') as amount,
    has_table_privilege(notices, 'SELECT') and has_column_privilege(notices, 'changes', 'UPDATE') as notice,
    has_column_privilege(cases, 'paid_at', 'UPDATE') as paid_at,
    has_column_privilege(cases, 'payment_status', 'UPDATE') and has_table_privilege(events,'SELECT') as payment
    from access`.catch(() => []);
  return {
    legacy: production && capability?.enabled ? 'enabled' : 'off',
    legacyAmount: capability?.writable && capability.amount && capability.notice ? 'enabled' : 'off',
    legacyPaidAt: capability?.writable && capability.paid_at ? 'enabled' : 'off',
    legacyPayment: capability?.writable && capability.amount && capability.paid_at && capability.payment ? 'enabled' : 'off',
    current,
  };
}

export async function saveStatus(input: Change, staff: StaffSession, access: StatusAccess): Promise<StatusResult> {
  if (!canAccessOffice(staff, input.office)) throw new AppError('access_denied', 403);
  if (!statusActions(input, input.source, true).includes(input.next)) throw new AppError('invalid_status', 409);
  if (input.source === 'legacy') {
    if (access.legacy !== 'enabled') throw new AppError('legacy_read_only', 403);
    try {
      const [result] = await db()`select aet_crm.change_application_status(
        ${staff.id}, ${input.kind}, ${input.id}, ${input.status}, ${input.payment_status},
        ${input.office}, ${input.updated_at}, ${input.next}) as updated_at`;
      return {
        status: input.next,
        updated_at: result.updated_at.toISOString(),
        payment_status: input.payment_status,
      };
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '42501') throw new AppError('access_denied', 403);
      if (code === '40001') throw new AppError('stale_version', 409);
      if (code === '23514') throw new AppError('invalid_status', 409);
      throw error;
    }
  }
  if (!access.current || input.kind !== 'formal') throw new AppError('access_denied', 403);
  // These guards run again on the locked row, before a checkout can be expired.
  const check = (row: Row) => {
    if (!canAccessOffice(staff, row.office)) throw new AppError('access_denied', 403);
    if (
      row.office !== input.office ||
      row.status !== input.status ||
      row.payment_status !== input.payment_status ||
      new Date(row.updated_at).getTime() !== Date.parse(input.updated_at)
    )
      throw new AppError('stale_version', 409);
  };
  if (input.next === 'cancelled') {
    const { cancelFormalCore } = await import('../application-core/formal-payments');
    await cancelFormalCore(input.id, staff.email, check);
  } else if (input.next === 'processing') {
    const { formalStaffAction } = await import('../application-core/formal-actions');
    const record = await readFormal(input.id);
    check(record);
    await formalStaffAction(
      input.id,
      {
        action: 'status',
        version: record.version,
        status: 'processing',
        message: record.customer_message || '',
      },
      check,
    );
  } else throw new AppError('invalid_status', 409);
  const saved = await readFormal(input.id);
  if (!canAccessOffice(staff, saved.office)) throw new AppError('access_denied', 403);
  return {
    status: saved.status,
    updated_at: new Date(saved.updated_at).toISOString(),
    payment_status: saved.payment_status,
  };
}
