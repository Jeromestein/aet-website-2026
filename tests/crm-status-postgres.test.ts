import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';
import { statusAccess } from '../lib/crm/status-server';
import { POST } from '../app/api/staff-workspace/due-amount/route';
import { GET as paymentHistory, POST as savePayment } from '../app/api/staff-workspace/payment-status/route';
import { POST as savePaidAt } from '../app/api/staff-workspace/paid-at/route';

const test = vi.hoisted(() => ({ runtime: undefined as postgres.Sql | undefined, send: vi.fn(), preview: false }));
vi.mock('server-only', () => ({}));
vi.mock('../lib/preeval/db', () => ({ db: () => test.runtime! }));
vi.mock('../lib/staff/session', () => ({
  requireStaff: async () => ({ id: employee, email: 'tech@meiyugroup.org', offices: ['Boston'] }),
  canAccessOffice: () => true, // Exercise the separate database checks.
}));
vi.mock('../lib/preeval/auth', () => ({ sameOrigin: vi.fn() }));
vi.mock('../lib/preeval/production', () => ({ productionMode: () => !test.preview }));
vi.mock('../lib/application-release', () => ({ applicationsEnabled: () => false }));
vi.mock('../lib/application-core/formal-store', () => ({ formalCore: () => false }));
vi.mock('../lib/evaluation-application/email', () => ({ resendTransport: test.send }));
vi.mock('../lib/preeval/config', () => ({
  configuration: () => ({
    production: !test.preview,
    cloudPreview: test.preview,
    origin: test.preview ? 'https://aet-preview-example.vercel.app' : 'https://americantranslationservice.com',
  }),
  required: () => 'sender@example.invalid',
}));

const bin = process.env.APPLICATION_CORE_TEST_PG_BIN;
const employee = '8f751dbe-d799-4467-a43a-f57250fe594c';
const id = '3da06424-6636-48dd-854b-f89783ea109b';
const updated = '2026-12-21T12:00:00.123Z';

describe.skipIf(!bin)('CRM application editing on disposable PostgreSQL', () => {
  let directory: string, admin: postgres.Sql, runtime: postgres.Sql;
  const rollout: Awaited<ReturnType<typeof statusAccess>>[] = [];
  const grants = ['crm-due-amount', 'crm-paid-at', 'crm-payment-status'];
  const apply = (script: string) => admin.unsafe(readFileSync('scripts/database/' + script + '.sql', 'utf8'));
  let started = false;
  function run(command: string, args: string[]) {
    execFileSync(join(bin!, command), ['-D', join(directory, 'data'), ...args], { stdio: 'pipe', timeout: 30000 });
  }
  beforeAll(async () => {
    directory = mkdtempSync(join(tmpdir(), 'crm-status-'));
    run('initdb', ['-U', 'crm_test', '-A', 'trust', '--locale=C', '--encoding=UTF8']);
    run('pg_ctl', ['-l', join(directory, 'pg.log'), '-o', `-F -k ${directory} -h '' -p 55449`, '-w', 'start']);
    started = true;
    const connection = { host: directory, database: 'postgres', port: 55449, onnotice: () => {} };
    admin = postgres({ ...connection, max: 1, username: 'crm_test' });
    await admin.unsafe(`
      create role anon; create role authenticated; create role aet_runtime login; create role aet_crm_runtime;
      create schema aet; create schema aet_private; create schema aet_crm;
      create table aet_private.staff_accounts(auth_user_id uuid primary key, email text, offices text[], include_unassigned boolean, active boolean);
      create table aet.aet_core_applications(id uuid primary key, primary_service text);
      create table public.fce_applications(id uuid primary key,status text,payment_status text,office text,updated_at timestamptz,due_amount numeric);
      create table public.fce_external_orders(like public.fce_applications including all);
      alter table public.fce_applications add column paid_at timestamptz, add column payment_id text, add column email text default 'applicant@example.invalid',
        add column first_name text default 'Test', add column last_name text default 'Applicant', add column service_type jsonb default '{}';
      create table aet_crm.audit(id uuid primary key default gen_random_uuid(),kind text,record_id text,actor text not null,action text,before_version text,after_version text,changes jsonb,created_at timestamptz not null default now());
    `);
    await admin.unsafe(readFileSync('scripts/database/crm-application-status.sql', 'utf8'));
    await admin.unsafe(
      'alter table public.fce_applications enable row level security; alter table aet_crm.audit enable row level security',
    );
    runtime = postgres({ ...connection, username: 'aet_runtime', prepare: false });
    test.runtime = runtime;
    rollout.push(await statusAccess(true, false, false));
    for (const script of ['crm-payment-access', ...grants]) {
      await apply(script);
      rollout.push(await statusAccess(true, false, false));
    }
  }, 40000);
  afterAll(async () => {
    await runtime?.end();
    await admin?.end();
    if (started) run('pg_ctl', ['-m', 'immediate', '-w', 'stop']);
    if (directory) rmSync(directory, { recursive: true, force: true });
  });
  beforeEach(async () => {
    test.send.mockReset().mockResolvedValue('delivery-id');
    await admin`truncate public.fce_applications,public.fce_external_orders,aet.aet_core_applications,aet_crm.audit,aet_private.staff_accounts`;
    await admin`insert into aet_private.staff_accounts values (${employee},'test@example.invalid','{Boston}',false,true)`;
    await admin`insert into public.fce_applications values (${id},'submitted','paid','Boston',${updated},155.50)`;
    await admin`insert into public.fce_external_orders values (${id},'processing','completed','Boston',${updated},95)`;
  });
  const change = (
    next: string,
    status = 'submitted',
    payment = 'paid',
    time = updated,
    kind = 'formal',
    office: string | null = 'Boston',
  ) =>
    runtime`select aet_crm.change_application_status(${employee},${kind},${id},${status},${payment},${office},${time},${next}) as saved`;

  it('S1 serializes competing writes, persists both steps and audits each change once', async () => {
    await expect(change('completed')).rejects.toMatchObject({ code: '23514' });
    const two = await Promise.allSettled([change('processing'), change('processing')]);
    expect(two.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(two.find((r) => r.status === 'rejected')).toMatchObject({ reason: { code: '40001' } });
    const [row] = await admin`select * from public.fce_applications`;
    expect(row.status).toBe('processing');
    await change('completed', 'processing', 'paid', row.updated_at.toISOString());
    expect((await admin`select status from public.fce_applications`)[0].status).toBe('completed');
    expect(await admin`select * from aet_crm.audit`).toHaveLength(2);
    expect((await admin`select status from public.fce_external_orders`)[0].status).toBe('processing');
  });
  it('S2 preserves amount and payment when cancelling a paid submission', async () => {
    await change('cancelled');
    expect((await admin`select * from public.fce_applications`)[0]).toMatchObject({
      status: 'cancelled',
      payment_status: 'paid',
      due_amount: '155.50',
    });
  });
  it.each([
    ['submitted', 'pending', 'processing'],
    ['processing', 'expired', 'completed'],
  ])('S2/S3 allows only cancellation for %s + %s', async (status, payment, blocked) => {
    await admin`update public.fce_applications set status=${status}, payment_status=${payment}`;
    await expect(change(blocked, status, payment)).rejects.toMatchObject({ code: '23514' });
    await change('cancelled', status, payment);
    expect((await admin`select status from public.fce_applications`)[0].status).toBe('cancelled');
  });
  it('S3 rejects cancellation while processing a paid case and isolates an import with the same ID', async () => {
    await admin`update public.fce_applications set status='processing'`;
    await expect(change('cancelled', 'processing')).rejects.toMatchObject({ code: '23514' });
    await change('completed', 'processing', 'completed', updated, 'external');
    expect((await admin`select status from public.fce_applications`)[0].status).toBe('processing');
    expect((await admin`select status from public.fce_external_orders`)[0].status).toBe('completed');
  });
  it.each(['draft', 'completed', 'cancelled'])('S4 locks %s for all actions', async (status) => {
    await admin`update public.fce_applications set status=${status}`;
    for (const next of ['processing', 'completed', 'cancelled'])
      await expect(change(next, status)).rejects.toMatchObject({ code: '23514' });
  });
  it('denies shadowed cases, mismatched snapshots and inactive staff', async () => {
    await expect(change('processing', 'submitted', 'pending')).rejects.toMatchObject({ code: '40001' });
    await expect(change('processing', 'submitted', 'paid', '2026-12-20T01:00:00Z')).rejects.toMatchObject({
      code: '40001',
    });
    await admin`insert into aet.aet_core_applications values (${id},'evaluation')`;
    await expect(change('processing')).rejects.toMatchObject({ code: '42501' });
    await admin`update aet_private.staff_accounts set active=false`;
    await expect(change('completed', 'processing', 'completed', updated, 'external')).rejects.toMatchObject({
      code: '42501',
    });
  });
  it('checks assigned and unassigned scope and never grants direct updates', async () => {
    await expect(runtime`update public.fce_applications set status='completed'`).rejects.toMatchObject({
      code: '42501',
    });
    await admin`update public.fce_applications set office='Miami'`;
    await expect(change('processing')).rejects.toMatchObject({ code: '42501' });
    await admin`update public.fce_applications set office=null`;
    await expect(change('processing')).rejects.toMatchObject({ code: '42501' });
    await admin`update aet_private.staff_accounts set include_unassigned=true`;
    await change('processing', 'submitted', 'paid', updated, 'formal', null);
  });
  it('rolls back status if the audit cannot be recorded', async () => {
    await admin`update aet_private.staff_accounts set email=null`;
    await expect(change('processing')).rejects.toMatchObject({ code: '23502' });
    expect((await admin`select status from public.fce_applications`)[0].status).toBe('submitted');
  });

  const endpoint = 'http://localhost:3021/api/staff-workspace/payment-status';
  const history = () => paymentHistory(new Request(endpoint + '?id=' + id));
  const payment = (action: string, overrides: object = {}) =>
    savePayment(
      new Request(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          id,
          kind: 'formal',
          source: 'legacy',
          office: 'Boston',
          status: 'submitted',
          payment_status: action === 'refund' ? 'paid' : 'pending',
          updated_at: updated,
          amount: 15550,
          paid_at: null,
          action,
          ...overrides,
        }),
      }),
    );

  it('locks Stripe receipts and confirms or dismisses matching Status Zelle reports', async () => {
    vi.stubEnv('STATUS_LEGACY_PAYMENTS', 'true');
    try {
      await admin.unsafe(`
          create table aet.aet_payments(id text, source text, application_id uuid, payer_snapshot jsonb, payment_status text, checkout_session_id text,
            provider text default 'stripe',provider_mode text default 'live',currency text default 'USD',amount_cents int,payment_id text,paid_at timestamptz,updated_at timestamptz,refunded_cents int);
          grant usage on schema aet to aet_runtime;
          grant select,update on aet.aet_payments to aet_runtime;
        `);
      await admin`insert into aet.aet_payments values('receipt','legacy-formal-status',null,
          jsonb_build_object('legacyId',${id}::text),'open')`;
      await admin`update public.fce_applications set payment_status='pending'`;
      expect((await payment('manual', { receipt: { notes: 'Stripe', paymentId: 'test' } })).status).toBe(409);
      expect((await payment('zelle')).status).toBe(409);
      await admin`update public.fce_applications set payment_status='paid'`;
      await admin`update aet.aet_payments set payment_status='paid'`;
      expect((await payment('refund')).status).toBe(409);
      await admin`delete from aet.aet_payments`;
      await admin`update public.fce_applications set payment_status='pending'`;
      const summary = async () =>
        (await (await paymentHistory(new Request('https://example.invalid/?id=' + id + '&zelle=1'))).json())
          .zelle;
      const { memo } = await summary();
      await admin`insert into aet.aet_payments(id,source,provider,amount_cents,payer_snapshot,payment_status,payment_id)
          values ('report','legacy-formal-status','zelle',15551,jsonb_build_object('legacyId',${id}::text,'office','Boston'),'pending',${memo})`;
      expect(await summary()).toMatchObject({ state: 'reported', memo });
      expect((await payment('zelle')).status).toBe(409);
      await admin`update aet.aet_payments set amount_cents=15550,provider_mode='test'`;
      expect((await payment('zelle')).status).toBe(409);
      await admin`update aet.aet_payments set provider_mode='live'`;
      expect((await payment('paypal')).status).toBe(409);
      const dismiss = (receiptId: string) =>
        savePayment(
          new Request('https://example.invalid/', {
            method: 'POST',
            body: JSON.stringify({ action: 'dismiss', id, receiptId, memo }),
          }),
        );
      expect((await dismiss('wrong')).status).toBe(409);
      expect((await dismiss('report')).status).toBe(200);
      expect((await summary()).state).toBe('ready');
      expect((await admin`select payment_status from public.fce_applications`)[0].payment_status).toBe(
        'pending',
      );
      await admin`update aet.aet_payments set id='resubmitted',payment_status='pending'`;
      expect((await dismiss('report')).status).toBe(409);
      vi.stubEnv('STATUS_LEGACY_PAYMENTS', 'false');
      expect((await payment('paypal')).status).toBe(409);
      const confirmed = await payment('zelle');
      expect(confirmed.status).toBe(200);
      const { paid_at, updated_at } = await confirmed.json();
      expect(await summary()).toMatchObject({ state: 'paid', memo });
      expect((await payment('refund', { paid_at, updated_at })).status).toBe(200);
      expect((await admin`select * from aet.aet_payments`)[0]).toMatchObject({
        payment_status: 'refunded',
        refunded_cents: 15550,
      });
      expect(test.send).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
      await admin`drop table if exists aet.aet_payments`;
    }
  });

  it('enables only the installed column grants and keeps preview and live reader writes off', async () => {
    const flags = rollout.map(({ legacyAmount, legacyPaidAt, legacyPayment }) => [
      legacyAmount,
      legacyPaidAt,
      legacyPayment,
    ]);
    expect(flags).toEqual([
      ['off', 'off', 'off'],
      ['off', 'off', 'off'],
      ['enabled', 'off', 'off'],
      ['enabled', 'enabled', 'off'],
      ['enabled', 'enabled', 'enabled'],
    ]);
    expect(rollout.every((stage) => stage.legacy === 'enabled')).toBe(true);
    expect((await statusAccess(true, false, true)).legacyPayment).not.toBe('enabled');
    expect((await statusAccess(false, true, false)).legacyPayment).not.toBe('enabled');
    await admin`revoke update (payment_status) on aet_payment.cases from aet_runtime`;
    try {
      expect(await statusAccess(true, false, false)).toMatchObject({
        legacy: 'enabled',
        legacyAmount: 'enabled',
        legacyPaidAt: 'enabled',
        legacyPayment: 'off',
      });
      expect((await payment('refund')).status).toBe(403);
      expect((await history()).status).toBe(403);
    } finally {
      await admin`grant update (payment_status) on aet_payment.cases to aet_runtime`;
    }
  });

  it('disables and restores only Payment without losing saved events or changing application Status', async () => {
    expect((await payment('refund')).status).toBe(200);
    const disabled = { legacy: 'enabled', legacyAmount: 'off', legacyPaidAt: 'off', legacyPayment: 'off' };
    try {
      await apply('crm-payment-access');
      expect(await statusAccess(true, false, false)).toMatchObject(disabled);
      for (const grant of grants) await apply(grant);
      await apply('crm-payment-disable');
      expect(await statusAccess(true, false, false)).toMatchObject(disabled);
      expect((await history()).status).toBe(403);
      const [rights] = await admin`select
        has_schema_privilege('aet_runtime','aet_payment','USAGE') as usage,
        has_any_column_privilege('aet_runtime','aet_payment.cases','UPDATE') as edits,
        has_any_column_privilege('aet_runtime','aet_payment.member','SELECT') as member,
        has_table_privilege('aet_runtime','aet_payment.entries','INSERT') as audit`;
      expect(rights).toEqual({ usage: false, edits: false, member: false, audit: false });
    } finally {
      for (const script of ['crm-payment-access', ...grants]) await apply(script);
    }
    expect(await (await history()).json()).toMatchObject([{ payment_status: 'refunded', amount: 15550 }]);
  });

  it('restricts the runtime to the private views and denies anonymous, authenticated and live-reader access', async () => {
    const [checks] = await admin`select
      has_table_privilege('aet_runtime','public.fce_applications','SELECT') as base_read,
      has_any_column_privilege('aet_runtime','public.fce_applications','UPDATE') as base_write,
      has_table_privilege('aet_runtime','aet_crm.audit','INSERT') as base_audit,
      has_table_privilege('aet_runtime','aet_payment.entries','SELECT') as read_audit,
      has_table_privilege('aet_runtime','aet_payment.cases','DELETE') as remove,
      has_column_privilege('aet_runtime','aet_payment.cases','status','UPDATE') as case_status,
      has_column_privilege('aet_runtime','aet_payment.cases','office','UPDATE') as office,
      has_column_privilege('aet_runtime','aet_payment.member','offices','SELECT') as staff_offices`;
    expect(Object.values(checks).every((flag) => flag === false)).toBe(true);
    const denied = await admin`select rolname from pg_roles
      where rolname in ('anon','authenticated','aet_crm_runtime') and (
        has_schema_privilege(rolname,'aet_payment','USAGE')
        or has_any_column_privilege(rolname,'aet_payment.cases','UPDATE')
        or has_table_privilege(rolname,'aet_payment.entries','INSERT'))`;
    expect(denied).toHaveLength(0);
    await expect(runtime`update public.fce_applications set payment_id = null`).rejects.toMatchObject({
      code: '42501',
    });
    await expect(runtime`update aet_payment.cases set office = null`).rejects.toMatchObject({ code: '42501' });
    await expect(runtime`select payment_id from aet_payment.cases`).rejects.toMatchObject({ code: '42703' });
  });

  it('locks the active membership and never reuses the previous case or staff on a pooled session', async () => {
    await admin`insert into public.fce_applications (id,office) values (gen_random_uuid(),'Boston')`;
    const connection = postgres({
      host: directory,
      database: 'postgres',
      port: 55449,
      username: 'aet_runtime',
      max: 1,
      prepare: false,
    });
    try {
      await connection.begin(async (tx) => {
        await tx`select set_config('aet.payment_staff', ${employee}, true), set_config('aet.payment_case', ${id}, true)`;
        expect(await tx`select id from aet_payment.cases`).toEqual([{ id }]);
        await expect(admin`select email from aet_private.staff_accounts for update nowait`).rejects.toMatchObject({
          code: '55P03',
        });
      });
      expect(await connection`select id from aet_payment.cases`).toHaveLength(0);
      expect(await connection`select email from aet_payment.member`).toHaveLength(0);
      expect((await connection`update aet_payment.cases set payment_status='refunded'`).count).toBe(0);
    } finally {
      await connection.end();
    }
  });

  it('prevents a forged audit actor and protects the amount fields while recording a notice', async () => {
    await admin`insert into aet_crm.audit(kind,record_id,action,actor,changes)
      values ('formal',${id},'due_amount','test@example.invalid','{"from_cents":100,"to_cents":200,"notice":"pending"}')`;
    const scoped = (statement: (tx: postgres.TransactionSql) => Promise<unknown>) =>
      runtime.begin(async (tx) => {
        await tx`select set_config('aet.payment_staff', ${employee}, true), set_config('aet.payment_case', ${id}, true)`;
        return statement(tx);
      });
    await expect(
      scoped(
        (tx) => tx`insert into aet_payment.entries(kind,record_id,actor,action)
      values ('formal',${id},'other@example.invalid','paid_at')`,
      ),
    ).rejects.toMatchObject({ code: '44000' });
    await expect(
      scoped((tx) => tx`update aet_payment.notices set changes='{"to_cents":0,"notice":"sent"}'`),
    ).rejects.toMatchObject({ code: '44000' });
    await scoped((tx) => tx`update aet_payment.notices set changes=changes || '{"notice":"sent"}'::jsonb`);
    expect(await scoped((tx) => tx`select id from aet_payment.notices`)).toHaveLength(0);
    expect((await admin`select changes from aet_crm.audit`)[0].changes).toEqual({
      from_cents: 100,
      to_cents: 200,
      notice: 'sent',
    });
  });

  describe('Payment Status', () => {
    const original = '2026-12-18T22:35:17.123456Z';
    it('records manual details only in staff history and preserves the old payment reference', async () => {
      await admin`update public.fce_applications set payment_status='pending', payment_id='ref-original'`;
      const receipt = { notes: 'PayPal', paymentId: 'PP-test' };
      const results = await Promise.all([payment('manual', { receipt }), payment('manual', { receipt })]);
      expect(results.map(r => r.status).sort()).toEqual([200, 409]);
      expect((await admin`select payment_id,payment_status from public.fce_applications`)[0])
        .toMatchObject({ payment_id: 'ref-original', payment_status: 'paid' });
      expect(await (await history()).json()).toMatchObject([{ method: 'manual', receipt }]);
      expect(test.send).not.toHaveBeenCalled();
    });
    it.each(['zelle', 'paypal'])('P1 records a Pending receipt via %s at confirmation exactly once', async (method) => {
      await admin`update public.fce_applications set payment_status='pending', payment_id='ref-test'`;
      const results = await Promise.all([payment(method), payment(method)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      const saved = await results.find((r) => r.ok)!.json();
      expect(saved).toMatchObject({ payment_status: 'paid', amount: 15550, paid_at: saved.updated_at });
      const [row] = await admin`select *, paid_at=updated_at as exact from public.fce_applications`;
      expect(row).toMatchObject({
        status: 'submitted',
        payment_id: 'ref-test',
        payment_status: 'paid',
        due_amount: '155.50',
        exact: true,
      });
      expect((await payment(method, { ...snapshot(saved) })).status).toBe(409);
      const events = await (await history()).json();
      expect(events).toEqual([{ at: saved.paid_at, method, amount: 15550, payment_status: 'paid' }]);
      expect(test.send).not.toHaveBeenCalled();
    });
    function snapshot(saved: {
      payment_status: string;
      amount: number | null;
      paid_at: string | null;
      updated_at: string;
    }) {
      const { payment_status, amount, paid_at, updated_at } = saved;
      return { payment_status, amount, paid_at, updated_at };
    }
    it.each(['paypal', 'zelle'])(
      'P2/P3 preserves the exact time and reference across %s and refund',
      async (method) => {
        await admin`update public.fce_applications set payment_status='expired',status='processing',
        service_type='{"positionEvaluation":{"speed":"2day"}}', paid_at=${original}::text::timestamptz,payment_id='receipt-46'`;
        const paid = await (
          await payment(method, { status: 'processing', payment_status: 'expired', paid_at: original })
        ).json();
        expect(paid).toMatchObject({
          amount: 15550,
          payment_status: 'paid',
          paid_at: expect.stringContaining('.123456'),
          completion: { dueDate: expect.any(String) },
        });
        const refunded = await (await payment('refund', { status: 'processing', ...snapshot(paid) })).json();
        expect(refunded).toMatchObject({
          amount: null,
          payment_status: 'refunded',
          paid_at: paid.paid_at,
          completion: null,
        });
        expect((await payment('refund', { status: 'processing', ...snapshot(refunded) })).status).toBe(409);
        const [row] =
          await admin`select *,paid_at=${original}::text::timestamptz as exact from public.fce_applications`;
        expect(row).toMatchObject({
          status: 'processing',
          payment_id: 'receipt-46',
          payment_status: 'refunded',
          due_amount: null,
          exact: true,
        });
        expect(await (await history()).json()).toEqual([
          { method: null, payment_status: 'refunded', amount: 15550, at: refunded.updated_at },
          { method, payment_status: 'paid', amount: 15550, at: paid.updated_at },
        ]);
        const events = await admin`select actor,changes from aet_crm.audit order by created_at desc`;
        expect(events[0]).toMatchObject({
          actor: 'test@example.invalid',
          changes: { from: 'paid', to: 'refunded', method: null, from_cents: 15550, to_cents: null },
        });
        expect(test.send).not.toHaveBeenCalled();
      },
    );
    it.each([null, 0])('P1 keeps a %s amount unchanged and cannot create a fee or reference', async (amount) => {
      await admin`update public.fce_applications set due_amount=${amount},payment_status='pending',status='cancelled'`;
      const saved = await payment('zelle', { amount, status: 'cancelled' });
      expect(await saved.json()).toMatchObject({ payment_status: 'paid', amount });
      expect((await admin`select payment_id,status from public.fce_applications`)[0]).toMatchObject({
        payment_id: null,
        status: 'cancelled',
      });
      expect(test.send).not.toHaveBeenCalled();
    });
    it('P3 preserves a missing Paid At and a missing reference', async () => {
      expect(await (await payment('refund')).json()).toMatchObject({ paid_at: null, amount: null });
      expect((await admin`select payment_id from public.fce_applications`)[0].payment_id).toBeNull();
    });
    it.each(['completed', 'cancelled'])(
      'P4 enforces the refund lock on %s even for a forged status',
      async (status) => {
        await admin`update public.fce_applications set status=${status}`;
        expect((await payment('refund', { status })).status).toBe(409);
        expect((await payment('refund', { status: 'submitted' })).status).toBe(409);
        expect(await (await history()).json()).toEqual([]);
      },
    );
    it('P4 rejects unsupported methods, mixed targets and stale payment fields', async () => {
      expect((await payment('cash')).status).toBe(400);
      for (const changes of [
        { source: 'current' },
        { kind: 'external' },
        { kind: 'preeval' },
        { kind: 'payment' },
        { method: 'paypal' },
        { payment_id: 'replace' },
        { paid_at: undefined },
      ])
        expect((await payment('refund', changes)).status).toBe(400);
      for (const changes of [
        { amount: 0 },
        { paid_at: original },
        { status: 'processing' },
        { updated_at: original },
      ]) {
        const response = await payment('refund', changes);
        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({ error: 'stale_version' });
      }
      expect(await (await history()).json()).toEqual([]);
    });
    it('checks read and write scope for inactive, shadowed, denied and unassigned records', async () => {
      const denied = async () => {
        expect((await history()).status).toBe(403);
        expect((await payment('refund')).status).toBe(403);
      };
      await admin`update aet_private.staff_accounts set active=false`;
      await denied();
      await admin`update aet_private.staff_accounts set active=true`;
      await admin`insert into aet.aet_core_applications values (${id},'evaluation')`;
      await denied();
      await admin`truncate aet.aet_core_applications`;
      await admin`update public.fce_applications set office='Miami'`;
      await denied();
      await admin`update public.fce_applications set office=null`;
      await denied();
      await admin`update aet_private.staff_accounts set include_unassigned=true`;
      expect((await payment('refund', { office: null })).status).toBe(200);
      expect(await (await history()).json()).toHaveLength(1);
    });
    it('denies reader access and rolls back both changes on audit failure', async () => {
      const [grants] =
        await admin`select has_table_privilege('aet_crm_runtime','aet_payment.events','SELECT') as allowed`;
      expect(grants.allowed).toBe(false);
      await admin`update aet_private.staff_accounts set email=null`;
      expect((await payment('refund')).status).toBe(503);
      expect((await admin`select * from public.fce_applications`)[0]).toMatchObject({
        payment_status: 'paid',
        due_amount: '155.50',
      });
      expect(await (await history()).json()).toEqual([]);
    });
  });

  describe('Paid At', () => {
    const instant = '2026-12-19T07:58:00.000Z';
    const previous = '2026-12-18T22:35:17.123456Z';
    const write = (next: string | null, overrides: object = {}) =>
      savePaidAt(
        new Request('http://localhost:3021/api/staff-workspace/paid-at', {
          method: 'POST',
          body: JSON.stringify({
            source: 'legacy',
            kind: 'formal',
            id,
            office: 'Boston',
            status: 'submitted',
            payment_status: 'pending',
            updated_at: updated,
            previous: null,
            ...(next ? { action: 'set', paid_at: next } : { action: 'clear' }),
            ...overrides,
          }),
        }),
      );
    beforeEach(async () => {
      await admin`update public.fce_applications set payment_status='pending',
        service_type='{"coursebyCourse":{"firstDegree":{"speed":"3day"}}}'::jsonb`;
    });
    it('T1 saves a pending preset once without starting a countdown or sending notifications', async () => {
      const writes = await Promise.all([write(instant), write(instant)]);
      expect(writes.map((r) => r.status).sort()).toEqual([200, 409]);
      const saved = await writes.find((r) => r.ok)!.json();
      expect(Object.keys(saved).sort()).toEqual(['completion', 'paid_at', 'updated_at']);
      expect(new Date(saved.paid_at).toISOString()).toBe(instant);
      expect(saved.completion).toBeNull();
      const [row] = await admin`select * from public.fce_applications`;
      expect(row).toMatchObject({
        paid_at: new Date(instant),
        status: 'submitted',
        payment_status: 'pending',
        due_amount: '155.50',
      });
      const events = await admin`select * from aet_crm.audit`;
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        action: 'paid_at',
        actor: 'test@example.invalid',
        changes: { from: null, to: saved.paid_at },
      });
      expect(test.send).not.toHaveBeenCalled();
    });
    it('T2 replaces and clears Expired without losing precision on the prior timestamp', async () => {
      await admin`update public.fce_applications set payment_status='expired',paid_at=${previous}::text::timestamptz`;
      const base = { payment_status: 'expired', previous };
      expect((await write(instant, { ...base, previous: '2026-12-18T22:35:17.123000Z' })).status).toBe(409);
      const saved = await (await write(instant, base)).json();
      expect(new Date(saved.paid_at).toISOString()).toBe(instant);
      const clear = await write(null, { ...base, updated_at: saved.updated_at, previous: saved.paid_at });
      expect(await clear.json()).toMatchObject({ paid_at: null, completion: null });
      expect((await admin`select * from public.fce_applications`)[0]).toMatchObject({
        paid_at: null,
        payment_status: 'expired',
        due_amount: '155.50',
      });
      expect(await admin`select * from aet_crm.audit`).toHaveLength(2);
      expect(test.send).not.toHaveBeenCalled();
    });
    it.each(['paid', 'refunded', 'failed', 'unpaid', null])('T3 locks %s after the drawer opened', async (payment) => {
      await admin`update public.fce_applications set payment_status=${payment},paid_at=${previous}::text::timestamptz`;
      for (const next of [instant, null]) expect((await write(next, { previous })).status).toBe(409);
      expect(await admin`select * from aet_crm.audit`).toHaveLength(0);
    });
    it('denies stale snapshots, unassigned records, other offices, shadowed applications and inactive staff', async () => {
      for (const stale of [
        { status: 'processing' },
        { office: 'Miami' },
        { payment_status: 'expired' },
        { updated_at: instant },
        { previous: instant },
      ])
        expect((await write(instant, stale)).status).toBe(409);
      await admin`update public.fce_applications set office=null`;
      expect((await write(instant, { office: null })).status).toBe(403);
      await admin`update public.fce_applications set office='Miami'`;
      expect((await write(instant, { office: 'Miami' })).status).toBe(403);
      await admin`update public.fce_applications set office='Boston'`;
      await admin`insert into aet.aet_core_applications values (${id},'evaluation')`;
      expect((await write(instant)).status).toBe(403);
      await admin`truncate aet.aet_core_applications`;
      await admin`update aet_private.staff_accounts set active=false`;
      expect((await write(instant)).status).toBe(403);
      expect(await admin`select * from aet_crm.audit`).toHaveLength(0);
    });
    it('rejects a no-op, denies reader access and rolls back a failed audit', async () => {
      const [permission] = await admin`select has_column_privilege('aet_crm_runtime',
        'aet_payment.cases','paid_at','UPDATE') as allowed`;
      expect(permission.allowed).toBe(false);
      expect((await write(null)).status).toBe(409);
      await admin`update aet_private.staff_accounts set email=null`;
      expect((await write(instant)).status).toBe(503);
      expect((await admin`select paid_at from public.fce_applications`)[0].paid_at).toBeNull();
    });
    it('V1 accepts a date on an unassigned application only with explicit access', async () => {
      await admin`update public.fce_applications set office=null`;
      expect((await write(instant, { office: null })).status).toBe(403);
      await admin`update aet_private.staff_accounts set include_unassigned=true`;
      expect((await write(instant, { office: null })).status).toBe(200);
    });
    it('T4 locks a preselected time when a subsequent payment preserves it', async () => {
      const saved = await (await write(instant)).json();
      const result = await payment('zelle', { paid_at: saved.paid_at, updated_at: saved.updated_at });
      expect(await result.json()).toMatchObject({
        payment_status: 'paid',
        paid_at: saved.paid_at,
        completion: { dueDate: '2026-12-23' },
      });
      expect((await write(null, { previous: saved.paid_at, updated_at: saved.updated_at })).status).toBe(409);
      expect((await admin`select paid_at from public.fce_applications`)[0].paid_at.toISOString()).toBe(instant);
    });
  });

  describe('Due Amount', () => {
    beforeEach(async () => {
      await admin`update public.fce_applications set payment_status='pending', due_amount=100`;
    });
    const setFee = (
      amount: number | null,
      previous: number | null = 10000,
      updated_at = updated,
      office: string | null = 'Boston',
    ) =>
      POST(
        new Request('http://localhost:3021/api/staff-workspace/due-amount', {
          method: 'POST',
          body: JSON.stringify({
            source: 'legacy',
            kind: 'formal',
            id,
            office,
            status: 'submitted',
            payment_status: 'pending',
            previous,
            updated_at,
            ...(amount === null ? { action: 'clear' } : { action: 'set', amount }),
          }),
        }),
      );
    const fee = async () => (await admin`select due_amount*100 as cents from public.fce_applications`)[0].cents;
    const audit = async () => admin`select id,changes from aet_crm.audit where action='due_amount'`;
    it('runs the opted-in Preview routes only on synthetic rows with the restricted Preview role', async () => {
      await admin.unsafe(`create role aet_preview_runtime login;
        create schema aet_preview_shared;
        create table aet_preview_shared.aet_core_applications(id uuid primary key, primary_service text);`);
      await admin.unsafe(
        execFileSync(process.execPath, ['scripts/database/crm-payment-preview.mjs'], { encoding: 'utf8' }),
      );
      const preview = postgres({
        host: directory,
        database: 'postgres',
        port: 55449,
        username: 'aet_preview_runtime',
        prepare: false,
      });
      const [fixture] = await admin`select id, updated_at from aet_preview_payment.fixtures where office='Boston'`;
      try {
        test.preview = true;
        test.runtime = preview;
        vi.stubEnv('VERCEL', '1').stubEnv('VERCEL_ENV', 'preview').stubEnv('APPLICATION_CORE_MODE', 'six-preview');
        vi.stubEnv('CRM_PAYMENT_PREVIEW', 'false');
        expect((await payment('refund')).status).toBe(403);
        vi.stubEnv('CRM_PAYMENT_PREVIEW', 'true');
        expect(await statusAccess(false, false, true)).toMatchObject({ legacy: 'off', legacyPayment: 'enabled' });
        expect((await statusAccess(false, true, false)).legacyPayment).not.toBe('enabled');
        expect((await payment('refund')).status).toBe(403);
        expect(await preview`select * from aet_preview_payment.feed`).toHaveLength(0);
        await preview.begin(async (tx) => {
          await tx`select set_config('aet.payment_offices','["Boston"]',true)`;
          expect(await tx`select id from aet_preview_payment.feed`).toEqual([{ id: fixture.id }]);
        });
        const response = await POST(
          new Request('http://localhost:3021/api/staff-workspace/due-amount', {
            method: 'POST',
            body: JSON.stringify({
              source: 'legacy',
              kind: 'formal',
              id: fixture.id,
              office: 'Boston',
              status: 'submitted',
              payment_status: 'pending',
              updated_at: fixture.updated_at,
              previous: 10000,
              action: 'set',
              amount: 9550,
            }),
          }),
        );
        const fee = await response.json();
        expect(fee).toMatchObject({ amount: 9550, notice: 'sent' });
        expect(test.send.mock.calls[0][0]).toMatchObject({ recipient: 'delivered@resend.dev', cc: [] });
        const previewMail = test.send.mock.calls[0][0].html;
        expect(previewMail.split('href="https://aet-preview-example.vercel.app/status?applicationId=' + fixture.id + '"')).toHaveLength(5);
        expect(previewMail).not.toContain('americantranslationservice.com/status');
        const receipt = await payment('zelle', { id: fixture.id, amount: 9550, updated_at: fee.updated_at });
        expect(receipt.status).toBe(200);
        const paid = await receipt.json();
        expect(
          (
            await payment('refund', {
              id: fixture.id,
              amount: 9550,
              paid_at: paid.paid_at,
              updated_at: paid.updated_at,
            })
          ).status,
        ).toBe(200);
        expect(await admin`select id from aet_preview_payment.audit`).toHaveLength(3);
        expect(await audit()).toHaveLength(0);
        expect(Number((await admin`select due_amount from public.fce_applications`)[0].due_amount)).toBe(100);
        await expect(preview`select * from aet_preview_payment.fixtures`).rejects.toMatchObject({ code: '42501' });
      } finally {
        test.runtime = runtime;
        test.preview = false;
        vi.unstubAllEnvs();
        await preview.end();
      }
    });
    it('V1 serializes a fee change against a manual receipt without a stray email or lost payment', async () => {
      const [adjustment, receipt] = await Promise.all([setFee(9550), payment('paypal', { amount: 10000 })]);
      expect([adjustment.status, receipt.status].sort()).toEqual([200, 409]);
      const [stored] = await admin`select payment_status, (due_amount*100)::int as cents from public.fce_applications`;
      expect(stored).toEqual(
        receipt.ok ? { payment_status: 'paid', cents: 10000 } : { payment_status: 'pending', cents: 9550 },
      );
      expect(test.send).toHaveBeenCalledTimes(receipt.ok ? 0 : 1);
      expect(await admin`select id from aet_crm.audit`).toHaveLength(1);
    });
    it.each([undefined, 'false', 'true'])('A1 commits one competing edit and sends the saved fee with link cutover %s', async (flag) => {
      vi.stubEnv('PUBLIC_EVALUATION_LINKS_ENABLED', flag);
      try {
        await verifyFeeUpdate(flag === 'true' ? 'www' : 'app');
      } finally {
        vi.unstubAllEnvs();
      }
    });
    async function verifyFeeUpdate(host: 'www' | 'app') {
      const responses = await Promise.all([setFee(9550), setFee(9550)]);
      expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(Number(await fee())).toBe(9550);
      expect((await admin`select due_amount from public.fce_external_orders`)[0].due_amount).toBe('95');
      const events = await audit();
      expect(events).toHaveLength(1);
      expect(events[0].changes).toEqual({ from_cents: 10000, to_cents: 9550, notice: 'sent' });
      expect(test.send).toHaveBeenCalledTimes(1);
      const [mail] = test.send.mock.calls[0];
      expect(mail).toMatchObject({
        id: events[0].id,
        recipient: 'applicant@example.invalid',
        cc: expect.arrayContaining(['boston@aet21.com']),
      });
      expect(mail.html).toContain('$95.50');
      const href = 'href="https://' + host + '.americantranslationservice.com/status?applicationId=' + id + '"';
      expect(mail.html.split(href)).toHaveLength(5); // Both buttons, the inline link and the footer.
      expect(mail.html.split('/status?applicationId=')).toHaveLength(5);
      expect(mail.html).not.toContain('checkout.stripe.com');
    }
    it('A2 keeps zero distinct from null and skips both notices', async () => {
      const zero = await (await setFee(0)).json();
      expect(zero).toMatchObject({ amount: 0, notice: 'skipped' });
      expect(Number(await fee())).toBe(0);
      expect(await (await setFee(null, 0, zero.updated_at)).json()).toMatchObject({
        amount: null,
        notice: 'skipped',
      });
      expect(await fee()).toBeNull();
      expect((await audit()).map((r) => r.changes.notice)).toEqual(['skipped', 'skipped']);
      expect(test.send).not.toHaveBeenCalled();
    });
    it('A3 accepts only changed, in-range amounts on the expected version', async () => {
      for (const invalid of [-1, 0.01, 1000000]) expect((await setFee(invalid)).status).toBe(400);
      expect((await setFee(10000)).status).toBe(409);
      expect((await setFee(999999, 10001)).status).toBe(409);
      expect((await setFee(999999, 10000, '2025-12-21T00:00:00Z')).status).toBe(409);
      expect(test.send).not.toHaveBeenCalled();
      expect((await setFee(999999)).status).toBe(200);
      expect(Number(await fee())).toBe(999999);
    });
    it.each([
      ['submitted', 'paid'],
      ['submitted', 'refunded'],
      ['processing', 'pending'],
      ['completed', 'pending'],
      ['cancelled', 'pending'],
    ])('A4 locks %s + %s even after the drawer opens', async (status, payment) => {
      await admin`update public.fce_applications set status=${status},payment_status=${payment}`;
      for (const next of [9550, null]) expect((await setFee(next)).status).toBe(409);
      expect(Number(await fee())).toBe(10000);
      expect(await audit()).toHaveLength(0);
      expect(test.send).not.toHaveBeenCalled();
    });
    it('denies other offices and cases superseded by a current evaluation', async () => {
      await admin`update public.fce_applications set office='Miami'`;
      expect((await setFee(9550)).status).toBe(403);
      await admin`update public.fce_applications set office='Boston'`;
      await admin`insert into aet.aet_core_applications values (${id},'evaluation')`;
      expect((await setFee(9550)).status).toBe(403);
      expect(test.send).not.toHaveBeenCalled();
    });
    it('saves an unassigned case only within scope and holds mail without a verified office', async () => {
      await admin`update public.fce_applications set office=null, due_amount=null`;
      expect((await setFee(100, null, updated, null)).status).toBe(403);
      await admin`update aet_private.staff_accounts set include_unassigned=true`;
      const result = await (await setFee(100, null, updated, null)).json();
      expect(result).toMatchObject({ amount: 100, notice: 'failed' });
      expect(test.send).not.toHaveBeenCalled();
    });
    it('A5 rolls back a failed audit, but never repeats a committed edit when mail fails', async () => {
      await admin`update aet_private.staff_accounts set email=null`;
      expect((await setFee(9550)).status).toBe(503);
      expect(Number(await fee())).toBe(10000);
      expect(test.send).not.toHaveBeenCalled();
      await admin`update aet_private.staff_accounts set email='staff@example.invalid'`;
      test.send.mockRejectedValueOnce(new Error('transport unavailable'));
      expect(await (await setFee(9550)).json()).toMatchObject({ amount: 9550, notice: 'failed' });
      expect((await setFee(9550)).status).toBe(409);
      expect(Number(await fee())).toBe(9550);
      expect((await audit()).map((r) => r.changes.notice)).toEqual(['failed']);
      expect(test.send).toHaveBeenCalledTimes(1);
    });
  });
});
