import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import postgres from 'postgres';
import type Stripe from 'stripe';
vi.mock('server-only',()=>({}));
const m=vi.hoisted(()=>({sql:undefined as ReturnType<typeof postgres>|undefined,create:vi.fn(),retrieve:vi.fn(),expire:vi.fn(),intent:vi.fn(),list:vi.fn(),upload:vi.fn(),metadata:vi.fn(),folder:vi.fn(),more:vi.fn(),download:vi.fn()}));
vi.mock('../lib/preeval/db',async()=>{const {convergedTableName}=await import('../lib/application-core/convergence-mode');const {businessTableName}=await import('../lib/preeval/config');return{db:()=>m.sql!,table:(name:string)=>m.sql!(convergedTableName(m.sql!,name)||businessTableName(name)),audit:async()=>{}};});
vi.mock('next/headers',()=>({cookies:async()=>({get:()=>undefined,getAll:()=>[]})}));
vi.mock('../lib/staff/session',()=>({staffSession:async()=>null,requireStaffApplication:vi.fn(),
  canAccessOffice:(staff:{offices:string[]},office:string)=>staff.offices.includes(office)}));
vi.mock('../lib/dropbox/server',()=>({requireEnabled:()=>{},clientForOffice:async()=>({filesUpload:m.upload,filesGetMetadata:m.metadata,
  filesDownload:m.download,filesListFolder:m.folder,filesListFolderContinue:m.more}),
  seal:(account:string,_purpose:string,data:unknown)=>JSON.stringify({account,data}),
  unseal:(token:string)=>JSON.parse(token),folderPath:()=>''}));
vi.mock('stripe',async(importOriginal)=>{
  const actual=await importOriginal<typeof import('stripe')>();
  return {default:class extends actual.default {
    constructor(...args:ConstructorParameters<typeof actual.default>) {
      super(...args);
      this.accounts.retrieve=vi.fn().mockResolvedValue({id:args[0]==='rk_test_synthetic_bos'?'acct_test_bos':'acct_synthetic'});
      this.checkout.sessions.create=m.create;
      this.checkout.sessions.retrieve=m.retrieve;
      this.checkout.sessions.expire=m.expire;
      this.paymentIntents.retrieve=m.intent;
      this.checkout.sessions.list=m.list;
    }
  }};
});
import {activateSixTablePreview} from '../lib/application-core/convergence-mode';
import {canEditFormalAmount,formalRows,readFormal,formalApplication,formalLegacy,indexFormalDocument,commitFormalDocument} from '../lib/application-core/formal-store';
import {issueLink,readLink,redeemLink,linkInput} from '../lib/crm/payment-link-server';
import {handleStandaloneEvent} from '../lib/crm/standalone-checkout';
import {caseQuote} from '../lib/crm/payment-link';
import {saveResult,setStatus,submitConverged} from '../lib/application-core/converged-store';
import {saveApplication} from '../lib/evaluation-application/server';
import {initialData,quote} from '../lib/evaluation-application/domain';
import {formalZelle,recordFormalPayment,reviewFormalZelle} from '../lib/application-core/formal-payments';
import {staffAction,application,addFile} from '../lib/evaluation-application/service';
import {checkout,applyCheckout,handleStripeEvent,cancel} from '../lib/evaluation-application/payments';
import {flushFormalEmails} from '../lib/evaluation-application/email';
import {initialDraft} from '../lib/application/model';
import {selectEvaluationService} from '../lib/application/evaluation';
import {formalStatusPath} from '../lib/evaluation-application/workflow';
import {readLocalPreviewStatus} from '../lib/customer-status/local-preview';
import {POST as lookupStatus} from '../app/api/customer-status/route';
import {readIntake,saveIntake} from '../lib/application/intake-server';
import {paymentOffice} from '../lib/customer-status/payment';
import {sendIntakeEmail} from '../lib/application/intake-email';
import {formalRecords,projectWorkspaceRecords} from '../lib/crm/workspace-server';
import {saveStatus,statusRequest} from '../lib/crm/status-server';
import {contextFor} from '../lib/dropbox/application';
import {listFormalDocuments} from '../lib/dropbox/formal-documents';
import {downloadIndexedBytes} from '../lib/application-core/documents';
import {convergeFormal} from '../scripts/database/converge-formal';
import {fromLegacyFormal} from '../lib/legacy-application/mapping';
const pg=process.env.APPLICATION_CORE_TEST_PG_BIN,copy=process.env.APPLICATION_FORMAL_SNAPSHOT;
const input=()=>{const d=initialData();Object.assign(d.client,{name:'Synthetic Client',email:'synthetic@example.invalid',phone:'617-555-0100',country:'US',street:'123 Test Street',city:'Boston',region:'MA',postal:'02110',office:'Miami',purpose:'education'});Object.assign(d.evaluee,{title:'mx',first:'Synthetic',last:'Applicant',birth:'2000-01-01'});d.educations=[{school:'Synthetic University',country:'US',degree:'Bachelor',start:'2018-09',end:'2022-06'}];d.services.document.tier='standard';d.terms=true;return {requestId:randomUUID(),locale:'en',data:d};};
const normalize=(value:any):any=>Array.isArray(value)?value.map(normalize):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalize(value[k])])):value;
const digest=(v:any)=>createHash('sha256').update(JSON.stringify(normalize(v))).digest('hex');
describe('formal amount edit eligibility',()=>{
 it('allows an unpaid open order only before its first checkout',()=>{
  expect(canEditFormalAmount('reviewing','unpaid',false)).toBe(true);
  expect(canEditFormalAmount('submitted','unpaid',true)).toBe(false);
  for(const status of ['completed','cancelled'])expect(canEditFormalAmount(status,'unpaid',false)).toBe(false);
  for(const payment of ['pending','paid','waived','partially_refunded','refunded'])expect(canEditFormalAmount('submitted',payment,false)).toBe(false);
 });
});
describe.skipIf(!pg)('formal evaluation using six tables after retirement',()=>{
 let dir:string,admin:ReturnType<typeof postgres>,runtime:ReturnType<typeof postgres>,started=false,snapshot:any,providers:any;
 const sql=()=>m.sql!;
 beforeAll(async()=>{
  dir=mkdtempSync(join(tmpdir(),'aet-formal-six-'));
  execFileSync(join(pg!,'initdb'),['-D',join(dir,'data'),'-U','core_rehearsal','-A','trust','--locale=C','--encoding=UTF8'],{stdio:'pipe'});
  execFileSync(join(pg!,'pg_ctl'),['-D',join(dir,'data'),'-l',join(dir,'pg.log'),'-o',`-F -k ${dir} -h '' -p 55452`,'-w','start'],{stdio:'pipe'});started=true;
  const args=['-h',dir,'-p','55452','-U','core_rehearsal','-d','postgres'];
  const opts={host:dir,port:55452,database:'postgres',max:5,onnotice:()=>{}};
  admin=postgres({...opts,username:'core_rehearsal'});
  await admin.unsafe('create role anon; create role authenticated; create role aet_preview_runtime login;');
  if(copy){snapshot=JSON.parse(readFileSync(join(copy,'snapshot.json'),'utf8'));providers=JSON.parse(readFileSync(join(copy,'providers.json'),'utf8'));execFileSync(join(pg!,'pg_restore'),[...args,'--exit-on-error','--single-transaction','--no-owner','--no-privileges',join(copy,'preview-before.dump')],{stdio:'pipe'});}
  else await admin.unsafe(readFileSync(new URL('../supabase/migrations/20261111010750_preview_six_table_core.sql',import.meta.url),'utf8'));
  await admin.unsafe(readFileSync(new URL('../supabase/migrations/20261111180424_preview_formal_six_table_support.sql',import.meta.url),'utf8'));
  await admin.unsafe('grant usage on schema aet_preview_shared to aet_preview_runtime;grant select,insert,update,delete on all tables in schema aet_preview_shared to aet_preview_runtime;');
  runtime=postgres({...opts,username:'aet_preview_runtime'});m.sql=runtime;
  for(const[k,v]of Object.entries({APP_ENV:'preview',APP_ORIGIN:'https://aet-test.vercel.app',APPLICATION_DATABASE_MODE:'cloud-preview',APPLICATION_DATABASE_URL:'postgresql://aet_preview_runtime.qrxztgdemfodemlcabcq:test@aws-0-us-west-1.pooler.supabase.com:6543/postgres',APPLICATION_TEST_EMAIL:'synthetic@example.invalid',APPLICATION_CORE_MODE:'six-preview',APPLICATION_CORE_PROVIDER_ACCOUNT:providers?.providerAccount||'acct_synthetic',VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'dev',VERCEL_BRANCH_URL:'aet-test.vercel.app',STAFF_LEGACY_MIGRATION_ENABLED:'false',STAFF_AUTH_CUTOVER_ENABLED:'false',PREEVAL_STRIPE_TEST_ENABLED:'true',STRIPE_TEST_SECRET_KEY:'sk_test_synthetic',DROPBOX_LEGACY_PILOT_ROOT:'/Team Files/WebsitesDev/AET-PreEvaluation-Test',RESEND_DEFAULT_FROM_NAME:'AET Test',RESEND_DEFAULT_FROM_ADDRESS:'test@example.invalid'}))vi.stubEnv(k,v);
  await activateSixTablePreview(runtime);
 },60000);
 afterAll(async()=>{vi.unstubAllEnvs();await runtime?.end();await admin?.end();if(started)execFileSync(join(pg!,'pg_ctl'),['-D',join(dir,'data'),'-m','immediate','-w','stop'],{stdio:'pipe'});if(dir)rmSync(dir,{recursive:true,force:true});});
 it('migrates the full historical copy without changing pre-evaluation, then physically drops all twelve old tables',async()=>{
  if(copy){
   const before:any={};for(const name of Object.keys(snapshot.tables).filter(n=>n.startsWith('aet_preview_shared.')))before[name]=(await admin`select to_jsonb(t) value from ${admin(name)} t order by to_jsonb(t)::text`).map(r=>r.value);
   const ids=await convergeFormal(admin,providers.files,providers.providerAccount);expect(ids.length).toBe(snapshot.tables['aet_preview_evaluation.applications'].length);
   for(const old of snapshot.tables['aet_preview_evaluation.applications']){
    const current=await readFormal(old.id);const legacy=snapshot.tables['aet_preview_legacy.fce_applications'].find((a:any)=>a.id===old.id);
    const educationIds=legacy.service_type.websiteQuote?.educationIds||[];
    const educations=snapshot.tables['aet_preview_legacy.fce_educations'].filter((e:any)=>e.application_id===old.id).sort((a:any,b:any)=>educationIds.indexOf(a.id)-educationIds.indexOf(b.id)||a.id.localeCompare(b.id));
    const expected=fromLegacyFormal(legacy,educations,old.data);
    expect(current.quote).toEqual(old.quote);expect(current.status).toBe(old.status);expect(current.data.services).toEqual(expected.services);expect(current.data.delivery).toEqual(expected.delivery);expect(current.data.educations.map((e:any)=>e.degree)).toEqual(expected.educations.map((e:any)=>e.degree));
    if(old.data.intakeVersion===2){expect((await readIntake(old.id)).data).toEqual(old.data.intake);expect((await readIntake(old.id)).email.state).toBe('sent');}
   }
   const tables:any={};for(const name of Object.keys(before)){const rows=(await admin`select to_jsonb(t) value from ${admin(name)} t order by to_jsonb(t)::text`).map(r=>r.value);const original=rows.filter(r=>!ids.includes(r.application_id||r.id));expect(digest(original)).toBe(digest(before[name]));tables[name.split('.')[1]]=rows.filter(r=>ids.includes(r.application_id||r.id));}
   writeFileSync(join(copy,'prepared.json'),JSON.stringify({ids,tables,sourceDigest:digest(snapshot.tables),providerAccount:providers.providerAccount}),{mode:0o600});
   const oldNames=Object.keys(snapshot.tables).filter(n=>!n.startsWith('aet_preview_shared.'));
   expect(oldNames).toHaveLength(12);await admin.unsafe('drop table '+oldNames.map(n=>n.split('.').map(p=>'"'+p+'"').join('.')).join(','));
   for(const id of ids)expect((await formalApplication(id,true)).id).toBe(id);
  }
  expect((await admin`select tablename from pg_tables where schemaname like 'aet_preview_%'`).length).toBe(6);
 });
 describe('CRM payment links', () => {
   const staff = {
     id: randomUUID(),
     role: 'admin' as const,
     staffRole: 'staff' as const,
     email: 'tech@meiyugroup.org',
     offices: ['Miami'],
     include_unassigned: false,
   };
   beforeAll(async () => {
     await admin.unsafe(
       readFileSync(new URL('../scripts/database/crm-payment-links.sql', import.meta.url), 'utf8'),
     );
   });
   it('issues a one-time office link and settles it only from the matching signed event', async () => {
     const quote = linkInput.parse({
       office: 'Miami',
       amount: 10000,
       total: 10330,
       description: 'Extra copies',
       target: null,
     });
     await expect(issueLink(staff, { ...quote, office: 'Boston' })).rejects.toMatchObject({
       code: 'access_denied',
     });
     await expect(issueLink(staff, { ...quote, total: 10000 })).rejects.toMatchObject({
       code: 'payment_changed',
     });
     const result = await issueLink(staff, quote);
     const token = result.url.split('/').pop()!;
     const { row } = await readLink(token);
     const other = await issueLink(staff, quote);
     await admin`update aet_preview_links.requests set expires_at=now()-interval '1 second' where id<> ${row.id}`;
     await expect(redeemLink(other.url.split('/').pop()!)).rejects.toMatchObject({ code: 'payment_changed' });
     const session = {
       id: 'cs_test_link',
       mode: 'payment',
       livemode: false,
       amount_total: 10330,
       currency: 'usd',
       status: 'open',
       payment_status: 'unpaid',
       metadata: { source: 'aet-crm-standalone', request_id: row.id },
       url: 'https://checkout.stripe.com/example',
     };
     m.create.mockResolvedValueOnce(session);
     m.retrieve.mockResolvedValueOnce(session);
     const calls = m.create.mock.calls.length;
     expect(await Promise.all([redeemLink(token), redeemLink(token)])).toEqual([session.url, session.url]);
     expect(m.create.mock.calls.length).toBe(calls + 1);
     expect(m.create.mock.lastCall?.[0].metadata).toMatchObject(session.metadata);
     const event = (total: number) =>
       ({
         type: 'checkout.session.completed',
         created: Math.floor(Date.now() / 1000),
         data: {
           object: {
             ...session,
             amount_total: total,
             status: 'complete',
             payment_status: 'paid',
             payment_intent: 'pi_link',
           },
         },
       }) as unknown as Stripe.Event;
     await expect(handleStandaloneEvent(event(9999), 'main')).rejects.toMatchObject({
       code: 'invalid_payment',
     });
     for (let i = 0; i < 2; i++) await expect(handleStandaloneEvent(event(10330), 'main')).resolves.toBe(true);
     expect((await readLink(token)).paid).toBe(true);
     await expect(redeemLink(token)).rejects.toMatchObject({ code: 'payment_changed' });
   });
   it('shows the paid linked quote without allowing another checkout or a new link', async () => {
     const { id } = await saveApplication(input());
     const app = await formalApplication(id, true);
     const q = caseQuote({ kind: 'formal', id }, 'Miami', app.total)!;
     const result = await issueLink(staff, q);
     const token = result.url.split('/').pop()!;
     expect((await readLink(token)).quote).toEqual(q);
     await expect(issueLink(staff, { ...q, description: 'Other fee' })).rejects.toMatchObject({
       code: 'payment_changed',
     });
     const url = 'https://checkout.stripe.com/example';
     m.create.mockResolvedValueOnce({ id: 'cs_test_linked', livemode: false, url });
     expect(await redeemLink(token)).toBe(url);
     expect(m.create.mock.lastCall?.[0]).toMatchObject({
       client_reference_id: id,
       metadata: { applicationId: id },
     });
     expect((await readLink(token)).paid).toBe(false);
     await admin`update aet_preview_shared.aet_service_detail set amount_cents=amount_cents+1 where application_id=${id}`;
     await expect(redeemLink(token)).rejects.toMatchObject({ code: 'payment_changed' });
     await admin`update aet_preview_shared.aet_service_detail set amount_cents=${q.amount} where application_id=${id}`;
     const intent = 'pi_linked';
     m.intent.mockResolvedValueOnce({
       id: intent, livemode: false, status: 'succeeded', currency: 'usd', amount: q.total,
       latest_charge: { livemode: false, currency: 'usd', amount: q.total, amount_refunded: 0, payment_intent: intent },
     });
     await applyCheckout({
       id: 'cs_test_linked', livemode: false, mode: 'payment', client_reference_id: id,
       metadata: m.create.mock.lastCall?.[0].metadata, currency: 'usd', amount_total: q.total,
       status: 'complete', payment_status: 'paid', payment_intent: intent,
     } as Stripe.Checkout.Session, 'evt_linked', 'checkout.session.completed');
     expect(await readLink(token)).toMatchObject({ paid: true, quote: q, row: { paid_at: null } });
     const { default: PaymentRequest } = await import('../app/[locale]/pay/[token]/page');
     const { renderToStaticMarkup } = await import('react-dom/server');
     const receipt = renderToStaticMarkup(await PaymentRequest({
       params: Promise.resolve({ token }), searchParams: Promise.resolve({}),
     }));
     expect(receipt).toContain('Payment received');
     expect(receipt).not.toContain('<form');
     await expect(redeemLink(token)).rejects.toMatchObject({ code: 'payment_changed' });
     await expect(issueLink(staff, q)).rejects.toMatchObject({ code: 'payment_changed' });
     await admin`update aet_preview_shared.aet_payments set payment_status='refunded', refunded_cents=amount_cents where application_id=${id}`;
     await expect(readLink(token)).rejects.toMatchObject({ code: 'payment_changed' });
   });
   it('recognizes a paid pre-evaluation after the assessment is completed', async () => {
     const app = await submitConverged({
       requestId: randomUUID(), locale: 'en', email: 'synthetic@example.invalid', firstName: 'Synthetic',
       middleName: '', lastName: 'Applicant', country: 'US', schoolName: 'Test University',
       countryOfStudy: 'US', degreeObtained: 'Bachelor', startDate: '2018-09', endDate: '2022-06',
       unified: { office: 'miami', notes: '' },
     });
     await setStatus(sql(), app.id, 'processing');
     await saveResult(sql(), app, { result: 'Bachelor', reasoning: 'Synthetic assessment' }, 'test');
     await admin`update aet_preview_shared.aet_ai_runs set state='completed' where application_id=${app.id}`;
     const q = caseQuote({ kind: 'preeval', id: app.id }, app.office, app.base_cents)!;
     const token = (await issueLink(staff, q)).url.split('/').pop()!;
     await admin`insert into aet_preview_shared.aet_payments
       (application_id, amount_cents, payment_status, provider, provider_account, provider_mode, source, paid_at)
       values (${app.id}, ${q.total}, 'paid', 'stripe', ${process.env.APPLICATION_CORE_PROVIDER_ACCOUNT!}, 'test', 'pre-evaluation', now())`;
     await setStatus(sql(), app.id, 'completed');
     expect(await readLink(token)).toMatchObject({ paid: true, quote: q });
     await expect(redeemLink(token)).rejects.toMatchObject({ code: 'payment_changed' });
   });
 });
 it('records one manual receipt with a private reference and locks further checkout', async () => {
   const { id } = await saveApplication(input());
   const staff = { id: randomUUID(), role: 'admin' as const, staffRole: 'staff' as const,
     email: 'staff@example.invalid', offices: ['Miami'], include_unassigned: false };
   const app = await formalApplication(id, true);
   expect(app.canRecordPayment).toBe(true);
   const receipt = { notes: 'PayPal in office', paymentId: 'private-test-reference' };
   const body = { expectedAmount: app.total, expectedOffice: 'Miami', version: app.version, receipt };
   await expect(recordFormalPayment(id, body, { ...staff, offices: ['Boston'] })).rejects.toMatchObject({code:'access_denied'});
   await expect(recordFormalPayment(id, { ...body, expectedAmount: 1 }, staff)).rejects.toMatchObject({code:'payment_changed'});
   await admin`insert into aet_preview_shared.aet_payments
     (application_id,amount_cents,payment_status,provider,provider_account,provider_mode,source)
     values (${id},${app.total},'open','stripe','acct_before_cutover','test','formal-evaluation')`;
   await expect(recordFormalPayment(id, body, staff)).rejects.toMatchObject({code:'payment_locked'});
   await admin`update aet_preview_shared.aet_payments set payment_status='expired' where application_id=${id}`;
   const attempts = await Promise.allSettled([recordFormalPayment(id, body, staff), recordFormalPayment(id, body, staff)]);
   expect(attempts.filter(result => result.status === 'fulfilled')).toHaveLength(1);
   expect(await formalApplication(id, true)).toMatchObject({ status: app.status, payment_status: 'paid', canRecordPayment: false,
     payments: [{ provider: 'manual', receipt, amount_cents: app.total, status: 'paid' }] });
   const customer = await formalApplication(id, false);
   expect(customer.payment_status).toBe('paid');
   expect(JSON.stringify(customer)).not.toContain(receipt.paymentId);
   await expect(checkout(id)).rejects.toMatchObject({ code: 'already_paid' });
   const send = vi.fn().mockResolvedValue('synthetic');
   await flushFormalEmails(send, id);
   expect(send).toHaveBeenCalledTimes(1);
   expect(JSON.stringify(send.mock.calls)).not.toContain(receipt.notes);
   expect(JSON.stringify(send.mock.calls)).not.toContain(receipt.paymentId);
 });
 it('keeps a reported transfer unpaid until a matching office verifies it, without a card fee', async () => {
   const { id } = await saveApplication(input());
   const staff = {
     id: randomUUID(),
     role: 'admin' as const,
     staffRole: 'staff' as const,
     email: 'staff@example.invalid',
     offices: ['Miami'],
     include_unassigned: false,
   };
   const app = await formalApplication(id, true);
   const order = { expectedAmount: app.total, expectedOffice: 'Miami' };
   const memo = app.zelle.memo;
   expect(memo).toMatch(/^AET-[0-9A-F]{12}$/);
   expect(await formalZelle(id, { ...order, action: 'zelle' })).toMatchObject({
     memo,
     test: true,
     email: 'transfer@example.invalid',
   });
   expect((await readFormal(id)).payment_status).toBe('unpaid');
   const report = { ...order, action: 'reportZelle', memo };
   await expect(formalZelle(id, { ...report, expectedAmount: 1 })).rejects.toMatchObject({
     code: 'payment_changed',
   });
   await expect(formalZelle(id, { ...report, expectedOffice: 'Boston' })).rejects.toMatchObject({
     code: 'payment_changed',
   });
   await Promise.all([formalZelle(id, report), formalZelle(id, report)]);
   const pending = await formalApplication(id, true);
   expect(pending).toMatchObject({
     payment_status: 'pending',
     checkoutTotal: app.total,
     zelle: { state: 'reported', memo },
   });
   expect(pending.payments).toHaveLength(1);
   expect(await readLocalPreviewStatus(id)).toMatchObject({
     zelle: { state: 'reported', memo },
     workflow: { readOnly: true, canPay: false },
   });
   await expect(checkout(id)).rejects.toMatchObject({ code: 'payment_locked' });
   await expect(cancel(id, 'customer')).rejects.toMatchObject({ code: 'payment_locked' });
   await expect(recordFormalPayment(id, { ...order, version: pending.version,
     receipt: { notes: 'PayPal', paymentId: 'test' } }, staff)).rejects.toMatchObject({code:'payment_changed'});
   const confirm = { ...report, action: 'confirm', version: pending.version };
   await expect(reviewFormalZelle(id, confirm, { ...staff, offices: ['Boston'] })).rejects.toMatchObject({
     code: 'access_denied',
   });
   await expect(reviewFormalZelle(id, { ...confirm, version: app.version }, staff)).rejects.toMatchObject({
     code: 'stale_version',
   });
   await reviewFormalZelle(id, confirm, staff);
   expect(await formalApplication(id, true)).toMatchObject({
     payment_status: 'paid',
     zelle: { state: 'paid', memo },
     payments: [{ status: 'paid', provider: 'zelle', amount_cents: app.total }],
   });
   await expect(reviewFormalZelle(id, confirm, staff)).rejects.toMatchObject({ code: 'stale_version' });
   await expect(checkout(id)).rejects.toMatchObject({ code: 'already_paid' });
   const send = vi.fn().mockResolvedValue('synthetic');
   await flushFormalEmails(send, id);
   await flushFormalEmails(send, id);
   expect(send).toHaveBeenCalledTimes(1);
 });
 it('allows a reviewed unmatched report to be dismissed and an actual receipt to be recorded later', async () => {
   const { id } = await saveApplication(input());
   const staff = {
     id: randomUUID(),
     role: 'admin' as const,
     staffRole: 'staff' as const,
     email: 'staff@example.invalid',
     offices: ['Miami'],
     include_unassigned: false,
   };
   const app = await formalApplication(id, true);
   const order = { expectedAmount: app.total, expectedOffice: 'Miami', memo: app.zelle.memo };
   await formalZelle(id, { ...order, action: 'reportZelle' });
   await reviewFormalZelle(
     id,
     { ...order, action: 'dismiss', version: (await readFormal(id)).version },
     staff,
   );
   expect(await formalApplication(id, true)).toMatchObject({
     payment_status: 'unpaid',
     zelle: { state: 'ready' },
   });
   await reviewFormalZelle(
     id,
     { ...order, action: 'confirm', version: (await readFormal(id)).version },
     staff,
   );
   expect((await readFormal(id)).payment_status).toBe('paid');
   const send = vi.fn().mockResolvedValue('synthetic');
   await flushFormalEmails(send, id);
   await flushFormalEmails(send, id);
   expect(send).toHaveBeenCalledTimes(1);
 });

 it('deduplicates both entry points and keeps education, prices and CRM in sync without old tables',async()=>{
  const raw=input(),a=await saveApplication(raw);expect((await saveApplication(raw)).id).toBe(a.id);
  await expect(saveApplication({...raw,data:{...raw.data,notes:'changed'}})).rejects.toMatchObject({code:'idempotency_conflict'});
  const r=await application(a.id,true);expect(r.quote).toEqual(quote(raw.data));expect(r.data.educations).toEqual(raw.data.educations);expect(r.payment_status).toBe('unpaid');expect(r.audit).toEqual([]);
  const legacy=await formalLegacy(a.id);expect(legacy.educations).toHaveLength(1);
  expect(await readLocalPreviewStatus(a.id)).toMatchObject({id:a.id, source:'preview', isLegacyFormal:false,
    details:{delivery:{report:'pdf'},quote:{min:r.quote.min}},workflow:{readOnly:true,canPay:false}});
  const lookup=await lookupStatus(new Request('https://aet-test.vercel.app/api/customer-status?source=preview',{method:'POST',
    headers:{origin:'https://aet-test.vercel.app','content-type':'application/json'},body:JSON.stringify({applicationId:a.id})}));
  expect(lookup.status).toBe(200);
  expect(await lookup.json()).toMatchObject({id:a.id, isLegacyFormal:false, client:{name:raw.data.client.name},
    educations:[{school:raw.data.educations[0].school}], details:{delivery:{report:'pdf'},quote:{min:r.quote.min}},
    workflow:{canPay:true}});
  const workspace=await projectWorkspaceRecords(sql(),formalRecords(sql()),{view:'formal',q:a.id},{email:'staff@example.invalid',offices:['Miami'],include_unassigned:false},true);expect(workspace.total).toBe(1);expect(workspace.rows[0].amount).toBe(r.total);
  const other=await projectWorkspaceRecords(sql(),formalRecords(sql()),{q:a.id},{email:'staff@example.invalid',offices:['Boston'],include_unassigned:false},true);expect(other.total).toBe(0);
 });
 function intakeInput(office:string,purpose:string) {
  const data={...initialDraft('evaluation'),evaluationTerms:true, dateOfBirth:'1994-06-12',contactName:'Synthetic New Intake',email:'synthetic@example.invalid',phone:'+1 617 555 0100',office,pronouns:'mx',firstName:'Synthetic',lastName:'Intake',purpose,notes:purpose==='licensure'?'CSLB application':'',educations:input().data.educations};
  data.evaluationRequest=selectEvaluationService(data.evaluationRequest,'document',1);
  return {requestId:randomUUID(),locale:'zh',data};
 }
 it.each(['education','licensure'])('submits a new v2 intake for %s and delivers one English confirmation without an emails table',async purpose=>{
  const raw=intakeInput('miami',purpose),{data}=raw;
  const created=await saveIntake(raw);expect((await saveIntake(raw)).id).toBe(created.id);
  const receipt=await readIntake(created.id);expect(receipt.data.contactName).toBe(data.contactName);expect(receipt.locale).toBe('zh');expect(receipt.workflowEnabled).toBe(true);
  expect(receipt.data).toMatchObject({purpose,notes:data.notes});
  expect(await readLocalPreviewStatus(created.id)).toMatchObject({id:created.id,client:{name:data.contactName,purpose:'evaluation-'+purpose,notes:data.notes},
    educations:[{school:data.educations[0].school}],details:{quote:receipt.quote},documents:{state:'indexed', files:[]},
    workflow:{readOnly:true,canPay:false,report:null}});
  const status=await lookupStatus(new Request('https://aet-test.vercel.app/api/customer-status',{method:'POST',
    headers:{origin:'https://aet-test.vercel.app','content-type':'application/json'},body:JSON.stringify({applicationId:created.id})}));
  expect(status.status).toBe(200);
  expect(await status.json()).toMatchObject({id:created.id,payment:'unpaid',client:{name:data.contactName},
    evaluee:{first:data.firstName},educations:[{school:data.educations[0].school}],
    details:{delivery:{report:'pdf'},quote:receipt.quote},workflow:{canPay:true}});
  const transport=vi.fn().mockResolvedValue('mail_intake_six');await sendIntakeEmail(created.id,transport);await sendIntakeEmail(created.id,transport);
  expect(transport).toHaveBeenCalledTimes(1);expect((await readIntake(created.id)).email.state).toBe('sent');
 });
 it('retries a failed dedicated upload into the same document slot and records its File ID',async()=>{
  const a=await saveApplication(input());const file=new File(['%PDF-1.7\nsynthetic'], 'test.pdf',{type:'application/pdf'});
  m.upload.mockRejectedValueOnce(new Error('synthetic failure'));
  await expect(addFile(a.id,file,'document','customer')).rejects.toMatchObject({code:'upload_failed'});
  m.upload.mockImplementation(async(args:any)=>({result:{'.tag':'file',id:'id:upload_'+a.id,rev:'1',path_display:args.path,name:'test.pdf',size:file.size,content_hash:'synthetic'}}));
  await addFile(a.id,file,'document','customer');expect((await application(a.id,true)).files).toHaveLength(1);expect((await readFormal(a.id)).status).toBe('reviewing');
  const {row:legacy}=await formalLegacy(a.id);const row={id:legacy.id,first_name:legacy.first_name,last_name:legacy.last_name,office:legacy.office,status:legacy.status,submitted_at:new Date(legacy.submitted_at).toISOString()};expect(contextFor(row,'evaluation').canUpload).toBe(true);
  expect(contextFor({...row,status:'needs_information'},'evaluation').canUpload).toBe(true);
  expect(contextFor({...row,status:'completed'},'evaluation').canUpload).toBe(false);
  expect(contextFor({...row,status:'cancelled'},'evaluation').canUpload).toBe(false);
  expect((await sql()`select storage_file_id,upload_version from aet_preview_shared.aet_documents where application_id=${a.id}`)[0]).toMatchObject({storage_file_id:'id:upload_'+a.id,upload_version:2});
 });
 it('serializes shared upload commits with staff changes and rejects uploads after completion',async()=>{
  const a=await saveApplication(input());
  let entered!:()=>void,release!:()=>void;
  const started=new Promise<void>(r=>entered=r),gate=new Promise<void>(r=>release=r);
  const original=await application(a.id,true);
  const upload=commitFormalDocument(a.id,'AET_App',async()=>{entered();await gate;return{id:'id:shared_'+a.id,name:'shared.pdf',rev:'1',size:100};});
  await started;
  const stale=staffAction(a.id,{action:'notes',version:original.version,notes:'Concurrent edit'},'staff');
  const rejected=expect(stale).rejects.toMatchObject({code:'stale_version'});
  release();await upload;await rejected;
  const updated=await application(a.id,true);expect(updated.input_version).toBe(original.input_version+1);expect(updated.files).toHaveLength(1);
  await sql()`update aet_preview_shared.aet_core_applications set status='completed' where id=${a.id}`;
  const commit=vi.fn();await expect(commitFormalDocument(a.id,'AET_App',commit)).rejects.toMatchObject({code:'application_locked'});expect(commit).not.toHaveBeenCalled();
 });
 it('uses versioned staff writes and blocks premature report release',async()=>{
  const a=await saveApplication(input());let r=await application(a.id,true);
  await staffAction(a.id,{action:'notes',version:r.version,notes:'Internal only'},'staff');
  await expect(staffAction(a.id,{action:'notes',version:r.version,notes:'stale'},'staff')).rejects.toMatchObject({code:'stale_version'});
  const customer=await application(a.id,false);
  expect(customer.staff_notes).toBeUndefined();
  expect(customer.informationEmail).toBeUndefined();
  r=await application(a.id,true);
  expect(r).toMatchObject({staff_notes:'Internal only',informationEmail:'test'});
  await expect(staffAction(a.id,{action:'status',version:r.version,status:'processing',message:''},'staff')).rejects.toMatchObject({code:'payment_and_documents_required'});
 });
 it('keeps CRM status on the current workflow and cannot skip report release',async()=>{
  const member={id:randomUUID(),role:'admin' as const,staffRole:'staff' as const,email:'office@example.invalid',offices:['Miami'],include_unassigned:false};
  const access={current:true,legacy:'off' as const};
  async function change(id:string,next:string){
   const row=await readFormal(id);
   return saveStatus(statusRequest.parse({source:'current',kind:'formal',preview:true,id,next,office:row.office,
     status:row.status,payment_status:row.payment_status,updated_at:row.updated_at.toISOString()}),member,access);
  }
  const unpaid=await saveApplication(input());
  await expect(change(unpaid.id,'cancelled')).resolves.toMatchObject({status:'cancelled',payment_status:'unpaid'});
  const {id}=await saveApplication(input());
  await sql()`insert into aet_preview_shared.aet_payments(application_id,amount_cents,payment_status,provider,provider_account,provider_mode,source,checkout_session_id)
    values (${id},12000,'paid','stripe',${process.env.APPLICATION_CORE_PROVIDER_ACCOUNT!},'test','formal-evaluation',${'cs_'+id})`;
  await expect(change(id,'cancelled')).rejects.toMatchObject({code:'invalid_status'});
  await expect(change(id,'processing')).rejects.toMatchObject({code:'payment_and_documents_required'});
  await sql()`insert into aet_preview_shared.aet_documents(id,application_id,storage_location,storage_file_id,storage_rev,original_filename,access_scope,upload_context)
    values(${randomUUID()},${id},'AET_App',${'id:doc_'+id},'1','degree.pdf','customer_input','{}')`;
  await expect(change(id,'processing')).resolves.toMatchObject({status:'processing',payment_status:'paid'});
  await expect(change(id,'completed')).rejects.toMatchObject({code:'invalid_status'});
  expect((await application(id,false)).status).toBe('processing');
  expect((await sql()`select status from aet_preview_shared.aet_service_detail where application_id=${id}`)[0].status).toBe('processing');
 });
 it('adjusts a fixed fee, notifies the applicant and locks the new Stripe price after checkout',async()=>{
  const {id}=await saveApplication(input());
  const before=await application(id,true);
  expect(before.canEditAmount).toBe(true);
  const change={action:'adjust_amount',version:before.version,total:14000,explanation:'Updated evaluation fee.'};
  await expect(staffAction(id,{...change,total:49},'staff')).rejects.toThrow();
  await staffAction(id,change,'staff');
  await expect(staffAction(id,change,'staff')).rejects.toMatchObject({code:'stale_version'});
  const after=await application(id,false);
  expect(after.quote).toEqual(before.quote);
  expect(after.total).toBe(14000);
  expect(after.confirmed_quote).toMatchObject({kind:'adjusted',total:14000,explanation:change.explanation});
  await expect(staffAction(id,{...change,version:after.version},'staff')).rejects.toMatchObject({code:'amount_unchanged'});
  m.create.mockResolvedValue({id:'cs_test_'+id,livemode:false,url:'https://checkout.stripe.com/test',status:'open'});
  await checkout(id);
  expect(m.create.mock.lastCall?.[0].line_items[0].price_data.unit_amount).toBe(14000);
  expect(after.checkoutTotal).toBe(14449);
  expect(m.create.mock.lastCall?.[0].line_items[1].price_data).toMatchObject({unit_amount:449, product_data:{name:'Payment processing fee'}});
  expect((await application(id,true)).payments?.[0].amount_cents).toBe(14449);
  const mail=vi.fn().mockResolvedValue('mail_adjusted');
  await flushFormalEmails(mail,id);
  await flushFormalEmails(mail,id);
  expect(mail).toHaveBeenCalledTimes(1);
  expect(mail.mock.calls[0][0].html).toContain('$140.00');
  const current=await application(id,true);
  expect(current.canEditAmount).toBe(false);
  const attempt={...change,total:12000,version:current.version};
  await expect(staffAction(id,attempt,'staff')).rejects.toMatchObject({code:'quote_locked'});
  await sql()`update aet_preview_shared.aet_payments set payment_status='expired' where application_id=${id}`;
  expect((await application(id,true)).canEditAmount).toBe(false);
  await expect(staffAction(id,attempt,'staff')).rejects.toMatchObject({code:'quote_locked'});
 });
 it('requires verified Stripe expiry before switching a current application to Zelle', async () => {
   const { id } = await saveApplication(input());
   const app = await formalApplication(id, true);
   const order = { expectedAmount: app.total, expectedOffice: app.office };
   const session = {
     id: 'cs_switch_' + id,
     livemode: false,
     mode: 'payment',
     client_reference_id: id,
     currency: 'usd',
     amount_total: app.checkoutTotal,
     status: 'open',
     payment_status: 'unpaid',
     url: 'https://checkout.stripe.com/synthetic',
     metadata: { pilot: 'aet-formal-2026-local', applicationId: id },
   };
   m.create.mockResolvedValueOnce(session);
   await checkout(id);
   expect((await formalApplication(id, true)).zelle.state).toBe('stripe');
   m.retrieve.mockResolvedValue(session);
   await expect(formalZelle(id, { ...order, action: 'zelle' })).rejects.toMatchObject({
     code: 'payment_locked',
   });
   await expect(
     formalZelle(id, { ...order, action: 'reportZelle', memo: app.zelle.memo }),
   ).rejects.toMatchObject({ code: 'payment_locked' });
   m.expire.mockResolvedValueOnce(session);
   await expect(formalZelle(id, { ...order, action: 'switchToZelle' })).rejects.toMatchObject({
     code: 'payment_reconciliation_required',
   });
   expect((await readFormal(id)).payment_status).toBe('pending');
   m.expire.mockResolvedValueOnce({ ...session, status: 'expired' });
   expect(await formalZelle(id, { ...order, action: 'switchToZelle' })).toMatchObject({
     memo: app.zelle.memo,
     test: true,
   });
   expect((await readFormal(id)).payment_status).toBe('unpaid');
   m.retrieve.mockReset();
 });

 it('honors a formal checkout opened before processing fees were added',async()=>{
  const {id}=await saveApplication(input()),order=await application(id,false);
  await sql()`insert into aet_preview_shared.aet_payments(application_id,amount_cents,payment_status,provider,provider_account,provider_mode,source,checkout_session_id)
    values (${id},${order.total!},'open','stripe',${process.env.APPLICATION_CORE_PROVIDER_ACCOUNT!},'test','formal-evaluation',${'cs_'+id})`;
  expect((await application(id,false)).checkoutTotal).toBe(order.total);
  const session={id:'cs_'+id,livemode:false,mode:'payment',metadata:{pilot:'aet-formal-2026-local',applicationId:id},
    client_reference_id:id,currency:'usd',amount_total:order.total,status:'expired',payment_status:'unpaid'} as unknown as Stripe.Checkout.Session;
  await expect(applyCheckout({...session,amount_total:1},'wrong','checkout.session.expired')).rejects.toMatchObject({code:'invalid_payment'});
  await applyCheckout(session,'expired','checkout.session.expired');
  expect((await application(id,false)).checkoutTotal).toBe(order.total);
  m.create.mockResolvedValue({id:'cs_retry_'+id,livemode:false,url:'https://checkout.example.invalid/retry'});
  await checkout(id);
  expect(m.create.mock.lastCall?.[0].line_items).toHaveLength(1);
  expect(m.create.mock.lastCall?.[0].line_items[0].price_data.unit_amount).toBe(order.total);
 });
 it('keeps New York intake, Status, files and CRM access separate from Boston office ownership',async()=>{
  const {id}=await saveIntake(intakeInput('nyc','licensure'));
  expect((await readIntake(id)).data.office).toBe('nyc');
  const status=await readLocalPreviewStatus(id);
  expect(status?.office).toBe('New York');
  expect(paymentOffice(status!.office)).toEqual({contact:'nyc',payment:'nyc'});
  const workspace=(office:string)=>projectWorkspaceRecords(sql(),formalRecords(sql()),{view:'formal',q:id},
    {email:'staff@example.invalid',offices:[office],include_unassigned:false},true);
  expect((await workspace('New York')).total).toBe(1);
  expect((await workspace('Boston')).total).toBe(0);
  const file=new File(['%PDF-1.7\nsynthetic'],'nyc.pdf',{type:'application/pdf'});
  m.upload.mockImplementationOnce(async({path})=>({result:{'.tag':'file',id:'id:upload_'+id,rev:'1',path_display:path,name:file.name,size:file.size,content_hash:'synthetic'}}));
  await addFile(id,file,'document','customer');
  expect(await sql()`select storage_location,storage_path,mime_type from aet_preview_shared.aet_documents where application_id=${id}`)
    .toEqual([{storage_location:'AET_App_East',storage_path:expect.stringContaining('/AET/New York/Synthetic Intake - '+id+'/'),mime_type:'application/pdf'}]);
  expect((await readFormal(id)).office).toBe('New York');
 });
 it.each(['Boston','New York'])('refreshes only the indexed NYC case folder under %s',async root=>{
  const {id}=await saveIntake(intakeInput('nyc','licensure'));
  const context=contextFor({id,office:'New York',first_name:'Synthetic',last_name:'Intake',submitted_at:new Date().toISOString()},'evaluation');
  const folder='/AET/'+root+'/Synthetic Intake - '+id;
  const file={'.tag':'file',id:'id:'+id,name:'degree.pdf',size:100,rev:'1',path_display:folder+'/degree.pdf'};
  await indexFormalDocument(id,'AET_App_East',file);
  const added={...file,id:'id:extra'+id,name:'new.PDF',path_display:folder+'/new.PDF'};
  const unrelated={...file,id:'id:other'+id,path_display:folder+'-other/degree.pdf'};
  m.folder.mockReset().mockResolvedValueOnce({result:{entries:[file,added,unrelated],has_more:false}});
  expect((await listFormalDocuments(context,null,true)).files).toHaveLength(2);
  expect(m.folder).toHaveBeenCalledTimes(1);
  expect(m.folder).toHaveBeenCalledWith({path:folder,limit:100});
  expect(await sql()`select mime_type from aet_preview_shared.aet_documents where application_id=${id}`)
    .toEqual([{mime_type:'application/pdf'},{mime_type:'application/pdf'}]);
  m.metadata.mockImplementation(({path})=>({result:[file,added].find(entry=>entry.id===path)}));
  const extra=new File(['%PDF-1.7\nsupplement'],'extra.pdf',{type:'application/pdf'});
  m.upload.mockImplementationOnce(async({path})=>({result:{...file,id:'id:more'+id,name:extra.name,path_display:path,size:extra.size}}));
  try {
   await addFile(id,extra,'document','customer');
   expect(m.upload).toHaveBeenLastCalledWith(expect.objectContaining({path:expect.stringContaining(folder+'/')}));
  } finally { m.metadata.mockReset(); }
 });
 it.each(['Boston','New York'])('uses the BOS test account and controlled recipient for a %s Preview order',async office=>{
  const settings={APPLICATION_CORE_PROVIDER_ACCOUNT_BOS:'acct_test_bos',STRIPE_TEST_SECRET_KEY_BOS:'rk_test_synthetic_bos',
    STRIPE_TEST_WEBHOOK_SECRET_BOS:'whsec_test_bos'};
  const original=Object.keys(settings).map(key=>[key,process.env[key]] as const);
  try {
   for(const [key,value] of Object.entries(settings)) vi.stubEnv(key,value);
   const raw=input();
   raw.data.client.office='Boston';
   raw.data.client.email='applicant@example.invalid';
   const {id}=office==='Boston' ? await saveApplication(raw) : await saveIntake(intakeInput('nyc','education'));
   const amount=(await application(id,false)).checkoutTotal;
   const session={id:'cs_bos_'+id,livemode:false,mode:'payment',client_reference_id:id,currency:'usd',amount_total:amount,
    status:'complete',payment_status:'paid',payment_intent:'pi_'+id};
   m.create.mockResolvedValueOnce({...session,status:'open',payment_status:'unpaid',url:'https://checkout.example.invalid/bos'});
   await checkout(id);
   const params=m.create.mock.lastCall?.[0];
   expect(params.customer_email).toBe('synthetic@example.invalid');
   expect(params.metadata.pilot).toBe('aet-formal-2026-local');
   expect(await sql()`select provider_account,provider_mode from aet_preview_shared.aet_payments where application_id=${id}`)
    .toEqual([{provider_account:'acct_test_bos',provider_mode:'test'}]);
   m.intent.mockResolvedValueOnce({id:session.payment_intent,livemode:false,status:'succeeded',currency:'usd',amount,
    latest_charge:{livemode:false,currency:'usd',amount,amount_refunded:0,payment_intent:session.payment_intent}});
   await handleStripeEvent({id:'evt_bos_'+id,type:'checkout.session.completed',livemode:false,
    data:{object:{...session,metadata:params.metadata}}} as Stripe.Event,'bos');
   expect((await readFormal(id)).payment_status).toBe('paid');
  } finally {
   for(const [key,value] of original) vi.stubEnv(key,value);
  }
 });
 it('retains a single payment and receipt on repeated/out-of-order callbacks; refunds withhold reports',async()=>{
  const a=await saveApplication(input()),r=await application(a.id,true),session:any={mode:'payment',id:'cs_'+a.id,livemode:false,client_reference_id:a.id,metadata:{pilot:'aet-formal-2026-local',applicationId:a.id},currency:'usd',amount_total:r.checkoutTotal,status:'complete',payment_status:'paid',payment_intent:'pi_'+a.id};
  m.create.mockResolvedValue({...session,url:'https://checkout.stripe.com/synthetic',status:'open'});
  const charge:any={id:'ch_'+a.id,livemode:false,currency:'usd',amount:r.checkoutTotal,amount_refunded:0,payment_intent:session.payment_intent};
  m.intent.mockResolvedValue({id:session.payment_intent,livemode:false,status:'succeeded',currency:'usd',amount:r.checkoutTotal,latest_charge:charge});
  await checkout(a.id);await Promise.all([applyCheckout(session,'evt_a','checkout.session.completed'),applyCheckout(session,'evt_a','checkout.session.completed')]);
  expect((await application(a.id,true)).payments).toHaveLength(1);expect((await application(a.id,true)).payment_status).toBe('paid');
  const [settled]=await sql()`select paid_at from aet_preview_shared.aet_payments where application_id=${a.id}`;
  expect(settled.paid_at).toBeInstanceOf(Date);
  expect((await application(a.id,true)).payments?.[0].paid_at).toEqual(settled.paid_at);
  expect((await application(a.id,false)).payments).toBeUndefined();
  const n=(await readFormal(a.id)).notification_state.payment;expect(n.state).toBe('queued');
  await applyCheckout({...session,payment_status:'unpaid',status:'expired'},'evt_late','checkout.session.expired');expect((await readFormal(a.id)).payment_status).toBe('paid');expect((await readFormal(a.id)).notification_state.payment.id).toBe(n.id);
  await expect(applyCheckout({...session,amount_total:1},'evt_wrong','checkout.session.completed')).rejects.toMatchObject({code:'invalid_payment'});
  const transport=vi.fn().mockResolvedValue('mail_formal');await flushFormalEmails(transport);await flushFormalEmails(transport);expect(transport).toHaveBeenCalledTimes(1);
  const docId=randomUUID(),reportId=randomUUID();
  await sql()`insert into aet_preview_shared.aet_documents(id,application_id,storage_location,storage_file_id,storage_rev,original_filename,access_scope,upload_context) values(${docId},${a.id},'AET_App',${'id:doc_'+a.id},'1','degree.pdf','customer_input','{}'),(${reportId},${a.id},'AET_App',${'id:report_'+a.id},'1','report.pdf','staff_only','{"input_version":1}')`;
  expect(await readLocalPreviewStatus(a.id)).toMatchObject({payment:'paid', documents:{files:[{id:docId}]},
    workflow:{checkoutTotal:r.checkoutTotal,report:null}});
  let next=await application(a.id,true);await staffAction(a.id,{action:'status',version:next.version,status:'processing',message:''},'staff');next=await application(a.id,true);
  await staffAction(a.id,{action:'release',version:next.version,fileId:reportId},'staff');expect((await application(a.id,false)).files.some(f=>f.id===reportId)).toBe(true);
  expect((await readLocalPreviewStatus(a.id))?.workflow?.report).toEqual({id:reportId,name:'report.pdf'});
  charge.amount_refunded=r.checkoutTotal;await handleStripeEvent({id:'evt_refund',type:'charge.refunded',livemode:false,data:{object:charge}} as Stripe.Event);
  expect((await application(a.id,false)).files.some(f=>f.id===reportId)).toBe(false);expect((await application(a.id,true)).payment_status).toBe('refunded');
  expect((await readLocalPreviewStatus(a.id))?.workflow?.report).toBeNull();
  await applyCheckout(session,'evt_repeat','checkout.session.completed');expect((await application(a.id,true)).payment_status).toBe('refunded');
 });
 it('lists only indexed ready inputs and reconciles a complete Dropbox scan on demand',async()=>{
  const {id}=await saveApplication(input());
  const context=contextFor({id,office:'Miami',first_name:'Synthetic',last_name:'Applicant',submitted_at:new Date().toISOString()},'evaluation');
  const folder='/Team Files/WebsitesDev/Miami/Synthetic Applicant - '+id;
  const file={'.tag':'file',id:'id:'+id,name:'degree.pdf',size:100,rev:'1',path_display:folder+'/degree.pdf'};
  await indexFormalDocument(id,'AET_App',file);
  await sql()`insert into aet_preview_shared.aet_documents (application_id,storage_location,storage_file_id,storage_rev,original_filename,size_bytes,access_scope,upload_state)
    values (${id},'AET_App',${'id:report'+id},'r','report.pdf',100,'staff_only','ready'),
           (${id},null,null,null,'pending.pdf',101,'customer_input','uploading')`;
  m.folder.mockReset();m.more.mockReset();m.metadata.mockReset();
  const initial=await listFormalDocuments(context);
  expect(initial.files).toEqual([{id:file.id,name:'degree.pdf',size:100,uploadedAt:expect.any(String),pathDisplay:''}]);
  expect(m.folder).not.toHaveBeenCalled();
  expect(m.metadata).not.toHaveBeenCalled();
  const second={...file,id:'id:second'+id,name:'new.pdf',path_display:folder+'/new.pdf'};
  m.folder.mockResolvedValue({result:{entries:[file],has_more:true,cursor:'page2'}});
  m.more.mockResolvedValue({result:{entries:[second,{'.tag':'folder',name:'_reports'}],has_more:false}});
  expect((await listFormalDocuments(context,null,true)).files.map(f=>f.name)).toEqual(['new.pdf','degree.pdf']);
  expect(m.more).toHaveBeenCalledWith({cursor:'page2'});
  expect(m.metadata).not.toHaveBeenCalled();
  const version=(await readFormal(id)).input_version;
  const unrelated={...file,id:'id:extra'+id,name:'extra.pdf',path_display:folder+'/extra.pdf'};
  m.folder.mockResolvedValue({result:{entries:[second,unrelated],has_more:false}});
  m.metadata.mockResolvedValueOnce({result:{...file,name:'renamed.pdf',path_display:'/Moved/renamed.pdf'}});
  const moved=await listFormalDocuments(context,null,true);
  expect(moved.files).toHaveLength(2);
  expect(moved.files[1]).toMatchObject({name:'renamed.pdf',uploadedAt:initial.files[0].uploadedAt});
  expect((await readFormal(id)).input_version).toBe(version);
  m.folder.mockResolvedValueOnce({result:{entries:[unrelated],has_more:true,cursor:'incomplete'}});
  m.more.mockRejectedValueOnce(new Error('incomplete scan'));
  await expect(listFormalDocuments(context,null,true)).rejects.toThrow('incomplete scan');
  expect((await listFormalDocuments(context)).files).toEqual(moved.files);
  await sql()`insert into aet_preview_shared.aet_documents (application_id,storage_location,storage_file_id,storage_rev,original_filename,size_bytes,access_scope,upload_state)
    select ${id},'AET_App','id:'||${id}::text||i,'1','sample.pdf',10,'customer_input','ready' from generate_series(1,100) i`;
  const first=await listFormalDocuments(context);
  expect(first.files).toHaveLength(100);
  expect((await listFormalDocuments(context, first.nextCursor)).files).toEqual(moved.files);
  await expect(listFormalDocuments({...context,id:randomUUID()},first.nextCursor)).rejects.toMatchObject({status:403});
 });
 it('checks the downloaded ID and report revision without a metadata preflight',async()=>{
  const row={storage_location:'AET_App',storage_file_id:'id:released',storage_rev:'verified'};
  const result={id:row.storage_file_id,rev:row.storage_rev,fileBinary:Buffer.from('published')};
  m.metadata.mockReset();m.download.mockReset().mockResolvedValue({result});
  expect(await downloadIndexedBytes(row,true)).toEqual(result.fileBinary);
  expect(m.download).toHaveBeenCalledTimes(1);
  expect(m.metadata).not.toHaveBeenCalled();
  await expect(downloadIndexedBytes({...row,storage_rev:'old'},true)).rejects.toMatchObject({code:'report_not_ready'});
  await expect(downloadIndexedBytes({...row,storage_file_id:'id:other'})).rejects.toMatchObject({code:'document_unavailable'});
 });
 it('tracks shared uploads by File ID and detects changed content without duplicating files',async()=>{
  const a=await saveApplication(input());const metadata={id:'id:'+a.id,name:'degree.pdf',size:100,rev:'1',path_display:'/Team Files/WebsitesDev/Miami/Synthetic Applicant - '+a.id+'/degree.pdf'};
  await indexFormalDocument(a.id,'AET_App',metadata);const v=(await readFormal(a.id)).input_version;
  await indexFormalDocument(a.id,'AET_App',{...metadata,path_display:metadata.path_display.replace('degree.pdf','renamed.pdf'),name:'renamed.pdf'});expect((await readFormal(a.id)).input_version).toBe(v);expect((await application(a.id,true)).files).toHaveLength(1);
  await indexFormalDocument(a.id,'AET_App',{...metadata,rev:'2'});expect((await readFormal(a.id)).input_version).toBe(v+1);
  const b=await saveApplication(input());await expect(indexFormalDocument(b.id,'AET_App',metadata)).rejects.toMatchObject({code:'document_application_mismatch'});
 });
 it('still cancels unpaid applications and rejects further dedicated uploads',async()=>{
  const a=await saveApplication(input());await cancel(a.id,'customer');expect((await readFormal(a.id)).status).toBe('cancelled');
  await expect(addFile(a.id,new File(['%PDF-1.7\nsynthetic'], 'test.pdf',{type:'application/pdf'}),'document','customer')).rejects.toMatchObject({code:'application_locked'});
 });
 it('completes unified intake, information request, quote, payment and private PDF publication',async()=>{
  const data={...initialDraft('evaluation'),evaluationTerms:true, dateOfBirth:'1994-06-12',contactName:'Synthetic Workflow',email:'synthetic@example.invalid',phone:'+1 617 555 0100',office:'miami',pronouns:'mx',firstName:'Synthetic',lastName:'Workflow',purpose:'education',educations:input().data.educations};
  data.evaluationRequest=selectEvaluationService(data.evaluationRequest,'course',1);data.evaluationRequest.translation=true;
  const saved=await saveIntake({requestId:randomUUID(),locale:'zh',data});let r=await application(saved.id,true);
  expect(r.total).toBeNull();await expect(checkout(r.id)).rejects.toMatchObject({code:'quote_required'});
  await staffAction(r.id,{action:'status',status:'needs_information',message:'Please upload a synthetic transcript.',version:r.version},'staff');
  const transport=vi.fn().mockResolvedValue('mail_unified');await flushFormalEmails(transport,r.id);await flushFormalEmails(transport,r.id);
  expect(transport).toHaveBeenCalledTimes(1);expect(transport.mock.calls[0][0].cc).toEqual([]);
  expect(transport.mock.calls[0][0].html).toContain('/zh/status?source=preview');
  await indexFormalDocument(r.id,'AET_App',{id:'id:'+r.id,name:'synthetic.pdf',size:100,rev:'1',path_display:'/Team Files/WebsitesDev/Miami/Synthetic Workflow - '+r.id+'/synthetic.pdf'});
  r=await application(r.id,true);
  await staffAction(r.id,{action:'quote',base:r.quote.min,additional:3500,explanation:'Synthetic translation quote',version:r.version},'staff');
  await flushFormalEmails(transport,r.id);r=await application(r.id,true);
  expect(r.total).toBe(r.quote.min+3500);
  const session:any={mode:'payment',id:'cs_'+r.id,livemode:false,client_reference_id:r.id,metadata:{pilot:'aet-formal-2026-local',applicationId:r.id},currency:'usd',amount_total:r.checkoutTotal,status:'complete',payment_status:'paid',payment_intent:'pi_'+r.id};
  m.create.mockResolvedValue({...session,url:'https://checkout.stripe.com/synthetic',status:'open'});
  m.retrieve.mockResolvedValue({...session,url:'https://checkout.stripe.com/synthetic',status:'open',payment_status:'unpaid'});
  await checkout(r.id);await checkout(r.id);
  expect(m.create.mock.lastCall?.[0].success_url).toContain(formalStatusPath(r));
  expect((await application(r.id,true)).payments).toHaveLength(1);
  r=await application(r.id,true);await expect(staffAction(r.id,{action:'quote',base:r.quote.min,additional:3500,explanation:'Changed quote',version:r.version},'staff')).rejects.toMatchObject({code:'quote_locked'});
  m.intent.mockResolvedValue({id:session.payment_intent,livemode:false,status:'succeeded',currency:'usd',amount:r.checkoutTotal,latest_charge:{id:'ch_'+r.id,livemode:false,currency:'usd',amount:r.checkoutTotal,amount_refunded:0,payment_intent:session.payment_intent}});
  await applyCheckout(session,'evt_unified','checkout.session.completed');await applyCheckout(session,'evt_unified','checkout.session.completed');
  await flushFormalEmails(transport,r.id);r=await application(r.id,true);
  await staffAction(r.id,{action:'status',status:'processing',message:'',version:r.version},'staff');
  const reportId=randomUUID();r=await application(r.id,true);
  await sql()`insert into aet_preview_shared.aet_documents(id,application_id,storage_location,storage_file_id,storage_rev,original_filename,access_scope,upload_context) values(${reportId},${r.id},'AET_App',${'id:report_'+r.id},'1','synthetic-report.pdf','staff_only',${sql().json({input_version:r.input_version})})`;
  expect((await application(r.id,false)).files.some(f=>f.id===reportId)).toBe(false);
  await staffAction(r.id,{action:'release',fileId:reportId,version:r.version},'staff');
  await flushFormalEmails(transport,r.id);await flushFormalEmails(transport,r.id);
  expect(transport).toHaveBeenCalledTimes(4);
  expect((await application(r.id,false)).released_file_id).toBe(reportId);
  r=await application(r.id,true);await staffAction(r.id,{action:'status',status:'reviewing',message:'',version:r.version},'staff');
  expect((await application(r.id,false)).released_file_id).toBeNull();
 });
});
