import { historyBatchMigration } from '../scripts/database/crm-history-batch';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import Stripe from 'stripe';
import * as ga4 from '../lib/ga4-purchase';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (key: string) => ({
    value: key === '_ga' ? 'GA1.1.123.456' : 'GS2.1.s1700000000$o2',
  }) }),
}));
const bos = vi.hoisted(() => ({
  create: vi.fn(), retrieve: vi.fn(), intent: vi.fn(), account: vi.fn(), list: vi.fn(), expire: vi.fn(),
}));
const m = vi.hoisted(() => ({ sql: undefined as ReturnType<typeof postgres> | undefined,
  create: vi.fn(), retrieve: vi.fn(), intent: vi.fn(), account: vi.fn(), list: vi.fn(), expire: vi.fn() }));
vi.mock('../lib/preeval/db', async () => {
  const { convergedTableName } = await import('../lib/application-core/convergence-mode');
  const { businessTableName } = await import('../lib/preeval/config');
  return { db: () => m.sql!, table: (name: string) => m.sql!(convergedTableName(m.sql!, name) || businessTableName(name)), audit: async () => {} };
});
vi.mock('next/server', async original => ({ ...await original<typeof import('next/server')>(), after: () => {} }));
vi.mock('stripe', async original => {
  const actual = await original<typeof import('stripe')>();
  return { default: class extends actual.default {
    constructor(...args: ConstructorParameters<typeof actual.default>) {
      super(...args);
      const account = args[0] === 'rk_live_synthetic_bos' || args[0] === 'rk_test_synthetic_bos' ? bos : m;
      this.accounts.retrieve = account.account;
      this.checkout.sessions.create = account.create;
      this.checkout.sessions.retrieve = account.retrieve;
      this.checkout.sessions.list = account.list;
      this.checkout.sessions.expire = account.expire;
      this.paymentIntents.retrieve = account.intent;
    }
  }};
});
import { configuration, businessTableName } from '../lib/preeval/config';
import { coreRuntimeConfiguration, coreSchema, assertCoreConnection } from '../lib/application-core/connection';
import { activateSixTableRuntime } from '../lib/application-core/convergence-mode';
import { applicationRecipient } from '../lib/preeval/recipients';
import { preEvaluationPaymentMode, preEvaluationWebhookSecret } from '../lib/preeval/payment-mode';
import { stripeClient, verifiedPreEvaluationStripeClient, handleStripeEvent, checkout, applyCheckout, cancelApplication } from '../lib/preeval/payments';
import { emailDispatchEnabled, applicationEmail, flushEmails, renderQueuedEmail } from '../lib/preeval/email';
import { submitConverged, readConverged, saveResult, publishConverged } from '../lib/application-core/converged-store';
import { preEvaluationZelle, reviewPreEvaluationZelle } from '../lib/application-core/pre-evaluation-zelle';
import { application as preEvaluationApplication } from '../lib/preeval/service';
import { compactNotificationRows } from '../lib/application-core/compact-notifications';
import { createCoreShadowReader } from '../lib/application-core/reader';
import { formalCore, formalApplication, readFormal } from '../lib/application-core/formal-store';
import { checkoutFormalCore, reconcileFormalCore, cancelFormalCore } from '../lib/application-core/formal-payments';
import { bosWebhookSecret, formalMerchant, verifiedStripeClient } from '../lib/application-core/stripe-accounts';
import { POST as bosCallback } from '../app/api/stripe/webhook/bos/route';
import { POST as statusLookup } from '../app/api/customer-status/route';
import { applicationFolder } from '../lib/dropbox/paths';
import { WORKSPACE_PAGE_SIZE } from '../lib/crm/contracts';
import { requestMatchesApplicationOrigin } from '../lib/preview-environment';
import { staffConfiguration } from '../lib/staff/config';
import { TOTAL_CENTS } from '../lib/preeval/domain';
import { POST } from '../app/api/pre-evaluation/[...path]/route';

const env = {
  APPLICATIONS_ENABLED: 'true', APP_ENV: 'production', APP_ORIGIN: 'https://app.americantranslationservice.com',
  APPLICATION_DATABASE_MODE: 'production', APPLICATION_CORE_MODE: 'six-production',
  APPLICATION_DATABASE_URL: 'postgresql://aet_runtime.qrxztgdemfodemlcabcq:synthetic@aws-0-us-west-1.pooler.supabase.com:6543/postgres',
  APPLICATION_TEST_EMAIL: 'test-only@example.invalid', APPLICATION_CORE_PROVIDER_ACCOUNT: 'acct_synthetic_live',
  VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main',
  STAFF_LEGACY_MIGRATION_ENABLED: 'false', STAFF_AUTH_CUTOVER_ENABLED: 'false',
  PREEVAL_STRIPE_MODE: 'live', STRIPE_LIVE_SECRET_KEY: 'sk_live_synthetic_never_sent',
  STRIPE_TEST_SECRET_KEY: 'sk_test_synthetic_never_sent',
  APPLICATION_CORE_PROVIDER_ACCOUNT_BOS: 'acct_synthetic_bos',
  STRIPE_TEST_SECRET_KEY_BOS: 'rk_test_synthetic_bos', STRIPE_LIVE_SECRET_KEY_BOS: 'rk_live_synthetic_bos',
  STRIPE_TEST_WEBHOOK_SECRET_BOS: 'whsec_bos_test', STRIPE_LIVE_WEBHOOK_SECRET_BOS: 'whsec_bos_live',
  PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET: 'whsec_synthetic_live_never_sent', STRIPE_TEST_WEBHOOK_SECRET: 'whsec_synthetic_test',
  PREEVAL_EMAIL_ENABLED: 'true', RESEND_DEFAULT_FROM_NAME: 'AET', RESEND_DEFAULT_FROM_ADDRESS: 'sender@example.invalid',
  SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'synthetic', STAFF_AUTH_DATABASE_URL: 'synthetic',
};
function productionEnv() { for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value); }
beforeEach(() => {
  productionEnv();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('External network forbidden')));
  for (const mock of Object.values(bos)) mock.mockReset();
  bos.account.mockResolvedValue({ id:env.APPLICATION_CORE_PROVIDER_ACCOUNT_BOS });
  m.account.mockReset().mockResolvedValue({ id: 'acct_synthetic_live' });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('explicit pre-evaluation release configuration (no providers contacted)', () => {
  it('selects the private six-table target and real stored recipient', () => {
    expect(configuration()).toMatchObject({ production: true, cloudPreview: false, recipient: '' });
    expect(coreSchema()).toBe('aet');
    expect(coreRuntimeConfiguration()).toMatchObject({ sixTables: true, production: true });
    expect(applicationRecipient(' Customer@Example.com ')).toBe('customer@example.com');
    expect(() => applicationRecipient('bad-email')).toThrow();
    expect(() => businessTableName('preeval.applications')).toThrow('six-table');
    expect(staffConfiguration().origin).toBe(env.APP_ORIGIN);
  });
  it.each([
    ['VERCEL_ENV', 'preview'], ['VERCEL_GIT_COMMIT_REF', 'dev'], ['VERCEL', ''],
    ['APP_ENV', 'preview'], ['APPLICATION_CORE_MODE', 'six-preview'], ['APPLICATION_DATABASE_MODE', 'cloud-preview'],
    ['STAFF_AUTH_CUTOVER_ENABLED', 'true'], ['STAFF_LEGACY_MIGRATION_ENABLED', 'true'],
    ['APP_ORIGIN', 'https://other.vercel.app'], ['APP_ORIGIN', 'http://app.americantranslationservice.com'],
    ['APP_ORIGIN', env.APP_ORIGIN + '/path'],
    ['APPLICATION_DATABASE_URL', env.APPLICATION_DATABASE_URL.replace('aet_runtime.', 'aet_preview_runtime.')],
    ['APPLICATION_DATABASE_URL', env.APPLICATION_DATABASE_URL.replace('aet_runtime.', 'postgres.')],
    ['APPLICATION_DATABASE_URL', env.APPLICATION_DATABASE_URL.replace('qrxztgdemfodemlcabcq', 'wrongproject')],
  ])('rejects mixed or unsafe configuration: %s', (key, value) => {
    vi.stubEnv(key, value); expect(configuration).toThrow();
  });
  it('does not require the test mailbox in Production', () => {
    vi.stubEnv('APPLICATION_TEST_EMAIL', ''); expect(configuration().production).toBe(true);
  });
  it('maps only supported offices and rejects missing office data', () => {
    for (const office of ['Miami','Los Angeles','San Francisco']) expect(formalMerchant(office)).toBe('main');
    for (const office of ['Boston','New York']) expect(formalMerchant(office)).toBe('bos');
    expect(() => formalMerchant('')).toThrow('payment_office_unavailable');
  });
  it('keeps Preview recipients and test keys even with a live key present', async () => {
    for (const [key, value] of Object.entries({ APP_ENV:'preview', APP_ORIGIN:'https://synthetic.vercel.app',
      APPLICATION_DATABASE_MODE:'cloud-preview', APPLICATION_CORE_MODE:'six-preview',
      APPLICATION_DATABASE_URL:env.APPLICATION_DATABASE_URL.replace('aet_runtime.', 'aet_preview_runtime.'),
      VERCEL_ENV:'preview', VERCEL_GIT_COMMIT_REF:'dev', VERCEL_BRANCH_URL:'synthetic.vercel.app',
      PREEVAL_STRIPE_MODE:'test', PREEVAL_STRIPE_TEST_ENABLED:'true' })) vi.stubEnv(key, value);
    expect(applicationRecipient('customer@example.com')).toBe(env.APPLICATION_TEST_EMAIL);
    expect(preEvaluationPaymentMode()).toBe('test');
    expect(preEvaluationWebhookSecret()).toBe(env.STRIPE_TEST_WEBHOOK_SECRET);
    expect(stripeClient('pre-evaluation')).toBeDefined();
    expect(bosWebhookSecret()).toBe(env.STRIPE_TEST_WEBHOOK_SECRET_BOS);
    await verifiedStripeClient('bos');
    expect(bos.account).toHaveBeenCalledOnce();
    vi.stubEnv('STRIPE_TEST_SECRET_KEY_BOS',env.STRIPE_LIVE_SECRET_KEY_BOS);
    await expect(verifiedStripeClient('bos')).rejects.toThrow('Only Stripe test keys');
    vi.stubEnv('PREEVAL_STRIPE_TEST_ENABLED','false');
    await expect(verifiedStripeClient('bos')).rejects.toThrow('External services are disabled');
    vi.stubEnv('PREEVAL_STRIPE_MODE', 'live'); expect(() => stripeClient('pre-evaluation')).toThrow('mode');
  });
  it('requires live mode, live keys and a dedicated live signing secret', () => {
    expect(preEvaluationWebhookSecret()).toBe(env.PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET);
    vi.stubEnv('PREEVAL_STRIPE_MODE', 'test'); expect(() => stripeClient('pre-evaluation')).toThrow('mode');
    vi.stubEnv('PREEVAL_STRIPE_MODE', 'live');
    vi.stubEnv('STRIPE_LIVE_SECRET_KEY', 'sk_test_wrong'); expect(() => stripeClient('pre-evaluation')).toThrow('Only Stripe live');
    vi.stubEnv('PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET', ''); expect(preEvaluationWebhookSecret).toThrow('Missing');
    expect(() => stripeClient('formal-evaluation')).toThrow('not enabled');
  });
  it('verifies the real account before permitting a live Checkout call', async () => {
    await verifiedPreEvaluationStripeClient(); expect(m.account).toHaveBeenCalledTimes(1);
    m.account.mockResolvedValue({ id:'acct_wrong' });
    await expect(verifiedPreEvaluationStripeClient()).rejects.toThrow('account');
  });
  it('rejects a test event in Production before accessing the database', async () => {
    await expect(handleStripeEvent({livemode:false} as Stripe.Event)).rejects.toThrow('test_event_rejected');
  });
  it('uses a private Production document root and only the canonical form origin', () => {
    const id = randomUUID();
    const identity = { id, kind:'pre-evaluation' as const, office:'Miami' as const,
      fullName:'Synthetic Applicant', folderKey:id, submittedAt:'2026-11-11' };
    expect(applicationFolder(identity)).toBe(`/Team Files/AET2026/Miami/Synthetic Applicant - ${id}`);
    expect(applicationFolder({...identity,office:'Boston'})).toBe(`/AET/Boston/Synthetic Applicant - ${id}`);
    expect(applicationFolder({...identity,kind:'evaluation',office:'New York'})).toBe(`/AET/New York/Synthetic Applicant - ${id}`);
    expect(requestMatchesApplicationOrigin(env.APP_ORIGIN, env.APP_ORIGIN)).toBe(true);
    expect(requestMatchesApplicationOrigin('https://synthetic.vercel.app', env.APP_ORIGIN)).toBe(false);
  });
  it('requires explicit email enablement and one application scope', () => {
    expect(emailDispatchEnabled(randomUUID())).toBe(true);
    expect(emailDispatchEnabled()).toBe(false);
    vi.stubEnv('PREEVAL_EMAIL_ENABLED', 'false'); expect(emailDispatchEnabled(randomUUID())).toBe(false);
  });
});

const pg = process.env.APPLICATION_CORE_TEST_PG_BIN;
describe.skipIf(!pg)('Production runtime rehearsal on an owned local PostgreSQL cluster', () => {
  let dir: string, started = false, admin: ReturnType<typeof postgres>, runtime: ReturnType<typeof postgres>;
  const sessions = new Map<string, Stripe.Checkout.Session>();
  const input = () => ({ requestId:randomUUID(), email:'applicant@example.invalid', firstName:'Synthetic', middleName:'',
    lastName:'Applicant', country:'US', locale:'en', schoolName:'Synthetic University', countryOfStudy:'US',
    degreeObtained:'Bachelor', startDate:'2018-09', endDate:'2022-06', terms:true, uploadsPending:false });
  beforeAll(async () => {
    productionEnv();
    dir=mkdtempSync(join(tmpdir(),'aet-production-runtime-'));
    execFileSync(join(pg!,'initdb'),['-D',join(dir,'data'),'-U','core_rehearsal','-A','trust','--locale=C','--encoding=UTF8'],{stdio:'pipe'});
    execFileSync(join(pg!,'pg_ctl'),['-D',join(dir,'data'),'-l',join(dir,'pg.log'),'-o',`-F -k ${dir} -h '' -p 55452`,'-w','start'],{stdio:'pipe'}); started=true;
    const options={host:dir,port:55452,database:'postgres',max:3,onnotice:()=>{}};
    // The schema fixtures contain their own BEGIN/COMMIT blocks.
    admin=postgres({...options,username:'core_rehearsal',max:1});
    await admin.unsafe('create role anon; create role authenticated; create role aet_runtime login; create table public.legacy_guard(id int);');
    // An empty copy of the accepted six-table contract, in this owned cluster only.
    const schema=readFileSync(new URL('../scripts/database/initialize-production.sql',import.meta.url),'utf8');
    await admin.unsafe(schema);
    await admin.unsafe(readFileSync(new URL('../scripts/legacy/schema-fixture.sql',import.meta.url),'utf8'));
    await admin.unsafe(`create schema aet_private;
      create table aet_private.staff_accounts(auth_user_id uuid primary key, offices text[], active boolean, include_unassigned boolean);
      create table public.fce_external_orders(id uuid primary key default gen_random_uuid(),first_name text,middle_name text,last_name text,
        purpose text,due_amount numeric,office text,status text,payment_status text,created_at timestamptz,updated_at timestamptz);`);
    await admin.unsafe(readFileSync(new URL('../scripts/database/production-crm-history.sql',import.meta.url),'utf8'));
    await admin.unsafe(historyBatchMigration);
    runtime=postgres({...options,username:'aet_runtime'}); m.sql=runtime;
    await activateSixTableRuntime(runtime);
  },60000);
  afterAll(async () => {
    await runtime?.end(); await admin?.end();
    if(started)execFileSync(join(pg!,'pg_ctl'),['-D',join(dir,'data'),'-m','immediate','-w','stop'],{stdio:'pipe'});
    if(dir)rmSync(dir,{recursive:true,force:true});
  });
  beforeEach(() => {
    sessions.clear();
    m.create.mockReset().mockImplementation(async (args: Stripe.Checkout.SessionCreateParams) => {
      const s={id:'cs_'+args.client_reference_id, livemode:true, mode:'payment', status:'open', payment_status:'unpaid',
        currency:'usd',amount_total:TOTAL_CENTS,client_reference_id:args.client_reference_id,metadata:args.metadata,
        payment_intent:'pi_'+args.client_reference_id,url:'https://checkout.example.invalid/live'} as Stripe.Checkout.Session;
      sessions.set(s.id,s);return s;
    });
    m.retrieve.mockReset().mockImplementation(async (id:string) => sessions.get(id));
    m.expire.mockReset().mockResolvedValue({});
    m.intent.mockReset().mockImplementation(async (id:string) => ({id,livemode:true,status:'succeeded',currency:'usd',amount:TOTAL_CENTS,
      latest_charge:{id:'ch_'+id,livemode:true,currency:'usd',amount:TOTAL_CENTS,amount_refunded:0,payment_intent:id}}));
  });
  async function ready() {
    const a=await submitConverged(input());
    await runtime.begin(async tx => {
      await saveResult(tx,a,{result:'Synthetic degree',reasoning:'Synthetic analysis for offline runtime testing.'},'fixture');
      await tx`update aet.aet_ai_runs set state='completed' where application_id=${a.id} and current`;
    });
    await runtime`update aet.aet_service_detail set status='processing' where application_id=${a.id}`;
    return a;
  }
  async function paid(id:string) {
    await checkout(id);
    const s={...sessions.get('cs_'+id)!,status:'complete',payment_status:'paid'} as Stripe.Checkout.Session;
    sessions.set(s.id,s); return s;
  }
  async function webhook(s:{id:string}, secret=env.PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET, type='checkout.session.completed') {
    const payload=JSON.stringify({id:'evt_'+s.id,type,livemode:true,data:{object:s}});
    const signature=Stripe.webhooks.generateTestHeaderString({payload,secret});
    return POST(new Request(env.APP_ORIGIN+'/api/pre-evaluation/stripe-webhook',{method:'POST',body:payload,headers:{'stripe-signature':signature}}),
      {params:Promise.resolve({path:['stripe-webhook']})});
  }
  it('keeps the actual role private and rejects legacy/public grants', async () => {
    await expect(assertCoreConnection(admin)).rejects.toThrow('restricted database role');
    await admin.unsafe('grant insert on public.legacy_guard to aet_runtime');
    await expect(assertCoreConnection(runtime)).rejects.toThrow('isolation');
    await admin.unsafe('revoke insert on public.legacy_guard from aet_runtime');
    await admin.unsafe('grant select on aet.aet_documents to anon');
    await expect(activateSixTableRuntime(runtime)).rejects.toThrow('grants');
    await admin.unsafe('revoke select on aet.aet_documents from anon');
    await activateSixTableRuntime(runtime);
    expect(formalCore()).toBe(true);
  });
  it('combines office-scoped history and new orders before search, sorting, totals, pagination and export', async () => {
    const { workspaceSnapshot } = await import('../lib/crm/workspace-server');
    const miami = {id:randomUUID(),email:'office@example.invalid',offices:['Miami'],include_unassigned:false};
    const unassigned = {...miami,id:randomUUID(),offices:[],include_unassigned:true};
    await admin`insert into aet_private.staff_accounts values
      (${miami.id},array['Miami'],true,false),(${unassigned.id},array[]::text[],true,true)`;
    await admin`insert into public.fce_external_orders(first_name,last_name,office,status,created_at,updated_at)
      select 'MixedFixture',i::text,case when i=0 then 'Boston' else 'Miami' end,'submitted','2020-01-01','2020-01-01'
      from generate_series(0,${WORKSPACE_PAGE_SIZE + 1}::int) i`;
    const [legacyPre] = await admin`insert into public.aet_core_applications(first_name,last_name,email) values
      ('MixedFixture','Former','former@example.invalid') returning id`;
    await admin`insert into public.aet_core_educations(application_id,school_name,degree_obtained,country_of_study,study_start_date,study_end_date)
      values(${legacyPre.id},'Unique College','Bachelor','US','{}','{}')`;
    const [oldFormal] = await admin`insert into public.fce_applications(name,first_name,last_name,pronouns,date_of_birth,
      email,country,street_address,city,region,zip_code,phone,purpose,delivery_method,service_type,office,created_at,updated_at)
      values('Contact','MixedFixture','Graduate','ms','2000-01-01','graduate@example.invalid','US','Main','Miami','FL','33101','305-555-0100',
      'education','no_delivery_needed','{"coursebyCourse":{"firstDegree":{"speed":"8day"}}}','Miami','2020-01-01','2020-01-01') returning id`;
    const app = await submitConverged({...input(),firstName:'MixedFixture',unified:{office:'miami',notes:''}});
    const lookup = (query: Record<string,string>, staff=miami) => workspaceSnapshot(query,staff,true);
    const all = await lookup({q:'MixedFixture',export:'csv'});
    expect(all.total).toBe(WORKSPACE_PAGE_SIZE + 3);
    expect(all.rows).toHaveLength(all.total);
    expect(all.rows[0]).toMatchObject({id:app.id,historical:false});
    expect(all.rows.find(row=>row.id===oldFormal.id)).toMatchObject({name:'Ms. MixedFixture Graduate',service:'Course by Course',historical:true});
    expect(all.rows.every(row=>row.office==='Miami')).toBe(true);
    const {workspaceBatch} = await import('../lib/crm/workspace-server');
    const formalQuery = {view:'formal',q:'MixedFixture'};
    const expectedFormal = all.rows.filter(row => row.kind !== 'preeval');
    expect(expectedFormal.length).toBeLessThan(all.rows.length);
    expect((await lookup({...formalQuery,export:'csv'})).rows).toEqual(expectedFormal);
    const formalFirst = await workspaceBatch(formalQuery,miami,true);
    expect(formalFirst.nextCursor).toBeTruthy();
    const formalNext = await workspaceBatch({...formalQuery,after:formalFirst.nextCursor!},miami,true);
    expect([...formalFirst.rows,...formalNext.rows].map(row=>row.id)).toEqual(expectedFormal.map(row=>row.id));
    expect((await workspaceBatch(formalQuery,unassigned,true)).rows).toEqual([]);
    for (const sort of ['newest','oldest','name']) {
      const query = {q:'MixedFixture',sort};
      const expected = await lookup({...query,export:'csv'});
      const firstBatch = await workspaceBatch(query,miami,true);
      expect(firstBatch.rows).toHaveLength(20);
      expect(firstBatch.nextCursor).toBeTruthy();
      const secondBatch = await workspaceBatch({...query,after:firstBatch.nextCursor!},miami,true);
      expect(secondBatch.nextCursor).toBeNull();
      expect([...firstBatch.rows,...secondBatch.rows].map(row=>row.id)).toEqual(expected.rows.map(row=>row.id));
      await expect(workspaceBatch({...query,filter:'paid',after:firstBatch.nextCursor!},miami,true)).rejects.toMatchObject({status:400});
    }
    expect((await workspaceBatch({q:'Unique College'},miami,true)).rows).toHaveLength(0);
    expect((await workspaceBatch({q:'Unique College'},unassigned,true)).rows[0]?.id).toBe(legacyPre.id);
    const first = await lookup({q:'MixedFixture',sort:'oldest'}), second = await lookup({q:'MixedFixture',sort:'oldest',page:'2'});
    expect(first).toMatchObject({page:1,pageSize:WORKSPACE_PAGE_SIZE,total:all.total});
    expect(second).toMatchObject({page:2,pageSize:WORKSPACE_PAGE_SIZE,total:all.total});
    expect(first.rows).toHaveLength(WORKSPACE_PAGE_SIZE);expect(second.rows).toHaveLength(3);
    expect(second.rows.at(-1)?.id).toBe(app.id);
    expect(new Set([...first.rows,...second.rows].map(row=>row.id))).toEqual(new Set(all.rows.map(row=>row.id)));
    const alphabetical = await lookup({q:'MixedFixture',sort:'name',export:'csv'});
    const names = alphabetical.rows.map(row=>row.name.toLowerCase());
    expect(names).toEqual([...names].sort());
    expect((await lookup({q:oldFormal.id})).rows[0]).toMatchObject({historical:true,completion:null});
    await admin`update public.fce_applications set payment_status='paid',paid_at='2026-11-16T15:00:00Z' where id=${oldFormal.id}`;
    const [timed] = (await lookup({q:oldFormal.id})).rows;
    expect(timed.completion?.dueDate).toBe('2026-11-25');
    expect(Date.parse(timed.paid_at!)).toBe(Date.parse('2026-11-16T15:00:00Z'));
    const [batched] = (await workspaceBatch({q:oldFormal.id},miami,true)).rows;
    expect(batched.paid_at).toEqual(timed.paid_at);
    expect(batched).not.toHaveProperty('timing');
    expect(timed).not.toHaveProperty('timing');
    expect((await lookup({q:oldFormal.id},unassigned)).total).toBe(0);
    expect((await lookup({q:'Unique College'})).total).toBe(0);
    expect((await lookup({q:'Unique College'},unassigned)).rows[0]).toMatchObject({id:legacyPre.id,kind:'preeval',office:null});
    await expect(lookup({office:'Boston'})).rejects.toMatchObject({status:403});
    await admin`update aet_private.staff_accounts set active=false where auth_user_id=${miami.id}`;
    expect(await runtime`select id from aet.crm_history(${miami.id}::uuid)`).toHaveLength(0);
    expect(await runtime`select id from aet.crm_history_with_timing(${miami.id}::uuid)`).toHaveLength(0);
    const [rights] = await runtime`select has_table_privilege(current_user,'public.fce_applications','UPDATE') writes,
      has_function_privilege('anon','aet.crm_history(uuid)','EXECUTE') anonymous,
      has_function_privilege('authenticated','aet.crm_history(uuid)','EXECUTE') customer,
      has_function_privilege('anon','aet.crm_history_with_timing(uuid)','EXECUTE') timing_anonymous,
      has_function_privilege('authenticated','aet.crm_history_with_timing(uuid)','EXECUTE') timing_customer`;
    expect(rights).toMatchObject({writes:false,anonymous:false,customer:false,timing_anonymous:false,timing_customer:false});
  });
  it('keeps the same formal list across original, timed and batch readers, with paid-only deadlines', async () => {
    const { workspaceBatch, workspaceSnapshot } = await import('../lib/crm/workspace-server');
    const staff = {id:randomUUID(),email:'reader@example.invalid',offices:['Los Angeles','Boston'],include_unassigned:false};
    await admin`insert into aet_private.staff_accounts values (${staff.id},${staff.offices},true,false)`;
    // A Friday one second after 1 pm Eastern is still before the Pacific cutoff.
    await admin`insert into public.fce_applications(name,first_name,last_name,pronouns,date_of_birth,email,country,
      street_address,city,region,zip_code,phone,purpose,delivery_method,service_type,office,created_at,updated_at,
      status,payment_status,paid_at,due_amount)
      select 'Separate Client',first_name,last_name,title,'2000-01-01','timing-list@example.invalid','US',
        'Main','Boston','MA','02108','617-555-0100','education',
        case when n=1 then 'usps_priority_domestic' else 'no_delivery_needed' end,
        jsonb_build_object('coursebyCourse',jsonb_build_object('firstDegree',jsonb_build_object('speed',speed)),
          'privateNote','DO NOT RETURN'),
        case when n%2=1 then 'Los Angeles' else 'Boston' end,
        '2026-12-18 14:00Z'::timestamptz-n*interval '1 hour','2026-12-21 16:00Z'::timestamptz-n*interval '5 minutes',
        state,payment,instant::timestamptz,fee
      from (values
        (1,'Maya','Chen','ms','processing','paid','2026-12-18T18:00:01.123456Z','3day',195.50),
        (2,'Alex','Rivera','mr','submitted','pending','2026-12-18T16:00Z','5day',120),
        (3,'Anika','Patel','ms','processing','paid','2026-12-17T16:00Z','8day',185),
        (4,'Daniel','Park','mr','submitted','paid','2026-12-16T16:00Z','3day',150),
        (5,'Elena','Martin','ms','submitted','refunded','2026-12-16T16:00Z','3day',null),
        (6,'Noah','Taylor','mx','submitted','expired','2026-12-15T16:00Z','3day',0),
        (7,'Sam','Williams','mr','submitted','paid',null,'3day',110),
        (8,'Ivy','Diaz','ms','submitted','paid','2026-12-18T16:00Z',null,100),
        (9,'Leo','Wilson','mr','completed','paid','2026-12-18T16:00Z','3day',95),
        (10,'Amy','Lee','ms','cancelled','paid','2026-12-18T16:00Z','3day',95)
      ) x(n,first_name,last_name,title,state,payment,instant,speed,fee)`;
    await admin`insert into public.fce_educations(application_id,school_name,degree_obtained,country_of_study,
      study_start_date,study_end_date)
      select id,'Northbridge University','Bachelor of Arts','Canada','{"year":2018,"month":9}','{"year":2022,"month":6}'
      from public.fce_applications where email='timing-list@example.invalid'`;
    await admin`insert into public.fce_educations(application_id,school_name,degree_obtained,country_of_study,
      study_start_date,study_end_date)
      select id,'Westlake College','Master of Science','Canada','{}','{}'
      from public.fce_applications where email='timing-list@example.invalid' and first_name='Maya'`;
    const query = { q:'timing-list@example.invalid' };
    const scroll = async () => (await workspaceBatch(query,staff,true)).rows;
    const snapshot = async () => (await workspaceSnapshot(query,staff,true)).rows;
    const batch = await scroll();
    expect(batch).toHaveLength(10);
    expect(batch).toEqual(await snapshot());
    expect(batch[0]).toMatchObject({
      historical:true,kind:'formal',name:'Ms. Maya Chen',office:'Los Angeles',purpose:'education',
      amount:19550,status:'processing',payment_status:'paid',service:'Course by Course',mailDelivery:true,
      created_at:expect.stringContaining('2026-12-18'),updated_at:expect.stringContaining('2026-12-21'),
      paid_at:expect.stringContaining('.123456'),completion:{dueDate:'2026-12-23'},
    });
    expect(batch[0].educations).toHaveLength(2);
    expect(batch.map(r=>r.completion?.dueDate ?? null)).toEqual([
      '2026-12-23',null,'2026-12-28','2026-12-18',null,null,null,null,null,null,
    ]);
    for (const i of [1,4,5,7,8,9]) expect(batch[i].paid_at).toBeTruthy();
    expect(batch[4].amount).toBeNull();
    expect(batch[5].amount).toBe(0);
    expect(batch[6].paid_at).toBeNull();
    expect(JSON.stringify(batch)).not.toMatch(/timing"|service_type|sort_name|DO NOT RETURN|Separate Client/);
    const projected = await runtime`select timing from aet.crm_history_with_timing(${staff.id}::uuid)
      where email='timing-list@example.invalid'`;
    expect(JSON.stringify(projected)).not.toContain('DO NOT RETURN');
    expect(projected.filter(r=>r.timing?.service_type)).toHaveLength(4);

    // Hide upgraded signatures only in this disposable database. The original
    // 18-column wrapper still has its normal authenticated implementation.
    const migration = readFileSync('scripts/database/production-crm-history.sql','utf8');
    await admin.unsafe('alter function aet.crm_history_batch(uuid,jsonb) rename to fixture_batch');
    try {
      expect(await scroll()).toEqual(batch);
      await admin.unsafe(migration.replaceAll('crm_history_with_timing','fixture_timed'));
      await admin.unsafe('drop function aet.crm_history_with_timing(uuid)');
      const original = await scroll();
      expect(original).toEqual(await snapshot());
      expect(original).toEqual(batch.map(({paid_at,...row}) => ({...row,completion:null})));
      expect(original[0]).not.toHaveProperty('paid_at');
    } finally {
      await admin.unsafe(migration);
      await admin.unsafe('alter function aet.fixture_batch(uuid,jsonb) rename to crm_history_batch');
    }
  });
  it('seeks the next live batch on an indexed historical source', async () => {
    const { projectWorkspaceBatch, workspaceBatchQuery, feedOptions } = await import('../lib/crm/workspace-feed');
    const { historyProjection } = await import('../lib/crm/history-projection');
    const indexSql=readFileSync(new URL('../scripts/database/crm-feed-indexes.sql',import.meta.url),'utf8');
    for (const statement of indexSql.split(';').filter(s=>s.trim())) await admin.unsafe(statement);
    const staff={email:'reader@example.invalid',offices:['Miami'],include_unassigned:false};
    await admin`insert into public.fce_external_orders(first_name,office,status,created_at,updated_at)
      select 'SeekFixture','Miami','submitted',now()-s*interval '1 microsecond',now() from generate_series(1,4000) s`;
    await admin`analyze public.fce_external_orders`;
    const read=(raw: Record<string,string>)=>projectWorkspaceBatch(admin,admin.unsafe(historyProjection),raw,staff,false,false,true);
    const first=await read({}), after={after:first.nextCursor!}, second=await read(after);
    expect(first.rows).toHaveLength(20);
    expect(new Set([...first.rows,...second.rows].map(r=>r.id)).size).toBe(40);
    const [explain]=await admin`explain (analyze,buffers,format json)
      ${workspaceBatchQuery(admin,admin.unsafe(historyProjection),feedOptions(after,staff),false,true)}`;
    const plan=JSON.stringify(explain['QUERY PLAN']);
    const expected=await admin`select id from public.fce_external_orders where first_name='SeekFixture'
      order by created_at desc,id limit 40`;
    expect([...first.rows,...second.rows].map(r=>r.id)).toEqual(expected.map(r=>r.id));
    expect(plan.includes('fce_external_orders_crm_newest')).toBe(true);
    expect(plan).toMatch(/"Index Cond":"[^"]*coalesce/i);
  });
  it('accepts a formal intake and confirms live payment for its saved applicant', async () => {
    vi.stubEnv('GA4_API_SECRET', 'synthetic');
    const purchase = vi.spyOn(ga4, 'schedulePurchase').mockImplementation(() => {});
    const { initialDraft } = await import('../lib/application/model');
    const { selectEvaluationService } = await import('../lib/application/evaluation');
    const { saveIntake } = await import('../lib/application/intake-server');
    const { workspaceSnapshot } = await import('../lib/crm/workspace-server');
    const { checkoutFormalCore } = await import('../lib/application-core/formal-payments');
    const { sendIntakeEmail } = await import('../lib/application/intake-email');
    const { flushFormalEmails } = await import('../lib/evaluation-application/email');
    const data = { ...initialDraft('evaluation'),evaluationTerms:true, dateOfBirth:'1994-06-12', contactName:'Test Applicant', email:'formal@example.invalid',
      phone:'+1 305 555 0100', office:'miami', pronouns:'mx', firstName:'Test', lastName:'Applicant',
      purpose:'education', educations:[{school:'Test University',country:'GB',degree:'Bachelor',start:'2014-09',end:'2018-06'}] };
    data.evaluationRequest = selectEvaluationService(data.evaluationRequest,'document',1);
    const input = {requestId:randomUUID(),locale:'en',data};
    const {id} = await saveIntake(input);
    expect(await saveIntake(input)).toMatchObject({id,created:false});
    const mail = vi.fn().mockResolvedValue('synthetic-id');
    await sendIntakeEmail(id,mail);
    expect(mail.mock.calls[0][0]).toMatchObject({recipient:data.email});
    expect(mail.mock.calls[0][0].html).not.toContain('Payments are disabled');
    const staff = {email:'staff@example.invalid',offices:['Miami'],include_unassigned:false};
    const readCase = async () => (await workspaceSnapshot({q:id},staff)).rows[0];
    expect(await readCase()).toMatchObject({paid_at:null,completion:null});
    await checkoutFormalCore(id);
    expect(await readCase()).toMatchObject({payment_status:'pending',paid_at:null,completion:null});
    expect(m.create.mock.calls[0][0]).toMatchObject({customer_email:data.email,metadata:{pilot:'aet-formal-2026-production'}});
    const paid = {...sessions.get('cs_'+id)!,amount_total:11359,status:'complete',payment_status:'paid'} as Stripe.Checkout.Session;
    const pi='pi_'+id;
    m.intent.mockResolvedValue({id:pi,livemode:true,status:'succeeded',currency:'usd',amount:11359,
      latest_charge:{livemode:true,payment_intent:pi,currency:'usd',amount:11359,amount_refunded:0}});
    expect((await webhook(paid,env.STRIPE_TEST_WEBHOOK_SECRET)).status).toBe(400);
    expect(purchase).not.toHaveBeenCalled();
    expect((await webhook(paid)).status).toBe(200);
    expect((await webhook(paid)).status).toBe(200);
    expect(purchase).toHaveBeenCalledExactlyOnceWith('evaluation', {
      paymentId: expect.any(String), cents: 11359, analytics: { client: '123.456', session: '1700000000' },
    }, true);
    expect(await runtime`select payment_status,provider_mode from aet.aet_payments where application_id=${id}`)
      .toMatchObject([{payment_status:'paid',provider_mode:'live'}]);
    const settled = await readCase();
    const { workspaceBatch } = await import('../lib/crm/workspace-server');
    expect((await workspaceBatch({q:id},staff,false)).rows).toEqual([settled]);
    expect(settled.paid_at).toBeTruthy();
    expect(settled.completion?.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await flushFormalEmails(mail,id);
    expect(mail).toHaveBeenCalledTimes(2);
    expect(mail.mock.calls[1][0].recipient).toBe(data.email);
    for (const state of ['partially_refunded','refunded']) {
      await admin`update aet.aet_payments set payment_status=${state},
        refunded_cents=case when ${state}='refunded' then amount_cents else 1 end where application_id=${id}`;
      expect(await readCase()).toMatchObject({payment_status:state,paid_at:settled.paid_at,completion:null});
      expect((await workspaceBatch({q:id},staff,false)).rows[0]).toMatchObject({
        payment_status:state,paid_at:settled.paid_at,completion:null,
      });
    }
  });
  it('delivers real-address confirmation and paid-result mail once using six tables', async () => {
    vi.stubEnv('GA4_API_SECRET', 'synthetic');
    const purchase = vi.spyOn(ga4, 'schedulePurchase').mockImplementation(() => {});
    const a=await ready(); const transport=vi.fn().mockResolvedValue('synthetic-mail-id');
    await applicationEmail(a,'confirmation');
    expect((await flushEmails(transport,a.id))?.sent).toBe(1);
    expect(transport.mock.calls[0][0].recipient).toBe(a.email);
    const s=await paid(a.id);
    expect(m.create.mock.calls[0][0]).toMatchObject({customer_email:a.email,metadata:{pilot:'aet-2026-production'}});
    expect((await runtime`select provider_mode from aet.aet_payments where application_id=${a.id}`)[0].provider_mode).toBe('live');
    expect((await readConverged(a.id))?.payment_status).toBe('pending');
    expect((await webhook(s,env.STRIPE_TEST_WEBHOOK_SECRET)).status).toBe(400);
    expect(purchase).not.toHaveBeenCalled();
    expect((await webhook(s)).status).toBe(200);
    expect((await webhook(s)).status).toBe(200);
    await applyCheckout(s,'reconcile:'+s.id,'checkout.reconciled');
    expect(purchase).toHaveBeenCalledExactlyOnceWith('pre-evaluation', {
      paymentId: expect.any(String), cents: TOTAL_CENTS, analytics: { client: '123.456', session: '1700000000' },
    }, true);
    expect(await runtime`select payer_snapshot->'ga4' as ga4 from aet.aet_payments where application_id=${a.id}`)
      .toMatchObject([{ ga4: null }]);
    expect((await readConverged(a.id))?.status).toBe('completed');
    expect((await flushEmails(transport,a.id))?.sent).toBe(1);
    expect((await flushEmails(transport,a.id))?.sent).toBe(0);
    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[1][0].recipient).toBe(a.email);
    const reader=await createCoreShadowReader(runtime);
    expect((await reader.status(a.id,{role:'customer',applicationId:a.id})).result).toBeTruthy();
    await expect(reader.status(a.id,{role:'customer',applicationId:randomUUID()})).rejects.toThrow('access_denied');
    await expect(reader.workspace({}, {role:'staff',email:'staff@example.invalid',offices:[],includeUnassigned:true})).resolves.toBeDefined();
    const inventory=await runtime`select tablename from pg_tables where schemaname='aet'`;
    expect(inventory).toHaveLength(6);
    await expect(checkout(a.id)).rejects.toThrow('already_paid');
  });
  describe('pre-evaluation Zelle reports and publication', () => {
    const staff = {id:randomUUID(),email:'reviewer@example.invalid',role:'admin' as const,
      staffRole:'staff' as const,offices:['Miami'],include_unassigned:false};
    async function order() {
      vi.stubEnv('STATUS_ZELLE_ENABLED','true');
      const {id}=await ready();
      await runtime`update aet.aet_core_applications set office='Miami',status='processing' where id=${id}`;
      const app=await preEvaluationApplication(id);
      expect(app).toMatchObject({can_checkout:true,zelle:{state:'ready'},result:null});
      const expected={expectedOffice:'Miami',expectedAmount:app.base_cents};
      const report={...expected,action:'reportZelle',memo:app.zelle.memo};
      return {id,expected,report};
    }
    it('locks checkout after a report, validates staff and only publishes on confirmation', async () => {
      const {id,expected,report}=await order();
      expect(await preEvaluationZelle(id,{...expected,action:'zelle'})).toMatchObject({memo:report.memo,test:false});
      await expect(preEvaluationZelle(id,{...report,expectedAmount:1})).rejects.toThrow('payment_changed');
      await Promise.all([preEvaluationZelle(id,report),preEvaluationZelle(id,report)]);
      const pending=await preEvaluationApplication(id);
      expect(pending).toMatchObject({result:null,can_checkout:false,payment_status:'pending',
        checkout_cents:expected.expectedAmount,zelle:{state:'reported',memo:report.memo}});
      expect(pending).not.toHaveProperty('version');
      await expect(checkout(id)).rejects.toThrow('payment_locked');
      await expect(cancelApplication(id,'customer')).rejects.toThrow('contact_for_cancellation');
      const crm=await preEvaluationApplication(id,true);
      expect(crm.payments).toMatchObject([{provider:'zelle',payment_id:report.memo,status:'pending'}]);
      const input={...report,action:'confirm',version:crm.version};
      await expect(reviewPreEvaluationZelle(id,input,{...staff,offices:['Boston']})).rejects.toThrow('access_denied');
      await expect(reviewPreEvaluationZelle(id,{...input,expectedAmount:1},staff)).rejects.toThrow('payment_changed');
      await expect(reviewPreEvaluationZelle(id,{...input,version:0},staff)).rejects.toThrow('stale_version');
      expect((await preEvaluationApplication(id)).result).toBeNull();
      await reviewPreEvaluationZelle(id,input,staff);
      await expect(reviewPreEvaluationZelle(id,input,staff)).rejects.toThrow('stale_version');
      expect(await preEvaluationApplication(id)).toMatchObject({status:'completed',payment_status:'paid',
        result:{result:'Synthetic degree'},zelle:{state:'paid'}});
      expect(await runtime`select provider,amount_cents,payer_snapshot->>'reviewedBy' reviewer from aet.aet_payments where application_id=${id}`)
        .toEqual([{provider:'zelle',amount_cents:expected.expectedAmount,reviewer:staff.email}]);
      expect(m.create).not.toHaveBeenCalled();
      const transport=vi.fn().mockResolvedValue('synthetic-transfer-mail');
      expect((await flushEmails(transport,id))?.sent).toBe(1);
      expect((await flushEmails(transport,id))?.sent).toBe(0);
    });
    it('keeps a paid result locked if the assessment needs another upload', async () => {
      const {id,report}=await order();
      await preEvaluationZelle(id,report);
      await runtime`update aet.aet_ai_runs set uploads_pending=true where application_id=${id} and current`;
      const crm=await preEvaluationApplication(id,true);
      await reviewPreEvaluationZelle(id,{...report,version:crm.version,action:'confirm'},staff);
      expect(await preEvaluationApplication(id)).toMatchObject({payment_status:'paid',result:null,can_checkout:false});
      await runtime`update aet.aet_ai_runs set uploads_pending=false where application_id=${id} and current`;
      expect(await preEvaluationApplication(id)).toMatchObject({payment_status:'paid',result:{result:'Synthetic degree'}});
    });
    it('dismisses an incorrect report and restores the card fee without releasing a result', async () => {
      const {id,report}=await order();
      await preEvaluationZelle(id,report);
      const app=await preEvaluationApplication(id,true);
      await reviewPreEvaluationZelle(id,{...report,version:app.version,action:'dismiss'},staff);
      expect(await preEvaluationApplication(id)).toMatchObject({result:null,can_checkout:true,payment_status:'unpaid',
        checkout_cents:TOTAL_CENTS,zelle:{state:'ready'}});
      await checkout(id);
      expect(m.create).toHaveBeenCalledOnce();
    });
    it('requires verified Stripe expiry before showing transfer instructions', async () => {
      const {id,report,expected}=await order();
      await checkout(id);
      expect((await preEvaluationApplication(id)).zelle.state).toBe('stripe');
      await expect(preEvaluationZelle(id,report)).rejects.toThrow('payment_locked');
      const change={...expected,action:'switchToZelle'};
      await expect(preEvaluationZelle(id,change)).rejects.toThrow('payment_reconciliation_required');
      m.expire.mockResolvedValueOnce({...sessions.get('cs_'+id),status:'expired'});
      expect(await preEvaluationZelle(id,change)).toMatchObject({memo:report.memo});
      await preEvaluationZelle(id,report);
      expect((await preEvaluationApplication(id)).result).toBeNull();
    });
    it('settles a completed Stripe session instead of accepting another payment', async () => {
      const {id,expected}=await order();
      await paid(id);
      await expect(preEvaluationZelle(id,{...expected,action:'switchToZelle'})).rejects.toThrow('already_paid');
      expect(await preEvaluationApplication(id)).toMatchObject({payment_status:'paid',result:{result:'Synthetic degree'}});
      expect(m.expire).not.toHaveBeenCalled();
    });
    it('does not take new transfers without the production opt-in or a ready result', async () => {
      const {id,report}=await order();
      vi.stubEnv('STATUS_ZELLE_ENABLED','false');
      await expect(preEvaluationZelle(id,report)).rejects.toThrow('payment_unavailable');
      expect((await preEvaluationApplication(id)).zelle).toBeUndefined();
      vi.stubEnv('STATUS_ZELLE_ENABLED','true');
      await runtime`update aet.aet_ai_runs set uploads_pending=true where application_id=${id} and current`;
      await expect(preEvaluationZelle(id,report)).rejects.toThrow('assessment_not_ready');
    });
  });
  it('reuses an open Checkout and rejects an incorrect account before creating one', async () => {
    const a=await ready();
    m.account.mockResolvedValue({id:'acct_wrong'}); await expect(checkout(a.id)).rejects.toThrow('account');
    expect(await runtime`select id from aet.aet_payments where application_id=${a.id}`).toHaveLength(0);
    m.account.mockResolvedValue({id:env.APPLICATION_CORE_PROVIDER_ACCOUNT});
    await checkout(a.id); await checkout(a.id); expect(m.create).toHaveBeenCalledTimes(1);
  });
  it('rejects mismatched amount, ownership and provider mode without publishing', async () => {
    const a=await ready();const s=await paid(a.id);
    for(const patch of [{amount_total:1},{client_reference_id:randomUUID()},{livemode:false}])
      await expect(applyCheckout({...s,...patch},randomUUID(),'checkout.session.completed')).rejects.toThrow('invalid_payment');
    await expect(applyCheckout({...s,metadata:{...s.metadata,applicationId:randomUUID()}},randomUUID(),'checkout.session.completed')).rejects.toThrow();
    expect((await readConverged(a.id))?.payment_status).toBe('pending');
    expect((await readConverged(a.id))?.saved_result.status).toBe('draft');
  });
  it('withholds refunded results even after replaying the paid callback', async () => {
    const a=await ready(),s=await paid(a.id);await applyCheckout(s,'evt_paid','checkout.session.completed');
    const charge={id:'ch_refund',livemode:true,payment_intent:s.payment_intent,currency:'usd',amount:TOTAL_CENTS,amount_refunded:TOTAL_CENTS};
    await handleStripeEvent({id:'evt_refund',livemode:true,type:'charge.refunded',data:{object:charge}} as Stripe.Event);
    await applyCheckout(s,'evt_paid','checkout.session.completed');
    expect((await readConverged(a.id))?.payment_status).toBe('refunded');
    const reader=await createCoreShadowReader(runtime);
    expect((await reader.status(a.id,{role:'customer',applicationId:a.id})).result).toBeNull();
  });
  it('ignores synthetic waivers and imported test payments in Production', async () => {
    const a=await ready();
    await runtime`update aet.aet_service_detail set amount_cents=0,details=details||'{"payment_exemption":{"scope":"synthetic-test","confirmed":true}}'::jsonb where application_id=${a.id}`;
    await publishConverged(a.id);expect((await readConverged(a.id))?.payment_status).toBe('unpaid');
    await runtime`insert into aet.aet_payments(application_id,amount_cents,payment_status,provider,provider_account,provider_mode,source)
      values (${a.id},${TOTAL_CENTS},'paid','stripe',${env.APPLICATION_CORE_PROVIDER_ACCOUNT},'test','fixture')`;
    await publishConverged(a.id);expect((await readConverged(a.id))?.payment_status).toBe('unpaid');
    expect((await readConverged(a.id))?.saved_result.status).toBe('draft');
  });
  it('does not deliver a queued notification to a stale or substituted address', async () => {
    const a=await ready();await applicationEmail(a,'confirmation');
    const [mail]=await compactNotificationRows(a.id);
    await expect(renderQueuedEmail({...mail,application_id:a.id,recipient:'other@example.invalid'})).rejects.toThrow('recipient_changed');
    await runtime`update aet.aet_core_applications set email='changed@example.invalid' where id=${a.id}`;
    const transport=vi.fn();expect((await flushEmails(transport,a.id))?.attempted).toBe(0);expect(transport).not.toHaveBeenCalled();
  });
  it.each(['open','pending'])('protects unsettled Boston pre-evaluation on main with a stored %s state',async state => {
    const a = await ready();
    await runtime`update aet.aet_core_applications set office='Boston' where id=${a.id}`;
    await checkout(a.id);
    await runtime`update aet.aet_payments set payment_status=${state} where application_id=${a.id}`;
    const session = sessions.get('cs_'+a.id)!;
    session.status = 'complete';
    await expect(checkout(a.id)).rejects.toThrow('payment_reconciliation_required');
    await expect(cancelApplication(a.id,'customer')).rejects.toThrow('payment_reconciliation_required');
    expect(m.create).toHaveBeenCalledOnce();
    expect(m.expire).not.toHaveBeenCalled();
    expect(bos.create).not.toHaveBeenCalled();
    expect((await readConverged(a.id))?.payment_status).toBe('pending');
  });
  describe('BOS merchant formal evaluation payments', () => {
    const total = 11359;
    const account = env.APPLICATION_CORE_PROVIDER_ACCOUNT_BOS;
    const secret = env.STRIPE_LIVE_WEBHOOK_SECRET_BOS;
    async function submit(office = 'boston') {
      const { initialDraft } = await import('../lib/application/model');
      const { selectEvaluationService } = await import('../lib/application/evaluation');
      const { saveIntake } = await import('../lib/application/intake-server');
      const data = { ...initialDraft('evaluation'), evaluationTerms:true, dateOfBirth:'1994-06-12', contactName:'Test Client',
        email:'east@example.invalid', phone:'+1 617 555 0101', office, pronouns:'mx', firstName:'Test',
        lastName:'Applicant', purpose:'education', educations:[{school:'Test University',country:'GB',
          degree:'Bachelor',start:'2014-09',end:'2018-06'}] };
      data.evaluationRequest = selectEvaluationService(data.evaluationRequest,'document',1);
      return (await saveIntake({requestId:randomUUID(),locale:'en',data})).id;
    }
    async function deliver(object:object, type='checkout.session.completed', key=secret, extra={}) {
      const payload = JSON.stringify({id:'evt_'+randomUUID(),type,livemode:true,data:{object},...extra});
      const signature = Stripe.webhooks.generateTestHeaderString({payload,secret:key});
      return bosCallback(new Request(env.APP_ORIGIN+'/api/stripe/webhook/bos',{
        method:'POST', body:payload, headers:{'stripe-signature':signature},
      }));
    }
    function charge(id:string, amount_refunded=0) {
      return {id:'ch_'+id,livemode:true,currency:'usd',payment_intent:'pi_'+id,amount:total,amount_refunded};
    }
    function settled(id:string) {
      const session = sessions.get('cs_bos_'+id)!;
      session.status='complete';
      session.payment_status='paid';
      return session;
    }
    async function customerStatus(id:string) {
      const response = await statusLookup(new Request(env.APP_ORIGIN+'/api/customer-status',{
        method:'POST',headers:{origin:env.APP_ORIGIN,'content-type':'application/json'},
        body:JSON.stringify({applicationId:id}),
      }));
      expect(response.status).toBe(200);
      return response.json();
    }
    beforeEach(() => {
      bos.create.mockImplementation(async (args:Stripe.Checkout.SessionCreateParams) => {
        const id = args.client_reference_id!;
        const s = {id:'cs_bos_'+id,livemode:true,mode:'payment',status:'open',payment_status:'unpaid',
          currency:'usd',amount_total:total,client_reference_id:id,metadata:args.metadata,
          payment_intent:'pi_'+id,url:'https://checkout.example.invalid/bos'} as Stripe.Checkout.Session;
        sessions.set(s.id,s);
        return s;
      });
      bos.retrieve.mockImplementation(async (id:string) => sessions.get(id));
      bos.expire.mockImplementation(async (id:string) => ({...sessions.get(id),status:'expired'}));
      bos.intent.mockImplementation(async (id:string) => ({id,livemode:true,currency:'usd',status:'succeeded',
        amount:total,latest_charge:charge(id.slice(3))}));
    });
    it.each([['boston','Boston'],['nyc','New York']])('routes %s notifications and reconciles BOS payments with CRM and Status', async (office, name) => {
      const id = await submit(office);
      const { sendIntakeEmail } = await import('../lib/application/intake-email');
      const confirmation = vi.fn().mockResolvedValue('synthetic-confirmation');
      await sendIntakeEmail(id, confirmation);
      const cc = [office+'@aet21.com',office+'@americantranslationservice.com'];
      expect(confirmation.mock.calls[0][0]).toMatchObject({recipient:'east@example.invalid',cc});
      const { workspaceSnapshot } = await import('../lib/crm/workspace-server');
      const { flushFormalEmails } = await import('../lib/evaluation-application/email');
      const staff = {email:'staff@example.invalid',offices:[name],include_unassigned:false};
      const readCase = async () => (await workspaceSnapshot({q:id},staff)).rows[0];
      const urls = await Promise.all([checkoutFormalCore(id),checkoutFormalCore(id)]);
      expect(urls).toEqual(['https://checkout.example.invalid/bos','https://checkout.example.invalid/bos']);
      expect(bos.create).toHaveBeenCalledOnce();
      expect(m.create).not.toHaveBeenCalled();
      expect(bos.create.mock.calls[0][0]).toMatchObject({client_reference_id:id,customer_email:'east@example.invalid',
        allowed_payment_method_types:['card','alipay']});
      expect(await runtime`select provider_account,provider_mode,amount_cents from aet.aet_payments where application_id=${id}`)
        .toEqual([{provider_account:account,provider_mode:'live',amount_cents:total}]);
      expect(await readCase()).toMatchObject({payment_status:'pending',completion:null});
      const s = settled(id);
      expect((await deliver(s,undefined,env.PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET)).status).toBe(400);
      expect((await webhook(s,secret)).status).toBe(400);
      expect((await webhook(s)).status).toBe(409);
      expect((await deliver(s,undefined,secret,{account:env.APPLICATION_CORE_PROVIDER_ACCOUNT})).status).toBe(400);
      expect((await deliver(s,undefined,secret,{livemode:false})).status).toBe(400);
      expect((await deliver({...s,amount_total:10})).status).toBe(400);
      expect((await readFormal(id)).payment_status).toBe('pending');
      expect((await deliver(s)).status).toBe(200);
      expect((await deliver(s)).status).toBe(200);
      expect((await customerStatus(id))).toMatchObject({office:name,payment:'paid',workflow:{canPay:false,checkoutTotal:total}});
      const record = await readCase();
      expect(record.payment_status).toBe('paid');
      expect(record.completion?.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect((await formalApplication(id,true)).payments[0].paid_at).toBeTruthy();
      const mail = vi.fn().mockResolvedValue('synthetic');
      await flushFormalEmails(mail,id);
      await flushFormalEmails(mail,id);
      expect(mail).toHaveBeenCalledOnce();
      expect(mail.mock.calls[0][0]).toMatchObject({recipient:'east@example.invalid',cc});
      await expect(checkoutFormalCore(id)).rejects.toThrow('already_paid');
      expect((await deliver(charge(id,100),'charge.refunded')).status).toBe(200);
      expect((await customerStatus(id)).payment).toBe('partially_refunded');
      expect((await deliver(charge(id,total),'charge.refunded')).status).toBe(200);
      await deliver(charge(id,100),'charge.refunded');
      await deliver(s);
      expect((await readCase()).payment_status).toBe('refunded');
      expect(bos.list).not.toHaveBeenCalled();
      expect(m.intent).not.toHaveBeenCalled();
    });
    it('resolves a refund arriving before the paid event only on BOS', async () => {
      const id = await submit();
      await checkoutFormalCore(id);
      const s = settled(id);
      bos.list.mockResolvedValue({has_more:false,data:[s]});
      expect((await deliver(charge(id,total),'charge.refunded')).status).toBe(200);
      expect(bos.list).toHaveBeenCalledWith({payment_intent:s.payment_intent,limit:2});
      await deliver(s);
      const row = await readFormal(id);
      expect(row.payment_status).toBe('refunded');
      expect(row.notification_state.payment).toBeUndefined();
    });
    it('uses the original BOS account after an office change for reconciliation and cancellation', async () => {
      const id = await submit();
      await checkoutFormalCore(id);
      await runtime`update aet.aet_core_applications set office='Miami' where id=${id}`;
      settled(id);
      bos.account.mockClear();
      await reconcileFormalCore(id);
      expect(bos.account).toHaveBeenCalledOnce();
      expect(bos.intent).toHaveBeenCalledOnce();
      expect((await readFormal(id)).payment_status).toBe('paid');
      const other = await submit();
      await checkoutFormalCore(other);
      await runtime`update aet.aet_core_applications set office='Miami' where id=${other}`;
      await cancelFormalCore(other,'customer');
      expect(bos.expire).toHaveBeenCalledWith('cs_bos_'+other);
      expect((await readFormal(other)).status).toBe('cancelled');
      expect(m.retrieve).not.toHaveBeenCalled();
    });
    it('does not replace or cancel a completed but unsettled session, then accepts async success', async () => {
      const id = await submit();
      await checkoutFormalCore(id);
      const s = sessions.get('cs_bos_'+id)!;
      s.status='complete';
      expect((await deliver(s)).status).toBe(200);
      await expect(checkoutFormalCore(id)).rejects.toThrow('payment_reconciliation_required');
      await expect(cancelFormalCore(id,'customer')).rejects.toThrow('payment_reconciliation_required');
      expect(bos.create).toHaveBeenCalledOnce();
      expect(bos.expire).not.toHaveBeenCalled();
      expect((await readFormal(id)).payment_status).toBe('pending');
      await deliver(settled(id),'checkout.session.async_payment_succeeded');
      expect((await readFormal(id)).payment_status).toBe('paid');
    });
    it.each(['checkout.session.async_payment_failed','checkout.session.expired'])('allows a retry after %s', async type => {
      const id = await submit();
      await checkoutFormalCore(id);
      const old = sessions.get('cs_bos_'+id)!;
      old.status = type === 'checkout.session.expired' ? 'expired' : 'complete';
      expect((await deliver(old,type)).status).toBe(200);
      expect((await readFormal(id)).payment_status).toBe('unpaid');
      bos.create.mockResolvedValueOnce({...old,id:'cs_retry_'+id,status:'open'});
      await checkoutFormalCore(id);
      expect(bos.create).toHaveBeenCalledTimes(2);
      expect((await deliver(old,type)).status).toBe(200);
      expect((await readFormal(id)).payment_status).toBe('pending');
      expect(m.create).not.toHaveBeenCalled();
    });
    it('keeps the quote locked and blocks a second payment when the BOS account setting disappears', async () => {
      const { formalStaffAction } = await import('../lib/application-core/formal-actions');
      const id = await submit();
      await checkoutFormalCore(id);
      vi.stubEnv('APPLICATION_CORE_PROVIDER_ACCOUNT_BOS','');
      await runtime`update aet.aet_core_applications set office='Miami' where id=${id}`;
      const row = await formalApplication(id,true);
      expect(row.canEditAmount).toBe(false);
      await expect(formalStaffAction(id,{action:'adjust_amount',version:row.version,total:14000,
        explanation:'Updated evaluation fee.'})).rejects.toMatchObject({code:'quote_locked'});
      await expect(checkoutFormalCore(id)).rejects.toThrow('APPLICATION_CORE_PROVIDER_ACCOUNT_BOS');
      expect(m.create).not.toHaveBeenCalled();
    });
    it('requires confirmed expiry on main before opening BOS and ignores late main expiry', async () => {
      const id = await submit('miami');
      await checkoutFormalCore(id);
      const old = sessions.get('cs_'+id)!;
      old.amount_total=total;
      await runtime`update aet.aet_core_applications set office='Boston' where id=${id}`;
      bos.account.mockRejectedValueOnce(new Error('more_permissions_required'));
      await expect(checkoutFormalCore(id)).rejects.toThrow('more_permissions_required');
      expect(m.expire).not.toHaveBeenCalled();
      m.expire.mockResolvedValueOnce(old);
      await expect(checkoutFormalCore(id)).rejects.toThrow('payment_reconciliation_required');
      expect(bos.create).not.toHaveBeenCalled();
      const expired = {...old,status:'expired'} as Stripe.Checkout.Session;
      m.expire.mockResolvedValueOnce(expired);
      await checkoutFormalCore(id);
      expect(m.expire).toHaveBeenCalledWith(old.id);
      expect(await runtime`select provider_account,payment_status from aet.aet_payments where application_id=${id} order by created_at`)
        .toEqual([{provider_account:env.APPLICATION_CORE_PROVIDER_ACCOUNT,payment_status:'expired'},
          {provider_account:account,payment_status:'open'}]);
      expect((await webhook(expired)).status).toBe(200);
      expect((await readFormal(id)).payment_status).toBe('pending');
    });
    it('recognizes a historical Boston payment on main and never charges it again', async () => {
      const id = await submit('miami');
      await checkoutFormalCore(id);
      await runtime`update aet.aet_core_applications set office='Boston' where id=${id}`;
      const s = {...sessions.get('cs_'+id)!,status:'complete',payment_status:'paid',amount_total:total} as Stripe.Checkout.Session;
      m.intent.mockImplementation(bos.intent.getMockImplementation()!);
      expect((await deliver(s)).status).toBe(409);
      expect((await webhook(s)).status).toBe(200);
      expect((await customerStatus(id)).payment).toBe('paid');
      await expect(checkoutFormalCore(id)).rejects.toThrow('already_paid');
      expect((await webhook(charge(id,total),undefined,'charge.refunded')).status).toBe(200);
      expect((await customerStatus(id)).payment).toBe('refunded');
      expect(m.list).not.toHaveBeenCalled();
      expect(bos.list).not.toHaveBeenCalled();
      expect(bos.create).not.toHaveBeenCalled();
    });
    it.each([
      ['APPLICATION_CORE_PROVIDER_ACCOUNT_BOS',''],
      ['APPLICATION_CORE_PROVIDER_ACCOUNT_BOS',env.APPLICATION_CORE_PROVIDER_ACCOUNT],
      ['STRIPE_LIVE_SECRET_KEY_BOS',''],
      ['STRIPE_LIVE_SECRET_KEY_BOS',env.STRIPE_TEST_SECRET_KEY_BOS],
      ['STRIPE_LIVE_WEBHOOK_SECRET_BOS',''],
      ['STRIPE_LIVE_WEBHOOK_SECRET_BOS',env.PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET],
    ])('never falls back to main with invalid %s', async (key,value) => {
      const id = await submit();
      vi.stubEnv(key,value);
      await expect(checkoutFormalCore(id)).rejects.toThrow();
      expect(bos.create).not.toHaveBeenCalled();
      expect(m.create).not.toHaveBeenCalled();
      expect(await runtime`select id from aet.aet_payments where application_id=${id}`).toHaveLength(0);
    });
    it('rejects a BOS key identifying the wrong Stripe account', async () => {
      const id = await submit();
      bos.account.mockResolvedValue({id:env.APPLICATION_CORE_PROVIDER_ACCOUNT});
      await expect(checkoutFormalCore(id)).rejects.toThrow('account');
      expect(bos.create).not.toHaveBeenCalled();
      expect(m.create).not.toHaveBeenCalled();
    });
  });
  it('cancels an unpaid Checkout and keeps the application recoverable for staff', async () => {
    const a=await ready();await checkout(a.id);await cancelApplication(a.id,'customer');
    expect(m.expire).toHaveBeenCalledTimes(1);expect((await readConverged(a.id))?.status).toBe('cancelled');
  });
});
