import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';
import Stripe from 'stripe';
import { checkoutTotal } from '@/lib/application/checkout-pricing';
import {
  handleLegacyPaymentEvent,
  legacyAction,
  legacyLinkPaid,
  legacyPaymentState,
  runLegacyAction,
} from '@/lib/customer-status/legacy-checkout';
import { POST } from '@/app/api/customer-status/payment/route';
import { POST as bosWebhook } from '@/app/api/stripe/webhook/bos/route';
import { legacyBalance } from '@/lib/customer-status/payment';

const m = vi.hoisted(() => ({
  sql: undefined as postgres.Sql | undefined,
  live: true,
  create: vi.fn(),
  retrieve: vi.fn(),
  expire: vi.fn(),
  intent: vi.fn(),
  client: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/preeval/db', () => ({ db: () => m.sql! }));
vi.mock('@/lib/application-core/compact-files', () => ({ compact: () => true }));
vi.mock('@/lib/preeval/production', () => ({
  productionMode: () => m.live,
  productionOrigin: () => 'https://www.example.invalid',
}));
vi.mock('@/lib/preeval/payment-mode', () => ({
  preEvaluationPaymentMode: () => 'live',
  preEvaluationWebhookSecret: () => 'synthetic',
}));
vi.mock('@/lib/application-release', () => ({ applicationUnavailableResponse: () => null }));
vi.mock('@/lib/preeval/auth', () => ({ sameOrigin: vi.fn(), limit: vi.fn() }));
vi.mock('@/lib/evaluation-application/email', () => ({ flushFormalEmails: vi.fn() }));
vi.mock('@/lib/evaluation-application/payments', () => ({ handleStripeEvent: vi.fn() }));
vi.mock('@/lib/application-core/stripe-accounts', async (original) => ({
  ...(await original<typeof import('@/lib/application-core/stripe-accounts')>()),
  verifiedStripeClient: m.client,
  bosWebhookSecret: () => 'whsec_synthetic',
}));

const id = '56afcb99-ab6e-45de-94f5-bef07bb3dce7';
const input = {
  applicationId: id,
  action: 'stripe',
  locale: 'zh',
  expectedAmount: 12550,
  expectedOffice: 'Boston',
} as const;
const mockUrl = 'https://checkout.stripe.com/c/pay/cs_live_synthetic';
const request = (body: object, path = '') =>
  POST(
    new Request('https://www.example.invalid/api/customer-status/payment' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

it('never accepts charge instructions, a merchant or a forged payment from a browser', () => {
  expect(legacyAction.parse({ ...input, applicationId: id.toUpperCase() }).applicationId).toBe(id);
  for (const extra of [
    { amount: 1 },
    { merchant: 'main' },
    { payment: 'paid' },
    { source: 'live' },
    { url: mockUrl },
  ])
    expect(legacyAction.safeParse({ ...input, ...extra }).success).toBe(false);
  expect(
    legacyAction.safeParse({ action: 'reconcile', applicationId: id, session_id: 'cs_fake' }).success,
  ).toBe(false);
});
it('disallows missing or expired windows, unsettled estimates and non-payable records', () => {
  const now = Date.now();
  const record = {
    office: 'Miami',
    amount: 10000,
    payment: 'pending',
    status: 'submitted',
    submitted: new Date(now - 1000).toISOString(),
  };
  expect(legacyBalance(record, now)?.amount).toBe(10000);
  for (const update of [
    { office: 'Unknown' },
    { amount: 0 },
    { amount: null },
    { amount: -1 },
    { amount: 4.2 },
    { submitted: '' },
    { submitted: new Date(now - 48 * 3600000).toISOString() },
    { status: 'cancelled' },
    { status: 'completed' },
    { payment: 'expired' },
    { payment: 'paid' },
    { payment: 'refunded' },
    { payment: 'partially_refunded' },
  ])
    expect(legacyBalance({ ...record, ...update }, now)).toBeNull();
});

const bin = process.env.APPLICATION_CORE_TEST_PG_BIN;
describe.skipIf(!bin)('Historical Status settlement with disposable PostgreSQL and mocked Stripe', () => {
  let dir: string,
    admin: postgres.Sql,
    started = false,
    session: any,
    charge: any,
    attemptedKey: string;
  const run = (program: string, args: string[]) =>
    execFileSync(join(bin!, program), ['-D', join(dir, 'data'), ...args], { stdio: 'pipe', timeout: 30000 });
  const getCase = async () => (await admin`select * from public.fce_applications where id=${id}`)[0];
  const payment = async () => (await admin`select * from aet.aet_payments`)[0];
  const event = (type = 'checkout.session.completed', object = session) =>
    ({ id: 'evt_synthetic', type, livemode: true, data: { object } }) as Stripe.Event;
  function complete() {
    session = {
      ...session,
      status: 'complete',
      payment_status: 'paid',
      payment_intent: 'pi_synthetic',
      url: null,
    };
    charge = {
      id: 'ch_synthetic',
      metadata: session.metadata,
      amount: session.amount_total,
      captured: true,
      amount_captured: session.amount_total,
      amount_refunded: 0,
      currency: 'usd',
      livemode: true,
      paid: true,
      payment_intent: session.payment_intent,
      created: Math.floor(Date.now() / 1000),
    };
    m.intent.mockImplementation(async () => ({
      id: session.payment_intent,
      livemode: true,
      currency: 'usd',
      amount: session.amount_total,
      amount_received: session.amount_total,
      metadata: session.metadata,
      status: 'succeeded',
      latest_charge: charge,
    }));
  }
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'status-pay-'));
    run('initdb', ['-U', 'owner', '-A', 'trust', '--locale=C', '--encoding=UTF8']);
    run('pg_ctl', ['-l', join(dir, 'pg.log'), '-o', `-F -k ${dir} -h '' -p 55459`, '-w', 'start']);
    started = true;
    const conn = { host: dir, database: 'postgres', port: 55459, onnotice: () => {}, prepare: false };
    admin = postgres({ ...conn, username: 'owner', max: 1 });
    const init = readFileSync('scripts/database/initialize-production.sql', 'utf8');
    await admin.unsafe(`
      create role aet_runtime login; create role anon; create role authenticated;
      create role aet_crm_runtime; create role aet_preview_runtime; create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create schema aet_crm; create schema aet_private;
      create table aet_private.staff_accounts(auth_user_id uuid primary key,active boolean,offices text[],include_unassigned boolean);
      create table public.aet_core_applications(id uuid primary key);
      create table public.fce_applications(id uuid primary key,status text,payment_status text,office text,
        due_amount numeric,submitted_at timestamptz,paid_at timestamptz,payment_id text,updated_at timestamptz);
      alter table public.fce_applications enable row level security;
    `);
    await admin.unsafe(init);
    await admin.unsafe(readFileSync('scripts/database/crm-local-current.sql', 'utf8'));
    await admin.unsafe(readFileSync('scripts/database/legacy-status-payment.sql', 'utf8'));
    m.sql = postgres({ ...conn, username: 'aet_runtime' });
    vi.stubEnv('STATUS_LEGACY_PAYMENTS', 'true');
    vi.stubEnv('APPLICATION_CORE_PROVIDER_ACCOUNT', 'acct_synthetic');
    vi.stubEnv('APPLICATION_CORE_PROVIDER_ACCOUNT_BOS', 'acct_bos');
  }, 40000);
  afterAll(async () => {
    vi.unstubAllEnvs();
    await m.sql?.end();
    await admin?.end();
    if (started) run('pg_ctl', ['-m', 'immediate', '-w', 'stop']);
    if (dir) rmSync(dir, { recursive: true, force: true });
  });
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv('STATUS_LEGACY_PAYMENTS', 'true');
    m.live = true;
    session = null;
    attemptedKey = '';
    await admin`truncate public.fce_applications,aet.aet_payments,aet.aet_core_applications cascade`;
    await admin`insert into public.fce_applications values(${id},'submitted','pending','Boston',125.50,now()-interval '1 hour')`;
    m.client.mockResolvedValue({
      checkout: { sessions: { create: m.create, retrieve: m.retrieve, expire: m.expire } },
      paymentIntents: { retrieve: m.intent },
    });
    m.expire.mockImplementation(async () => (session = { ...session, status: 'expired', url: null }));
    m.create.mockImplementation(async (data, options) => {
      if (attemptedKey) expect(options.idempotencyKey).toBe(attemptedKey);
      attemptedKey = options.idempotencyKey;
      return (session ??= {
        id: 'cs_live_synthetic',
        livemode: true,
        status: 'open',
        payment_status: 'unpaid',
        mode: 'payment',
        currency: 'usd',
        amount_total: checkoutTotal(12550),
        metadata: data.metadata,
        url: mockUrl,
      });
    });
    m.retrieve.mockImplementation(async () => session);
  });
  it('rejects end-user context even on a connection with backend privileges', async () => {
    await runLegacyAction(input);
    const receipt = await payment();
    await admin`update aet.aet_payments set payment_status='paid', paid_at=now(),
      payment_intent_id='pi_synthetic' where id=${receipt.id}`;
    await m.sql!.begin(async (tx) => {
      await tx`select set_config('request.jwt.claim.sub', ${id}, true)`;
      expect(await tx`select * from aet_status_payment.lock_case(${id})`).toHaveLength(0);
      const [result] = await tx`select aet_status_payment.apply_receipt(${receipt.id}) as applied`;
      expect(result.applied).toBe(false);
    });
    expect((await getCase()).payment_status).toBe('pending');
    expect(await m.sql!`select * from aet_status_payment.lock_case(${id})`).toHaveLength(1);
    const [result] = await m.sql!`select aet_status_payment.apply_receipt(${receipt.id}) as applied`;
    expect(result.applied).toBe(true);
  });
  it('limits checkout uniqueness to active or settled historical payments for the same ID', async () => {
    const insert = (status: string, source = 'legacy-formal-status') =>
      admin`insert into aet.aet_payments (source, amount_cents, payment_status, payer_snapshot)
        values (${source}, 12550, ${status}, jsonb_build_object('legacyId', ${id}::text))`;
    await insert('expired');
    await insert('failed');
    await insert('pending', 'formal-evaluation');
    for (const status of ['creating', 'open', 'pending', 'paid', 'partially_refunded', 'refunded']) {
      await insert(status);
      await expect(insert('creating')).rejects.toMatchObject({
        code: '23505',
        constraint_name: 'legacy_status_one_checkout',
      });
      await admin`delete from aet.aet_payments where source='legacy-formal-status' and payment_status=${status}`;
    }
  });
  it('isolates the old case, refuses Preview, and never grants direct updates', async () => {
    await expect(m.sql!`update public.fce_applications set payment_status='paid'`).rejects.toMatchObject({
      code: '42501',
    });
    expect((await request(input, '?source=preview')).status).toBe(403);
    m.live = false;
    expect((await request(input)).status).toBe(403);
    m.live = true;
    await admin`insert into aet.aet_core_applications(id,primary_service) values(${id},'evaluation')`;
    expect((await request(input)).status).toBe(409);
    expect(m.client).not.toHaveBeenCalled();
  });
  it('rejects a stale amount or office, an expired payment and zero or missing quotes', async () => {
    for (const update of [{ expectedAmount: 1 }, { expectedOffice: 'Miami' }])
      expect((await request({ ...input, ...update })).status).toBe(409);
    for (const amount of [null, 0, 1.234]) {
      await admin`update public.fce_applications set due_amount=${amount}`;
      expect((await request(input)).status).toBe(409);
    }
    await admin`update public.fce_applications set due_amount=125.50,submitted_at=now()-interval '49 hours'`;
    expect((await request(input)).status).toBe(409);
    expect(m.create).not.toHaveBeenCalled();
  });
  it('shows a live formal transfer to the assigned office in the read-only local CRM reader', async () => {
    await admin`insert into aet_private.staff_accounts values (${id},true,array['Boston'],false)`;
    await admin`insert into aet.aet_core_applications(id,office,primary_service,status) values(${id},'Boston','evaluation','submitted')`;
    await admin`insert into aet.aet_service_detail(application_id,service_type,details,amount_cents) values(${id},'evaluation','{}',12550)`;
    await admin`insert into aet.aet_payments(application_id,amount_cents,provider,provider_mode,source,payment_status,payment_id)
      values(${id},12550,'zelle','live','formal-evaluation','pending','AET-0123456789AB')`;
    const read = () =>
      admin`select payment_status,detail->>'zelle_memo' as memo from aet_crm.current_applications(${id},${id})`;
    expect(await read()).toMatchObject([{ payment_status: 'pending', memo: 'AET-0123456789AB' }]);
    await admin`update aet.aet_payments set payment_status='paid',paid_at=now()`;
    expect((await read())[0].payment_status).toBe('paid');
    await admin`update aet_private.staff_accounts set offices=array['Miami']`;
    expect(await read()).toHaveLength(0);
  });
  it('routes Zelle by the saved office without writing a receipt', async () => {
    const first = await runLegacyAction({ ...input, action: 'zelle' });
    await admin`update public.fce_applications set office='San Francisco'`;
    const second = await runLegacyAction({ ...input, action: 'zelle', expectedOffice: 'San Francisco' });
    expect(first).toHaveProperty('email');
    expect(first).not.toEqual(second);
    expect(await payment()).toBeUndefined();
    expect((await getCase()).payment_status).toBe('pending');
    expect(m.client).not.toHaveBeenCalled();
  });
  it('binds one pending Zelle report to the legacy case and blocks a second payment', async () => {
    const details = await runLegacyAction({ ...input, action: 'zelle' });
    if (!('memo' in details)) throw new Error('Missing memo');
    expect(details.memo).toMatch(/^AET-[A-F0-9]{12}$/);
    const report = { ...input, action: 'reportZelle', memo: details.memo } as const;
    await expect(runLegacyAction({ ...report, memo: 'AET-000000000000' })).rejects.toMatchObject({
      code: 'payment_changed',
    });
    expect(await runLegacyAction(report)).toEqual({ reported: true });
    expect(await runLegacyAction(report)).toEqual({ reported: true });
    expect(await legacyPaymentState(id)).toBe('reported');
    expect(await payment()).toMatchObject({
      provider: 'zelle',
      payment_status: 'pending',
      amount_cents: input.expectedAmount,
      payment_id: details.memo,
      payer_snapshot: { legacyId: id, office: 'Boston' },
    });
    expect((await getCase()).payment_status).toBe('pending');
    await expect(runLegacyAction(input)).rejects.toMatchObject({ code: 'payment_changed' });
    expect(m.create).not.toHaveBeenCalled();
  });
  it('requires enough time for a new Checkout but keeps Zelle available', async () => {
    await admin`update public.fce_applications set submitted_at=now()-interval '47 hours 45 minutes'`;
    expect((await request(input)).status).toBe(409);
    expect((await request({ ...input, action: 'zelle' })).status).toBe(200);
    expect(m.create).not.toHaveBeenCalled();
  });
  it('requires confirmed expiry before switching from Stripe to Zelle', async () => {
    await runLegacyAction(input);
    const change = { ...input, action: 'switchToZelle' } as const;
    m.expire.mockResolvedValueOnce(session);
    expect((await request(change)).status).toBe(409);
    expect(await legacyPaymentState(id)).toBe('active');
    expect(await runLegacyAction(change)).toHaveProperty('email');
    expect(m.expire).toHaveBeenCalledWith(session.id);
    expect(await legacyPaymentState(id)).toBe('ready');
    expect((await getCase()).payment_status).toBe('pending');
  });
  it('settles a racing card payment instead of disclosing transfer instructions', async () => {
    await runLegacyAction(input);
    complete();
    const response = await request({ ...input, action: 'switchToZelle' });
    expect(response.status).toBe(409);
    expect(await response.json()).not.toHaveProperty('email');
    expect(m.expire).not.toHaveBeenCalled();
    expect((await getCase()).payment_status).toBe('paid');
  });
  it('replays the same checkout parameters after an interrupted creation', async () => {
    m.create.mockRejectedValueOnce(new Error('response lost'));
    expect((await request(input)).status).toBe(503);
    expect(await runLegacyAction({ ...input, locale: 'es' })).toEqual({ url: mockUrl });
    expect(m.create.mock.calls[0]).toEqual(m.create.mock.calls[1]);
    expect(await admin`select id from aet.aet_payments`).toHaveLength(1);
  });
  it('leaves no reservation on account failure and can release an undelivered checkout', async () => {
    m.client.mockRejectedValueOnce(new Error('account error'));
    expect((await request(input)).status).toBe(503);
    expect(await payment()).toBeUndefined();
    m.create.mockRejectedValueOnce(new Error('provider unavailable'));
    expect((await request(input)).status).toBe(503);
    expect((await request({ ...input, action: 'switchToZelle' })).status).toBe(200);
    expect(await legacyPaymentState(id)).toBe('ready');
  });
  it('shares a reservation across clicks and confirms a signed BOS receipt only once', async () => {
    expect(await legacyPaymentState(id)).toBe('ready');
    const urls = await Promise.all([runLegacyAction(input), runLegacyAction(input)]);
    expect(urls).toEqual([{ url: mockUrl }, { url: mockUrl }]);
    expect(await legacyPaymentState(id)).toBe('active');
    expect(m.client).toHaveBeenCalledWith('bos');
    expect((await admin`select id from aet.aet_payments`).length).toBe(1);
    expect(m.create.mock.calls[0][0].success_url).toContain('/zh/status?applicationId=' + id);
    expect(m.create.mock.calls[0][0].metadata.applicationId).toBeUndefined();
    expect((await request({ ...input, action: 'zelle' })).status).toBe(409);
    complete();
    const payload = JSON.stringify(event());
    const post = (signature: string) =>
      bosWebhook(
        new Request('https://www.example.invalid/api/stripe/webhook/bos', {
          method: 'POST',
          headers: { 'stripe-signature': signature },
          body: payload,
        }),
      );
    expect((await post('invalid')).status).toBe(400);
    const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_synthetic' });
    expect((await post(signature)).status).toBe(200);
    const first = await getCase();
    expect(first).toMatchObject({
      payment_id: 'pi_synthetic',
      payment_status: 'paid',
      status: 'submitted',
      due_amount: '125.50',
    });
    expect((await post(signature)).status).toBe(200);
    expect(await getCase()).toEqual(first);
    expect(await legacyLinkPaid(id, 'Boston', input.expectedAmount)).toBe(true);
    expect(await legacyLinkPaid(id, 'Boston', input.expectedAmount + 1)).toBe(false);
    expect((await request(input)).status).toBe(409);
  });
  it('blocks wrong-account and wrong-amount events and settles on a verified return', async () => {
    await admin`update public.fce_applications set office='Miami'`;
    await runLegacyAction({ ...input, expectedOffice: 'Miami' });
    complete();
    await expect(handleLegacyPaymentEvent(event(), 'bos')).rejects.toMatchObject({ code: 'invalid_payment' });
    session.amount_total++;
    await expect(handleLegacyPaymentEvent(event(), 'main')).rejects.toMatchObject({
      code: 'invalid_payment',
    });
    expect((await getCase()).payment_status).toBe('pending');
    session.amount_total--;
    await runLegacyAction({ action: 'reconcile', applicationId: id });
    expect((await getCase()).payment_status).toBe('paid');
  });
  it('keeps a late receipt for review when the office revises the amount', async () => {
    await runLegacyAction(input);
    complete();
    await admin`update public.fce_applications set due_amount=150`;
    await handleLegacyPaymentEvent(event(), 'bos');
    expect((await getCase()).payment_status).toBe('pending');
    expect((await payment()).notes).toMatch(/review/);
    expect(await legacyPaymentState(id)).toBe('review');
    expect((await request({ ...input, expectedAmount: 15000 })).status).toBe(409);
  });
  it('rejects a short capture even if the session total matches', async () => {
    await runLegacyAction(input);
    complete();
    charge.amount_captured--;
    await expect(handleLegacyPaymentEvent(event(), 'bos')).rejects.toMatchObject({ code: 'invalid_payment' });
    expect((await getCase()).payment_status).toBe('pending');
  });
  it('keeps callbacks working after disabling checkout without changing a staff preset', async () => {
    await admin`update public.fce_applications set paid_at=now()-interval '15 minutes'`;
    const preset = (await getCase()).paid_at;
    await runLegacyAction(input);
    vi.stubEnv('STATUS_LEGACY_PAYMENTS', 'false');
    expect(await legacyPaymentState(id)).toBe('unavailable');
    await expect(runLegacyAction(input)).rejects.toMatchObject({ code: 'legacy_read_only' });
    complete();
    expect(await handleLegacyPaymentEvent(event(), 'bos')).toBe(true);
    expect(await getCase()).toMatchObject({ payment_status: 'paid', paid_at: preset });
  });
  it('retains a competing manual payment and flags the card receipt for review', async () => {
    await runLegacyAction(input);
    complete();
    await admin`update public.fce_applications set payment_status='paid',payment_id='manual'`;
    await handleLegacyPaymentEvent(event(), 'bos');
    expect((await getCase()).payment_id).toBe('manual');
    expect(await legacyPaymentState(id)).toBe('review');
  });
  it('never reopens a refund after a delayed completion', async () => {
    await runLegacyAction(input);
    complete();
    charge.amount_refunded = 500;
    await handleLegacyPaymentEvent(event('charge.refunded', charge), 'bos');
    expect((await payment()).payment_status).toBe('partially_refunded');
    expect(await legacyPaymentState(id)).toBe('partial');
    charge.amount_refunded = session.amount_total;
    await handleLegacyPaymentEvent(event('charge.refunded', { ...charge, metadata: {} }), 'bos');
    charge.amount_refunded = 0;
    await handleLegacyPaymentEvent(event(), 'bos');
    expect((await getCase()).payment_status).toBe('refunded');
    expect((await payment()).payment_status).toBe('refunded');
    expect(await legacyLinkPaid(id, 'Boston', input.expectedAmount)).toBe(false);
  });
  it('expires just the checkout, keeping the original payment window', async () => {
    await runLegacyAction(input);
    session.status = 'expired';
    await handleLegacyPaymentEvent(event('checkout.session.expired'), 'bos');
    expect((await getCase()).payment_status).toBe('pending');
    expect(await legacyPaymentState(id)).toBe('ready');
  });
});
