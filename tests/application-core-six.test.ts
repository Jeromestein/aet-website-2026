import { POST as lookupStatus } from '../app/api/customer-status/route';
import { initialDraft } from '../lib/application/model';
import { preEvaluationInput } from '../lib/application/preevaluation';
import { simplifyPreevaluationSix } from '../scripts/database/simplify-preeval-six';
import { sixTableMode } from '../lib/application-core/convergence-mode';
import { simplifyPreevaluationEight } from '../scripts/database/simplify-preeval-eight';
import { simplifyPreevaluationNine } from '../scripts/database/simplify-preeval-nine';
import { activateSixTableRehearsal } from '../lib/application-core/convergence-mode';
import { compactNotificationRows } from '../lib/application-core/compact-notifications';
import { afterAll,beforeAll,beforeEach,describe,expect,it,vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash,randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { PDFDocument } from 'pdf-lib';
import Stripe from 'stripe';
import { NextRequest } from 'next/server';
import { POST as postRoute,GET as getRoute } from '../app/api/pre-evaluation/[...path]/route';
import { POST as lookupRoute } from '../app/api/pre-evaluation/lookup/route';
import { AIError } from '../lib/preeval/ai-contract';
import { activateConvergenceRehearsal,convergedTableName } from '../lib/application-core/convergence-mode';
import { makeLink,limit } from '../lib/preeval/auth';
const m=vi.hoisted(()=>({sql:undefined as ReturnType<typeof postgres>|undefined,
  cookie:'',list:vi.fn(),start:vi.fn(),append:vi.fn(),finish:vi.fn(),upload:vi.fn(),metadata:vi.fn(),download:vi.fn(),create:vi.fn(),retrieve:vi.fn(),expire:vi.fn(),intent:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('../lib/preeval/db',()=>({db:()=>m.sql!,table:(name:string)=>m.sql!(convergedTableName(m.sql!,name)||name),
  audit:async(id:string,actor:string,action:string)=>{if(sixTableMode(m.sql!))return;await m.sql!`insert into aet.aet_audit(application_id,actor,action) values (${id},${actor},${action})`;}}));
vi.mock('../lib/preeval/config',()=>({configuration:()=>({origin:'http://localhost:3022',recipient:'synthetic@example.invalid',cloudPreview:true}),
  required:(key:string)=>key==='STRIPE_TEST_SECRET_KEY'?'sk_test_synthetic':key==='STRIPE_TEST_WEBHOOK_SECRET'?'whsec_local_convergence_test':'synthetic@example.invalid',requireExternalServices:()=>{}}));
vi.mock('next/headers',()=>({cookies:async()=>({get:()=>m.cookie?{value:m.cookie}:undefined})}));
vi.mock('next/server',async(importOriginal)=>({...await importOriginal<typeof import('next/server')>(),after:()=>{}}));
vi.mock('../lib/staff/session',()=>({staffSession:async()=>null,requireStaffApplication:vi.fn()}));
vi.mock('stripe',async(importOriginal)=>{
 const actual=await importOriginal<typeof import('stripe')>();
 return {default:class extends actual.default {
  constructor(...args:ConstructorParameters<typeof actual.default>){super(...args);this.paymentIntents.retrieve=m.intent;
    this.checkout.sessions.retrieve=m.retrieve;this.checkout.sessions.create=m.create;this.checkout.sessions.list=m.list;this.checkout.sessions.expire=m.expire;}
 }};
});
vi.mock('../lib/dropbox/server',()=>({requireEnabled:()=>{},clientForOffice:async()=>({filesUpload:m.upload,filesGetMetadata:m.metadata,filesDownload:m.download,filesUploadSessionStart:m.start,filesUploadSessionAppendV2:m.append,filesUploadSessionFinish:m.finish}),
  seal:(account:string,_purpose:string,data:unknown,expires:number)=>JSON.stringify({account,data,expires}),
  unseal:(value:string)=>JSON.parse(value),
  dropboxHash:(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex')}));
import { activateCoreRehearsal,coreRuntimeEnabled,updateCoreEducation,coreAdminApplications } from '../lib/application-core/runtime';
import { createCoreShadowReader } from '../lib/application-core/reader';
import { downloadCoreFile,coreUploadPath } from '../lib/application-core/documents';
import { uploadDocument } from '../lib/preeval/uploads';
import { submit,addFile,application,staffAction } from '../lib/preeval/service';
import { completeUploads,startDocumentUpload,finishDocumentUpload } from '../lib/preeval/ai-jobs';
import { unfinishedUploads,abandonUpload } from '../lib/preeval/upload-recovery';
import { processAI } from '../lib/preeval/ai';
import { checkout,applyCheckout,handleStripeEvent } from '../lib/preeval/payments';
import { flushEmails,applicationEmail } from '../lib/preeval/email';
import { workspaceSnapshot } from '../lib/crm/workspace-server';
import { rehearsePreevaluation } from '../scripts/database/preeval-backfill';
import { TOTAL_CENTS } from '../lib/preeval/domain';
const pgBin=process.env.APPLICATION_CORE_TEST_PG_BIN;
const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const input=()=>({requestId:randomUUID(),locale:'zh',email:'synthetic@example.invalid',firstName:'Core',middleName:'',lastName:'Applicant',country:'US',
  schoolName:'Core University',countryOfStudy:'US',degreeObtained:'Bachelor of Science',startDate:'2018-09',endDate:'2022-06',terms:true,uploadsPending:true});
const result={result:'Synthetic equivalency',reasoning:'Synthetic assessment only.'};
const generated={analysis:{...result,basis:'documents' as const,facts:{institution:null,country:null,qualification:null,start:null,completion:null},issues:[],evidence:[]},
  pageMap:[],model:'synthetic-model',responseId:'synthetic-response',usage:{input_tokens:1,output_tokens:1,total_tokens:2}};

describe.skipIf(!pgBin)('six-table pre-evaluation after physical retirement (owned PostgreSQL)',()=>{
  let directory:string,started=false,pdf:Buffer;
  const objects=new Map<string,{metadata:any;bytes:Buffer}>();
  const sql=()=>m.sql!;
  const analyze=vi.fn().mockResolvedValue(generated);
  const ai=(id:string,publish?:()=>Promise<void>)=>processAI(id,{analyze,configured:()=>({model:'synthetic-model',apiKey:'unused'}),...(publish?{publish}:{})});
  const file=(name='degree.pdf')=>new File([new Uint8Array(pdf)],name,{type:'application/pdf'});
  const service=async(id:string)=>(await sql()`select * from aet.aet_service_detail where application_id=${id}`)[0];
  const session=(id:string)=>({id:`cs_${id}`,livemode:false,mode:'payment',client_reference_id:id,metadata:{pilot:'aet-2026-local',applicationId:id},
    currency:'usd',amount_total:TOTAL_CENTS,payment_status:'paid',status:'complete',payment_intent:`pi_${id}`} as unknown as Stripe.Checkout.Session);
  function charge(id:string,refunded=0,amount=TOTAL_CENTS){
    const c={id:`ch_${id}`,livemode:false,currency:'usd',amount,amount_refunded:refunded,payment_intent:`pi_${id}`};
    m.intent.mockResolvedValue({id:`pi_${id}`,livemode:false,status:'succeeded',currency:'usd',amount,latest_charge:c});return c;
  }
  async function paid(id:string){await checkout(id);charge(id);await applyCheckout(session(id),`evt_${id}`,'checkout.session.completed');}
  // Rehearse already-settled orders created before the assessment-first rule.
  async function previouslyPaid(id:string) {
    await sql()`insert into aet.aet_payments(application_id,amount_cents,payment_status,provider,provider_account,provider_mode,source,paid_at)
      values (${id},${TOTAL_CENTS},'paid','stripe','acct_synthetic','test','pre-evaluation',now())`;
  }
  async function uploaded(){const original=input();const {app}=await submit(original);await addFile(app.id,file(),'customer');await completeUploads(app.id);return app;}
  beforeAll(async()=>{
    vi.stubEnv('APP_ENV','local');vi.stubEnv('APP_ORIGIN','http://localhost:3022');
    vi.stubEnv('VERCEL','');vi.stubEnv('VERCEL_ENV','');vi.stubEnv('APPLICATIONS_ENABLED','true');
    directory=mkdtempSync(join(tmpdir(),'aet-six-'));
    execFileSync(join(pgBin!,'initdb'),['-D',join(directory,'data'),'-U','core_rehearsal','-A','trust','--locale=C','--encoding=UTF8'],{timeout:30000,stdio:'pipe'});
    execFileSync(join(pgBin!,'pg_ctl'),['-D',join(directory,'data'),'-l',join(directory,'pg.log'),'-o',`-F -k ${directory} -h '' -p 55449`,'-w','start'],{timeout:30000,stdio:'pipe'});started=true;
    const options={host:directory,port:55449,username:'core_rehearsal',onnotice:()=>{},connection:{statement_timeout:5000}};
    const admin=postgres({...options,database:'postgres',max:1});
    try {await expect(activateCoreRehearsal(admin,'acct_synthetic')).rejects.toThrow('disposable');await expect(activateConvergenceRehearsal(admin,'acct_synthetic')).rejects.toThrow('disposable');await admin.unsafe('create database aet_core_rehearsal');}finally{await admin.end();}
    m.sql=postgres({...options,database:'aet_core_rehearsal',max:5});
    await sql().unsafe('create role anon; create role authenticated;');
    for(const name of ['20261002000100_pre_evaluation.sql','20261002000200_formal_evaluation.sql','20261002000300_evaluation_workflow.sql',
      '20261020165103_email_delivery_records.sql','20261020173355_formal_email_delivery_records.sql','20261020230256_application_document_locations.sql',
      '20261020232924_preeval_gpt_analysis.sql'])await sql().unsafe(read(`supabase/migrations/${name}`));
    await sql().unsafe(read('scripts/legacy/schema-fixture.sql'));await sql().unsafe(read('scripts/legacy/workflow-bridge.sql'));
    await sql().unsafe(read('supabase/migrations/20261106220126_shared_application_core.sql'));
    expect(coreRuntimeEnabled()).toBe(false);
    const retirement=read('scripts/database/converge-preeval-rehearsal.sql');
    // Reject populated data before any DDL; only an empty synthetic source is in scope.
    await sql()`insert into preeval.rate_limits(key,count,expires_at) values ('guard',1,now())`;
    await expect(sql().begin(async tx=>{await tx.unsafe(retirement);})).rejects.toThrow('Populated cohort');
    await sql()`delete from preeval.rate_limits where key='guard'`;
    await sql().begin(async tx=>{await tx.unsafe(retirement);});
    await simplifyPreevaluationNine(sql());await simplifyPreevaluationEight(sql());await simplifyPreevaluationSix(sql());await activateSixTableRehearsal(sql(),'acct_synthetic');expect(coreRuntimeEnabled()).toBe(true);
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('External network forbidden')));
    vi.stubEnv('PREEVAL_EMAIL_ENABLED','true');vi.spyOn(console,'error').mockImplementation(()=>{});
    const doc=await PDFDocument.create();doc.addPage();pdf=Buffer.from(await doc.save());
  },60000);
  afterAll(async()=>{
    vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();await m.sql?.end({timeout:1});
    if(started)execFileSync(join(pgBin!,'pg_ctl'),['-D',join(directory,'data'),'-m','immediate','-w','stop'],{timeout:10000,stdio:'pipe'});
    if(directory)rmSync(directory,{recursive:true,force:true});
  });
  beforeEach(()=>{
    analyze.mockReset().mockResolvedValue(generated);m.cookie='';m.expire.mockReset();
    m.upload.mockReset().mockImplementation(async({path,contents}:{path:string;contents:Buffer})=>{
      const id=`id:${randomUUID()}`;const metadata={'.tag':'file',id,rev:'rev1',name:path.split('/').pop(),path_display:path,size:contents.length,
        content_hash:createHash('sha256').update(contents).digest('hex')};objects.set(id,{metadata,bytes:contents});return{result:metadata};
    });
    m.metadata.mockReset().mockImplementation(async({path}:{path:string})=>{const object=objects.get(path);if(!object)throw new Error('File missing');return{result:object.metadata};});
    m.download.mockReset().mockImplementation(async({path}:{path:string})=>{
      const object=objects.get(path)||[...objects.values()].find(o=>`rev:${o.metadata.rev}`===path);if(!object)throw new Error('File missing');
      return{result:{...object.metadata,fileBinary:object.bytes}};
    });
    m.create.mockReset().mockImplementation(async({client_reference_id:id}:{client_reference_id:string})=>({id:`cs_${id}`,livemode:false,metadata:{applicationId:id,pilot:'aet-2026-local'},amount_total:TOTAL_CENTS,status:'open',url:'https://checkout.example.invalid/test'}));
    m.retrieve.mockReset().mockImplementation(async(sessionId:string)=>({id:sessionId,livemode:false,metadata:{applicationId:sessionId.slice(3),pilot:'aet-2026-local'},amount_total:TOTAL_CENTS,status:'open',url:'https://checkout.example.invalid/test'}));
  });
  it.each([[1800,85,1885],[1900,88,1988]])('charges the saved pre-evaluation price of %i cents', async (base,fee,total)=>{
    const app=await uploaded();await ai(app.id);
    if(base===1900)await sql()`update aet.aet_service_detail set amount_cents=1900 where application_id=${app.id}`;
    expect(await application(app.id)).toMatchObject({base_cents:base,checkout_cents:total});
    await checkout(app.id);
    expect(m.create.mock.lastCall?.[0].line_items.map((item:{price_data:{unit_amount:number}})=>item.price_data.unit_amount)).toEqual([base,fee]);
    expect((await sql()`select amount_cents from aet.aet_payments where application_id=${app.id}`)[0].amount_cents).toBe(total);
    charge(app.id,0,total);
    await applyCheckout({...session(app.id),amount_total:total},'evt_price_'+app.id,'checkout.session.completed');
    expect(await application(app.id)).toMatchObject({payment_status:'paid',checkout_cents:total});
  });
  it('has 6 canonical/runtime tables and no retired tables or replacement views',async()=>{
    const tables=await sql()`select tablename from pg_tables where schemaname='aet'`;
    expect(tables.map(t=>t.tablename).sort()).toEqual(['aet_core_applications','aet_education','aet_service_detail','aet_documents','aet_payments',
      'aet_ai_runs'].sort());
    expect(await sql()`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where (n.nspname='preeval' and c.relkind in ('r','v','m','p')) or
      (n.nspname='public' and c.relname in ('aet_core_applications','aet_core_educations','aet_core_payments'))`).toHaveLength(0);
    expect(await sql()`select conname from pg_constraint where contype='f' and not convalidated`).toHaveLength(0);
    for(const role of ['anon','authenticated'])expect((await sql()`select has_schema_privilege(${role},'aet','usage') allowed`)[0].allowed).toBe(false);
  });
  it('uses non-expiring application URLs without cookies or customer session records',async()=>{
    const {app}=await submit(input());
    const link=await makeLink(app.id,'customer',app.email,'zh');expect(link).toContain(app.id);expect(link).not.toContain('#token');

    await sql()`update aet.aet_core_applications set created_at=now()-interval '10 years' where id=${app.id}`;
    const response=await getRoute(new Request('http://localhost:3022/api/pre-evaluation/applications/'+app.id),{params:Promise.resolve({path:['applications',app.id]})});
    expect(response.status).toBe(200);expect(response.headers.get('set-cookie')).toBeNull();
    const reader=await createCoreShadowReader(sql());
    await expect(reader.status(app.id,{role:'customer',applicationId:randomUUID()})).rejects.toMatchObject({code:'access_denied'});
  });
  it('indexes customer chunk uploads by File ID atomically and accepts an idempotent finish',async()=>{
    const {app}=await submit(input());
    const hash=createHash('sha256').update(pdf).digest('hex');
    m.start.mockResolvedValue({result:{session_id:'synthetic-session'}});
    m.append.mockResolvedValue({});
    m.finish.mockImplementation(async({commit}:{commit:{path:string}})=>m.upload({path:commit.path,contents:pdf}));
    const start=await uploadDocument(app.id,{action:'start',fileName:'chunked.pdf',fileSize:pdf.length,mime:'application/pdf',contentHash:hash},'customer');
    const append=await uploadDocument(app.id,{action:'append',uploadKey:start.uploadKey,chunkIndex:0,chunkData:pdf.toString('base64')},'customer');
    expect(await uploadDocument(app.id,{action:'finish',uploadKey:append.uploadKey},'customer')).toEqual({complete:true});
    expect(await uploadDocument(app.id,{action:'finish',uploadKey:append.uploadKey},'customer')).toEqual({complete:true});
    expect(m.finish).toHaveBeenCalledTimes(1);
    const docs=await sql()`select * from aet.aet_documents where application_id=${app.id}`;
    expect(docs).toHaveLength(1);expect(docs[0].storage_file_id).toMatch(/^id:/);
    expect(await downloadCoreFile(app.id,docs[0].id)).toEqual(pdf);
    await completeUploads(app.id);await ai(app.id);await paid(app.id);
    expect((await application(app.id)).result).toEqual(result);
  });
  it('writes new applications directly to core, rejects conflicting replays and reads core for AI, Status, CRM and English mail',async()=>{
    const original=input();const submissions=await Promise.all([submit(original),submit(original)]);const id=submissions[0].app.id;
    expect(submissions[1].app.id).toBe(id);expect((await submit({...original,locale:'en'})).app.id).toBe(id);
    await expect(submit({...original,firstName:'Changed'})).rejects.toMatchObject({code:'duplicate_conflict'});
    const [core]=await sql()`select * from aet.aet_core_applications where id=${id}`;
    expect(core.submitted_snapshot).not.toHaveProperty('locale');
    await addFile(id,file(),'customer');await completeUploads(id);await ai(id);
    expect(analyze.mock.calls[0][0]).toMatchObject({school:'Core University',start:'2018-09'});
    expect((await application(id)).result).toBeNull();expect((await service(id)).result.status).toBe('draft');
    await Promise.all([checkout(id,'zh'),checkout(id,'zh')]);expect(m.create).toHaveBeenCalledTimes(1);
    expect(m.create.mock.calls[0][0]).toMatchObject({
      success_url:`http://localhost:3022/zh/status?applicationId=${id}&checkout=success`,
      cancel_url:`http://localhost:3022/zh/status?applicationId=${id}&checkout=cancelled`,
    });charge(id);
    await applyCheckout(session(id),`evt_${id}`,'checkout.session.completed');await applyCheckout(session(id),`evt_${id}`,'checkout.session.completed');
    const status=await application(id);expect(status).toMatchObject({locale:'en',first_name:'Core',email:original.email,status:'completed',payment_status:'paid',result});
    const workspace=await workspaceSnapshot({q:id},{email:'staff@example.invalid',offices:[],include_unassigned:true});
    expect(workspace.rows).toHaveLength(1);expect(workspace.rows[0]).toMatchObject({name:'Core Applicant',payment_status:'paid'});
    expect(workspace.rows[0].educations[0]).toMatchObject({school:'Core University',start:'2018-09'});
    expect((await coreAdminApplications(id,'all',1,{offices:[],include_unassigned:true}))[0]).toMatchObject({first_name:'Core',school_name:'Core University'});
    const [payment]=await sql()`select * from aet.aet_payments where application_id=${id}`;
    expect(payment).toMatchObject({amount_cents:TOTAL_CENTS,payment_status:'paid',provider_account:'acct_synthetic'});expect(payment.paid_at).not.toBeNull();
    const deliver=vi.fn().mockResolvedValue('email_synthetic');await flushEmails(deliver,id);await flushEmails(deliver,id);
    expect(deliver).toHaveBeenCalledTimes(2);expect(deliver.mock.calls.map(c=>c[0].html).join(' ')).toContain('Core University');
    expect(deliver.mock.calls.map(c=>c[0].html).join(' ')).not.toContain('STALE');
    expect(await sql()`select id from aet.aet_ai_runs where application_id=${id} and state='completed'`).toHaveLength(1);
    expect((await application(id,true)).audit).toEqual([]);
    expect((await service(id)).result).toMatchObject({status:'released',content:result});
    const released=(await service(id)).result.released_at;await application(id);expect((await service(id)).result.released_at).toBe(released);
  });
  it('runs unified intake through deferred upload, payment and result with office-scoped CRM',async()=>{
    const data={...initialDraft('pre-evaluation'),contactName:'Synthetic Organization',email:'synthetic@example.invalid',phone:'+1 202 555 0148',office:'la',
      pronouns:'ms',firstName:'Unified',middleName:'',lastName:'Applicant',dateOfBirth:'1990-01-10',residenceCountry:'US',preevaluationTerms:true,notes:'Customer note',
      educations:[{school:'Unified University',country:'CN',degree:'Bachelor',start:'2018-09',end:'2022-06'}]};
    const payload={requestId:randomUUID(),locale:'zh' as const,data};
    const post=(body:unknown)=>postRoute(new Request('http://localhost:3022/api/pre-evaluation/applications',{
      method:'POST',headers:{origin:'http://localhost:3022','content-type':'application/json'},body:JSON.stringify(body)}),{params:Promise.resolve({path:['applications']})});
    const response=await post(payload);expect(response.status).toBe(201);
    const saved=await response.json();expect(saved.url).toBe('/zh/status?applicationId='+saved.id);
    const lookup=await lookupStatus(new Request('http://localhost:3022/api/customer-status',{method:'POST',
      headers:{origin:'http://localhost:3022','content-type':'application/json'},body:JSON.stringify({applicationId:saved.id})}));
    expect(lookup.status).toBe(200);
    expect(await lookup.json()).toEqual({kind:'pre-evaluation',id:saved.id});
    expect((await (await post(payload)).json()).id).toBe(saved.id);
    expect((await post({...payload,data:{...data,office:'miami'}})).status).toBe(409);
    const [core]=await sql()`select * from aet.aet_core_applications where id=${saved.id}`;
    expect(core).toMatchObject({contact_name:'Synthetic Organization',phone:data.phone,office:'Los Angeles',pronouns:'ms',residence_country:'US',source:'unified-application'});
    expect((await service(saved.id)).details.customer_notes).toBe('Customer note');
    expect(await application(saved.id)).toMatchObject({ai_status:'idle',uploads_pending:true,can_skip_documents:true,phone:data.phone,customer_notes:'Customer note'});
    await ai(saved.id);expect(analyze).not.toHaveBeenCalled();
    const visible=await workspaceSnapshot({q:saved.id},{email:'staff@example.invalid',offices:['Los Angeles'],include_unassigned:false});
    expect(visible.rows).toHaveLength(1);expect(visible.rows[0].name).toBe('Ms. Unified Applicant');
    expect((await workspaceSnapshot({q:saved.id},{email:'staff@example.invalid',offices:['Miami'],include_unassigned:false})).rows).toHaveLength(0);
    await addFile(saved.id,file(),'customer');await completeUploads(saved.id);await ai(saved.id);await paid(saved.id);
    expect((await application(saved.id)).result).toEqual(result);
    const deliver=vi.fn().mockResolvedValue('mail_unified');await flushEmails(deliver,saved.id);await flushEmails(deliver,saved.id);
    expect(deliver).toHaveBeenCalledTimes(2);
    expect(await sql()`select id from aet.aet_core_applications where request_id=${payload.requestId}`).toHaveLength(1);
  });
  function unifiedApplication() {
    const data={...initialDraft('pre-evaluation'),contactName:'Synthetic Organization',email:'synthetic@example.invalid',phone:'+1 202 555 0148',office:'miami',
      pronouns:'mx',firstName:'Optional',lastName:'Documents',residenceCountry:'US',preevaluationTerms:true,
      educations:[{school:'University',country:'CN',degree:'Bachelor',start:'2018-09',end:'2022-06'}]};
    return submit(preEvaluationInput({requestId:randomUUID(),locale:'en',data})).then(value=>value.app);
  }
  it('blocks new and reused Checkout sessions until a current assessment is ready',async()=>{
    const {id}=await unifiedApplication();
    const blocked=async()=>{
      expect(await application(id)).toMatchObject({can_checkout:false,result:null});
      await expect(checkout(id)).rejects.toMatchObject({code:'assessment_not_ready'});
    };
    await blocked();
    await completeUploads(id,true);
    await blocked();
    analyze.mockRejectedValueOnce(new AIError('unreadable_document'));
    await ai(id);await blocked();
    expect(m.create).not.toHaveBeenCalled();
    await staffAction(id,{action:'retry_ai'},'staff');await ai(id);
    expect(await application(id)).toMatchObject({can_checkout:true,result:null});
    await checkout(id);
    await staffAction(id,{action:'information',message:'Upload the last page.'},'staff');
    expect(m.expire).toHaveBeenCalledWith('cs_'+id);
    await blocked();
    expect(m.create).toHaveBeenCalledOnce();
  });
  it('preserves the assessed input when payment settles just before a supplemental upload',async()=>{
    const {id}=await uploaded();await ai(id);await checkout(id);
    const before=await service(id);
    m.retrieve.mockResolvedValueOnce(session(id));
    await expect(startDocumentUpload(id,'late.pdf')).rejects.toThrow('payment_reconciliation_required');
    expect(m.expire).not.toHaveBeenCalled();
    expect(await service(id)).toMatchObject({input_version:before.input_version,result:before.result});
    charge(id);
    await applyCheckout(session(id),'evt_race_'+id,'checkout.session.completed');
    await startDocumentUpload(id,'late.pdf');
    expect(await application(id)).toMatchObject({payment_status:'paid',previous_result:result,result:null,can_checkout:false});
    expect(m.create).toHaveBeenCalledOnce();
  });
  it('keeps a paid copy through a failed analysis and replaces it only on successful publication',async()=>{
    const {id}=await unifiedApplication();
    await completeUploads(id,true);await ai(id);await paid(id);
    await addFile(id,file(),'customer');await completeUploads(id);
    analyze.mockRejectedValueOnce(new AIError('unreadable_document'));
    await ai(id);
    expect(await application(id)).toMatchObject({ai_status:'failed',previous_result:result,result:null,can_checkout:false});
    await staffAction(id,{action:'retry_ai'},'staff');
    const next={...result,result:'Updated equivalency'};
    analyze.mockResolvedValueOnce({...generated,analysis:{...generated.analysis,...next}});
    await ai(id,async()=>{});
    const draft=await service(id);
    expect(draft.result.status).toBe('draft');
    expect(draft.details.previous_release.content).toEqual(result);
    expect(await application(id)).toMatchObject({previous_result:null,result:next,can_checkout:false});
    expect(m.create).toHaveBeenCalledOnce();
  });
  it.each(['insufficient','undetermined','title'])('sends %s output to staff and withholds checkout until corrected',async reason=>{
    const {id}=await uploaded();
    analyze.mockResolvedValueOnce({...generated,analysis:{...generated.analysis,
      ...(reason==='insufficient'?{basis:'insufficient'}:reason==='undetermined'?{usEquivalency:{level:'undetermined'}}:{result:' Unable to determine. '})}});
    await ai(id);
    expect(await application(id)).toMatchObject({status:'needs_information',requires_review:true,result:null,can_checkout:false,customer_message:null});
    expect(await application(id,true)).toMatchObject({requires_review:true,ai_error:'assessment_review'});
    expect((await service(id)).result).toBeNull();
    await expect(checkout(id)).rejects.toThrow('assessment_not_ready');
    await expect(staffAction(id,{action:'result',result:{...result,result:'Unable to determine'}},'staff')).rejects.toThrow('invalid_result');
    await staffAction(id,{action:'result',result},'staff');
    expect(await application(id)).toMatchObject({requires_review:false,can_checkout:true,result:null});
    await paid(id);
    expect(await application(id)).toMatchObject({payment_status:'paid',result,can_checkout:false});
  });
  it('keeps the last paid release across an abandoned upload and inconclusive retry until a correction is published',async()=>{
    const {id}=await unifiedApplication();
    await completeUploads(id,true);await ai(id);await paid(id);
    const before=await application(id);
    expect(before.result).toEqual(result);
    const previous=async()=>expect(await application(id)).toMatchObject({
      payment_status:'paid',previous_result:result,result:null,can_checkout:false,
    });
    m.start.mockResolvedValue({result:{session_id:'synthetic'}});
    const start=await uploadDocument(id,{action:'start',fileName:'supplement.pdf',fileSize:pdf.length,
      mime:'application/pdf',contentHash:createHash('sha256').update(pdf).digest('hex')},'customer');
    await previous();
    await uploadDocument(id,{action:'cancel',uploadKey:start.uploadKey},'customer');
    await abandonUpload(id,(await unfinishedUploads(id)).uploads[0],'customer');
    await previous();
    await addFile(id,file(),'customer');await completeUploads(id);
    await previous();
    analyze.mockResolvedValueOnce({...generated,analysis:{...generated.analysis,basis:'insufficient',result:'Unable to determine'}});
    await ai(id);await previous();
    expect((await compactNotificationRows(id)).filter(n=>n.kind==='result')).toHaveLength(1);
    const correction={...result,result:'Reviewed degree'};
    await staffAction(id,{action:'result',result:correction},'staff');
    expect(await application(id)).toMatchObject({previous_result:null,result:correction,result_version:before.result_version+1});
    expect((await service(id)).details).not.toHaveProperty('previous_release');
    expect(m.create).toHaveBeenCalledOnce();
  });
  it.each([500,TOTAL_CENTS])('never shows the prior assessment after a refund of %i cents',async amount=>{
    const {id}=await uploaded();await ai(id);await paid(id);
    await startDocumentUpload(id,'new.pdf');
    expect((await application(id)).previous_result).toEqual(result);
    await handleStripeEvent({id:'evt_refund_'+id,livemode:false,type:'charge.refunded',data:{object:charge(id,amount)}} as Stripe.Event);
    expect(await application(id)).toMatchObject({result:null,previous_result:null,can_checkout:false});
  });
  it('shows only the active customer request during resubmission and clears it on completion',async()=>{
    const {id}=await unifiedApplication();
    await completeUploads(id,true);await ai(id);
    await staffAction(id,{action:'notes',notes:'Private note'},'staff');
    await staffAction(id,{action:'information',message:'Old message'},'staff');
    const message='Please upload page two.\nInclude the seal.';
    await staffAction(id,{action:'information',message},'staff');
    const view=await application(id);
    expect(view).toMatchObject({customer_message:message,can_checkout:false,requires_review:false});
    expect(JSON.stringify(view)).not.toMatch(/Old message|Private note/);
    await addFile(id,file(),'customer');
    expect((await application(id)).customer_message).toBe(message);
    await completeUploads(id);
    expect(await application(id)).toMatchObject({customer_message:null,can_checkout:false});
    await ai(id);expect((await application(id)).can_checkout).toBe(true);
  });
  it('permits explicit no-document continuation only for a pristine unified application',async()=>{
    const make=unifiedApplication;
    const app=await make();await expect(completeUploads(app.id)).rejects.toMatchObject({code:'uploads_incomplete'});
    await completeUploads(app.id,true);expect(await application(app.id)).toMatchObject({uploads_pending:false,ai_status:'queued',can_skip_documents:false});
    await ai(app.id);expect(analyze).toHaveBeenCalledTimes(1);
    const pending=await make();await startDocumentUpload(pending.id,'unfinished');
    await expect(completeUploads(pending.id,true)).rejects.toMatchObject({code:'uploads_incomplete'});
    const legacy=await submit({...input(),uploadsPending:true});
    await expect(completeUploads(legacy.app.id,true)).rejects.toMatchObject({code:'uploads_incomplete'});
    const requested=await make();await staffAction(requested.id,{action:'information',message:'Please upload your diploma'},'staff');
    await expect(completeUploads(requested.id,true)).rejects.toMatchObject({code:'uploads_incomplete'});
  });
  it('resolves renamed/moved files by File ID and never stores a folder row',async()=>{
    const app=await uploaded();const [d]=await sql()`select * from aet.aet_documents where application_id=${app.id}`;
    objects.get(d.storage_file_id)!.metadata.path_display='/staff-moved/renamed.pdf';objects.get(d.storage_file_id)!.metadata.name='renamed.pdf';
    expect(await downloadCoreFile(app.id,d.id)).toEqual(pdf);await ai(app.id);expect(analyze).toHaveBeenCalledTimes(1);
    expect(m.metadata.mock.calls.every(([arg])=>arg.path.startsWith('id:'))).toBe(true);
    await expect(coreUploadPath(app.id,randomUUID(),'next.pdf')).rejects.toMatchObject({code:'directory_confirmation_required'});
    await expect(downloadCoreFile(randomUUID(),d.id)).rejects.toMatchObject({code:'not_found'});
    expect(await sql()`select application_id from evaluation.document_locations where application_id=${app.id}`).toHaveLength(0);
  });
  it('recovers failed upload replacement and fences stale shared completion',async()=>{
    const {app}=await submit(input());m.upload.mockRejectedValueOnce(new Error('Storage offline'));
    await expect(addFile(app.id,file('failed.pdf'),'customer')).rejects.toMatchObject({code:'upload_failed'});
    expect(await sql()`select id from aet.aet_documents where application_id=${app.id} and storage_file_id is not null`).toHaveLength(0);
    const abandoned=(await unfinishedUploads(app.id)).uploads[0];await abandonUpload(app.id,abandoned,'customer');
    await addFile(app.id,file('replacement.pdf'),'customer');await completeUploads(app.id);await ai(app.id);expect(analyze).toHaveBeenCalledTimes(1);
    const first=await startDocumentUpload(app.id,'shared.pdf');await sql()`update aet.aet_documents set upload_context=jsonb_set(upload_context,'{started_at}',to_jsonb((now()-interval '20 minutes')::text)) where application_id=${app.id} and upload_state='uploading'`;
    const second=await startDocumentUpload(app.id,'shared.pdf');const store=vi.fn();
    expect(await finishDocumentUpload(app.id,first,true,store)).toBe(false);expect(store).not.toHaveBeenCalled();
    expect(await finishDocumentUpload(app.id,second,false)).toBe(true);expect((await service(app.id)).result).toBeNull();
  });
  it('keeps saved paid analysis when publication fails and recovers without another AI run',async()=>{
    const app=await uploaded();await previouslyPaid(app.id);await ai(app.id,async()=>{throw new Error('Publication interrupted');});
    expect((await service(app.id)).result).toMatchObject({status:'draft',content:result});
    expect((await application(app.id)).result).toEqual(result);expect(analyze).toHaveBeenCalledTimes(1);
    expect((await compactNotificationRows(app.id)).filter(n=>n.kind==='result')).toHaveLength(1);
    await application(app.id);expect((await compactNotificationRows(app.id)).filter(n=>n.kind==='result')).toHaveLength(1);
  });
  it('withholds released output after a refund and ignores stale payment callbacks',async()=>{
    const app=await uploaded();await ai(app.id);await paid(app.id);
    const c=charge(app.id,500);await handleStripeEvent({id:`refund_${app.id}`,livemode:false,type:'charge.refunded',data:{object:c}} as Stripe.Event);
    await applyCheckout(session(app.id),`late_${app.id}`,'checkout.session.completed');
    expect(await application(app.id)).toMatchObject({payment_status:'partially_refunded',result:null});
    expect((await service(app.id)).result.status).toBe('draft');
    expect((await sql()`select refunded_cents,payment_status from aet.aet_payments where application_id=${app.id}`)[0]).toEqual({refunded_cents:500,payment_status:'partially_refunded'});
  });
  it('preserves private notes, invalidates output on requests and enforces office/customer scope',async()=>{
    const app=await uploaded();await ai(app.id);await paid(app.id);await staffAction(app.id,{action:'notes',notes:'PRIVATE'},'staff');
    expect((await service(app.id)).staff_notes).toBe('PRIVATE');expect(JSON.stringify(await application(app.id))).not.toContain('PRIVATE');
    await staffAction(app.id,{action:'information',message:'Please replace the transcript'},'staff');
    expect((await service(app.id)).result).toBeNull();expect((await application(app.id)).status).toBe('needs_information');
    const reader=await createCoreShadowReader(sql());
    await expect(reader.status(app.id,{role:'customer',applicationId:randomUUID()})).rejects.toMatchObject({code:'access_denied'});
    expect((await workspaceSnapshot({q:app.id},{email:'staff',offices:['Boston'],include_unassigned:false})).rows).toHaveLength(0);
  });
  it('records shared upload File IDs and handles refund-before-completion without restoring access',async()=>{
    const {app}=await submit(input());const attempt=await startDocumentUpload(app.id,'shared.pdf');
    const uploaded=(await m.upload({path:`/synthetic/${app.id}/shared.pdf`,contents:pdf})).result;
    expect(await finishDocumentUpload(app.id,attempt,true,{id:uploaded.id,rev:uploaded.rev,storageLocation:'AET_App',
      name:'shared.pdf',path:uploaded.path_display,size:pdf.length,contentHash:uploaded.content_hash})).toBe(true);
    const [doc]=await sql()`select * from aet.aet_documents where application_id=${app.id}`;
    expect(doc).toMatchObject({storage_file_id:uploaded.id,storage_content_hash:uploaded.content_hash});
    await completeUploads(app.id);await ai(app.id);await checkout(app.id);charge(app.id,TOTAL_CENTS);
    await applyCheckout(session(app.id),`early_refund_${app.id}`,'checkout.session.completed');
    expect(await application(app.id)).toMatchObject({payment_status:'refunded',result:null});
    expect((await sql()`select payment_status,paid_at from aet.aet_payments where application_id=${app.id}`)[0]).toEqual({payment_status:'refunded',paid_at:null});
  });
  it('writes education edits to core with stale-write protection and invalidates an earlier release',async()=>{
    const app=await uploaded();await ai(app.id);await paid(app.id);
    const [core]=await sql()`select * from aet.aet_core_applications where id=${app.id}`;
    const [education]=await sql()`select * from aet.aet_education where application_id=${app.id}`;
    const patch={schoolName:'Updated University',countryOfStudy:'CA',degreeObtained:'Master of Science',startDate:'2020-01',endDate:'2022-12'};
    const staff={email:'staff@example.invalid',offices:[],includeUnassigned:true};
    await expect(updateCoreEducation(app.id,education.id,patch,core.version,{...staff,includeUnassigned:false})).rejects.toMatchObject({code:'access_denied'});
    await updateCoreEducation(app.id,education.id,patch,core.version,staff);
    await expect(updateCoreEducation(app.id,education.id,patch,core.version,staff)).rejects.toMatchObject({code:'stale_application'});
    expect((await application(app.id)).result).toBeNull();
    expect((await application(app.id)).education.school_name).toBe('Updated University');
    await ai(app.id);expect(analyze.mock.calls.at(-1)![0]).toMatchObject({school:'Updated University',start:'2020-01'});
    expect((await application(app.id)).result).toEqual(result);
  });
  it('rejects missing provider file identity and prevents partial application creation',async()=>{
    const {app}=await submit(input());m.upload.mockResolvedValueOnce({result:{rev:'no-id'}});
    await expect(addFile(app.id,file(),'customer')).rejects.toMatchObject({code:'upload_failed'});
    expect(await sql()`select id from aet.aet_documents where application_id=${app.id} and storage_file_id is not null`).toHaveLength(0);
    await sql().unsafe(`create function aet.reject_new_education() returns trigger language plpgsql as $$ begin raise exception 'synthetic creation failure'; end $$;
      create trigger reject_new_education before insert on aet.aet_education for each row execute function aet.reject_new_education();`);
    const original=input();
    try {await expect(submit(original)).rejects.toThrow('synthetic creation failure');}
    finally {await sql().unsafe('drop trigger reject_new_education on aet.aet_education; drop function aet.reject_new_education();');}
    expect(await sql()`select id from aet.aet_core_applications where request_id=${original.requestId}`).toHaveLength(0);
  });
  it('retries English email with the same delivery ID and preserves unpaid cancellation',async()=>{
    const {app}=await submit(input());const transport=vi.fn().mockRejectedValueOnce(new Error('Mail offline')).mockResolvedValue('email_recovered');
    await flushEmails(transport,app.id);
    const [queued]=await compactNotificationRows(app.id);expect(queued.state).toBe('failed');
    await sql()`update aet.aet_service_detail set notification_state=jsonb_set(notification_state,'{confirmation,available_at}',to_jsonb(now()::text)) where application_id=${app.id}`;
    await flushEmails(transport,app.id);await flushEmails(transport,app.id);
    expect(transport).toHaveBeenCalledTimes(2);expect(transport.mock.calls[0][0].id).toBe(transport.mock.calls[1][0].id);
    expect(transport.mock.calls[0][0].html).toBe(transport.mock.calls[1][0].html);
    await staffAction(app.id,{action:'cancel'},'customer');
    expect((await service(app.id)).status).toBe('cancelled');expect((await application(app.id)).status).toBe('cancelled');
  });
  it('rolls back a failed canonical write without a second business copy',async()=>{
    const app=await uploaded();const before=await application(app.id);
    await sql().unsafe(`create function aet.reject_runtime_write() returns trigger language plpgsql as $$ begin raise exception 'synthetic failure'; end $$;
      create trigger reject_runtime_write before update on aet.aet_service_detail for each row execute function aet.reject_runtime_write();`);
    try {await expect(staffAction(app.id,{action:'notes',notes:'not committed'},'staff')).rejects.toThrow('synthetic failure');}
    finally {await sql().unsafe('drop trigger reject_runtime_write on aet.aet_service_detail; drop function aet.reject_runtime_write();');}
    expect((await sql()`select staff_notes as notes from aet.aet_service_detail where application_id=${app.id}`)[0].notes).not.toBe('not committed');
    expect((await application(app.id)).status).toBe(before.status);
  });
  it('recovers a retryable AI failure without publishing a draft or duplicating a job',async()=>{
    const a=await uploaded();analyze.mockRejectedValueOnce(new AIError('provider_unavailable',true));
    await ai(a.id);expect((await application(a.id)).result).toBeNull();
    const [job]=await sql()`select * from aet.aet_ai_runs where application_id=${a.id} and current`;
    expect(job).toMatchObject({state:'queued',attempts:1});
    await sql()`update aet.aet_ai_runs set available_at=now() where id=${job.id}`;
    await ai(a.id);await paid(a.id);
    expect((await application(a.id)).result).toEqual(result);expect(analyze).toHaveBeenCalledTimes(2);
    expect(await sql()`select id from aet.aet_ai_runs where application_id=${a.id} and state='completed'`).toHaveLength(1);
  });
  it('fences an AI response when an upload changes its input during provider work',async()=>{
    const a=await uploaded();
    let release!:()=>void;let entered!:()=>void;
    const providerStarted=new Promise<void>(r=>{entered=r;});
    const providerGate=new Promise<void>(r=>{release=r;});
    analyze.mockImplementationOnce(async()=>{entered();await providerGate;return generated;});
    const run=ai(a.id);await providerStarted;
    try {await startDocumentUpload(a.id,'supplement.pdf');} finally {release();}
    await run;expect((await application(a.id)).result).toBeNull();
    expect((await service(a.id)).result).toBeNull();
    expect((await sql()`select * from aet.aet_ai_runs where application_id=${a.id} and current`)[0]).toMatchObject({state:'idle',uploads_pending:true});
  });
  it('accepts a signed callback through the actual route, rejects unsigned callbacks and preserves timestamps on replay',async()=>{
    const a=await uploaded();await ai(a.id);await checkout(a.id);charge(a.id);
    const event={id:'evt_route_'+a.id,type:'checkout.session.completed',livemode:false,data:{object:session(a.id)}};
    const payload=JSON.stringify(event),sdk=new Stripe('sk_test_synthetic');
    const signature=sdk.webhooks.generateTestHeaderString({payload,secret:'whsec_local_convergence_test'});
    const post=(signed=true)=>postRoute(new Request('http://localhost:3022/api/pre-evaluation/stripe-webhook',
      {method:'POST',headers:signed?{'stripe-signature':signature}:{},body:payload}),{params:Promise.resolve({path:['stripe-webhook']})});
    expect((await post(false)).status).toBe(400);expect((await post()).status).toBe(200);
    const [before]=await sql()`select paid_at::text,created_at::text,updated_at::text from aet.aet_payments where application_id=${a.id}`;
    expect((await post()).status).toBe(200);
    expect((await sql()`select paid_at::text,created_at::text,updated_at::text from aet.aet_payments where application_id=${a.id}`)[0]).toEqual(before);
    expect((await application(a.id)).result).toEqual(result);
    expect((await compactNotificationRows(a.id)).filter(n=>n.kind==='result')).toHaveLength(1);
    const paymentBefore=await sql()`select * from aet.aet_payments where application_id=${a.id}`;
    await expect(applyCheckout({...session(a.id),amount_total:1},'evt_bad_'+a.id,'checkout.session.completed')).rejects.toMatchObject({code:'invalid_payment'});
    expect(await sql()`select * from aet.aet_payments where application_id=${a.id}`).toEqual(paymentBefore);
  });
  it('serves lookup without sessions but denies staff actions and foreign file downloads',async()=>{
    const app=await uploaded();const [doc]=await sql()`select id from aet.aet_documents where application_id=${app.id}`;
    const response=await lookupRoute(new NextRequest('http://localhost:3022/api/pre-evaluation/lookup',{method:'POST',
      headers:{origin:'http://localhost:3022','content-type':'application/json'},body:JSON.stringify({applicationId:app.id,locale:'zh'})}));
    expect(response.status).toBe(200);expect(response.cookies.get('aet_preeval_session')).toBeUndefined();
    const fileRequest=(scope:string)=>getRoute(new Request('http://localhost:3022/api/pre-evaluation/files/'+doc.id+'?applicationId='+scope),{params:Promise.resolve({path:['files',doc.id]})});
    expect((await fileRequest(randomUUID())).status).toBe(403);expect((await fileRequest(app.id)).status).toBe(200);
    const staff=await postRoute(new Request('http://localhost:3022/api/pre-evaluation/applications/'+app.id+'/staff',{method:'POST',headers:{origin:'http://localhost:3022','content-type':'application/json'},body:JSON.stringify({action:'notes',notes:'Forbidden'})}),{params:Promise.resolve({path:['applications',app.id,'staff']})});
    expect(staff.status).toBe(401);
  });
  it('handles refund before the completion callback and never reopens paid result access',async()=>{
    const a=await uploaded();await ai(a.id);await checkout(a.id);
    const c=charge(a.id,TOTAL_CENTS);m.list.mockResolvedValue({has_more:false,data:[session(a.id)]});
    await handleStripeEvent({id:'evt_early_refund_'+a.id,livemode:false,type:'charge.refunded',data:{object:c}} as Stripe.Event);
    await applyCheckout(session(a.id),'evt_late_paid_'+a.id,'checkout.session.completed');
    expect(await application(a.id)).toMatchObject({payment_status:'refunded',result:null});
    expect((await sql()`select * from aet.aet_payments where application_id=${a.id}`)[0]).toMatchObject({payment_status:'refunded',refunded_cents:TOTAL_CENTS});
  });

  it('serializes competing AI workers and recovers a real publication transaction failure',async()=>{
    const a=await uploaded();await previouslyPaid(a.id);
    await sql().unsafe(`create function aet.reject_release() returns trigger language plpgsql as $$ begin
      if new.result->>'status'='released' then raise exception 'synthetic publication failure'; end if; return new; end $$;
      create trigger reject_release before update on aet.aet_service_detail for each row execute function aet.reject_release();`);
    try {
      await Promise.all([ai(a.id),ai(a.id)]);expect(analyze).toHaveBeenCalledTimes(1);
      expect((await service(a.id)).result).toMatchObject({status:'draft',content:result});
      expect((await application(a.id)).result).toBeNull();
    } finally {await sql().unsafe('drop trigger reject_release on aet.aet_service_detail; drop function aet.reject_release();');}
    expect((await application(a.id)).result).toEqual(result);expect(analyze).toHaveBeenCalledTimes(1);
    expect((await compactNotificationRows(a.id)).filter(n=>n.kind==='result')).toHaveLength(1);
  });

  it('serializes notification claims and never replaces an uncertain event',async()=>{
    const {app}=await submit(input());let enter!:()=>void,release!:()=>void;
    const entered=new Promise<void>(r=>enter=r),gate=new Promise<void>(r=>release=r);
    const transport=vi.fn().mockImplementation(async()=>{enter();await gate;return 'receipt_once';});
    const first=flushEmails(transport,app.id);await entered;
    try{await flushEmails(transport,app.id);
      await expect(applicationEmail(app,'confirmation')).resolves.toBeUndefined();
      expect(transport).toHaveBeenCalledTimes(1);
    }finally{release();await first;}
    await flushEmails(transport,app.id);expect(transport).toHaveBeenCalledTimes(1);
  });
  it('blocks old uncertain notification retries outside the provider dedupe window',async()=>{
    const {app}=await submit(input());
    await sql()`update aet.aet_service_detail set notification_state=jsonb_set(jsonb_set(notification_state,
      '{confirmation,first_attempt_at}',to_jsonb((now()-interval '25 hours')::text)),'{confirmation,attempts}','1'::jsonb)
      where application_id=${app.id}`;
    const send=vi.fn();const outcome=await flushEmails(send,app.id);
    expect(send).not.toHaveBeenCalled();expect(outcome?.reviewRequired).toBe(1);
    const [n]=await compactNotificationRows(app.id);expect(n.available_at).toBeNull();
    await expect(staffAction(app.id,{action:'retry_email',emailId:n.id},'staff')).rejects.toMatchObject({code:'email_retry_unavailable'});
  });
  it('blocks changed email payloads while retaining the original idempotency identity',async()=>{
    const {app}=await submit(input());const send=vi.fn().mockRejectedValue(new Error('Provider interrupted'));
    await flushEmails(send,app.id);const [before]=await compactNotificationRows(app.id);
    await sql()`update aet.aet_core_applications set first_name='Changed' where id=${app.id}`;
    await sql()`update aet.aet_service_detail set notification_state=jsonb_set(notification_state,'{confirmation,available_at}',to_jsonb(now()::text)) where application_id=${app.id}`;
    await flushEmails(send,app.id);const [after]=await compactNotificationRows(app.id);
    expect(send).toHaveBeenCalledTimes(1);expect(after.id).toBe(before.id);expect(after.error).toBe('email_content_changed');expect(after.available_at).toBeNull();
  });
  it('keeps notification state bounded and result versions independent of audit history',async()=>{
    const app=await uploaded();await ai(app.id);await paid(app.id);
    const send=vi.fn().mockResolvedValue('receipt');await flushEmails(send,app.id);
    const before=await service(app.id);
    expect((await sql()`select to_regclass('aet.aet_audit') relation`)[0].relation).toBeNull();
    await staffAction(app.id,{action:'result',result:{...result,result:'Revised result'}},'staff');
    expect((await service(app.id)).result.version).toBe(before.result_version+1);
    await flushEmails(send,app.id);expect((await compactNotificationRows(app.id)).length).toBeLessThanOrEqual(4);
    await staffAction(app.id,{action:'information',message:'Please supply a clearer file'},'staff');

    await flushEmails(send,app.id);expect(send.mock.calls.at(-1)![0].html).toContain('Please supply a clearer file');
  });
  it('rejects stale chunk operations after a retry and preserves immutable ready File IDs',async()=>{
    const {app}=await submit(input());const hash=createHash('sha256').update(pdf).digest('hex');
    m.start.mockResolvedValue({result:{session_id:'synthetic'}});m.append.mockResolvedValue({});
    m.finish.mockImplementation(async({commit}:{commit:{path:string}})=>m.upload({path:commit.path,contents:pdf}));
    const args={action:'start',fileName:'retry.pdf',fileSize:pdf.length,mime:'application/pdf',contentHash:hash};
    const first=await uploadDocument(app.id,args,'customer');
    const recovery=(await unfinishedUploads(app.id)).uploads[0];
    await sql()`update aet.aet_documents set upload_context=jsonb_set(upload_context,'{started_at}',to_jsonb((now()-interval '20 minutes')::text)) where application_id=${app.id}`;
    const second=await uploadDocument(app.id,args,'customer');
    await expect(abandonUpload(app.id,recovery,'customer')).rejects.toMatchObject({code:'upload_expired'});
    await expect(uploadDocument(app.id,{action:'cancel',uploadKey:first.uploadKey},'customer')).rejects.toMatchObject({code:'upload_expired'});
    const append=await uploadDocument(app.id,{action:'append',uploadKey:second.uploadKey,chunkIndex:0,chunkData:pdf.toString('base64')},'customer');
    await uploadDocument(app.id,{action:'finish',uploadKey:append.uploadKey},'customer');
    await expect(sql()`update aet.aet_documents set storage_file_id='id:another-file' where application_id=${app.id}`).rejects.toThrow('identity is immutable');
    expect(await sql()`select id from aet.aet_documents where application_id=${app.id}`).toHaveLength(1);
  });

  it('handles concurrent signed deliveries with the same or different event IDs once per payment',async()=>{
    const a=await uploaded();await ai(a.id);await checkout(a.id);charge(a.id);
    const sdk=new Stripe('sk_test_synthetic');
    const post=async(eventId:string)=>{
      const payload=JSON.stringify({id:eventId,type:'checkout.session.completed',livemode:false,data:{object:session(a.id)}});
      const signature=sdk.webhooks.generateTestHeaderString({payload,secret:'whsec_local_convergence_test'});
      return postRoute(new Request('http://localhost:3022/api/pre-evaluation/stripe-webhook',
        {method:'POST',headers:{'stripe-signature':signature},body:payload}),{params:Promise.resolve({path:['stripe-webhook']})});
    };
    const responses=await Promise.all(Array.from({length:6},(_,i)=>post('evt_parallel_'+a.id+'_'+i%2)));
    expect(responses.map(r=>r.status)).toEqual(Array(6).fill(200));
    const payments=await sql()`select * from aet.aet_payments where application_id=${a.id}`;expect(payments).toHaveLength(1);
    expect(payments[0].payment_status).toBe('paid');
    expect((await application(a.id,true)).audit).toEqual([]);
    const send=vi.fn().mockResolvedValue('provider_once');await flushEmails(send,a.id);expect(send).toHaveBeenCalledTimes(2);
    const before=await service(a.id);await post('evt_third_'+a.id);await flushEmails(send,a.id);
    expect(send).toHaveBeenCalledTimes(2);expect((await service(a.id)).result).toEqual(before.result);
    expect(await sql()`select * from aet.aet_payments where application_id=${a.id}`).toEqual(payments);
    expect((await sql()`select to_regclass('aet.aet_payment_events') relation`)[0].relation).toBeNull();
    expect(()=>convergedTableName(sql(),'preeval.payment_events')).toThrow('Retired payment events');
  });
  it('resumes failed publication on the same signed webhook after payment has committed',async()=>{
    const a=await uploaded();await ai(a.id);await checkout(a.id);charge(a.id);
    const payload=JSON.stringify({id:'evt_release_'+a.id,type:'checkout.session.completed',livemode:false,data:{object:session(a.id)}});
    const signature=new Stripe('sk_test_synthetic').webhooks.generateTestHeaderString({payload,secret:'whsec_local_convergence_test'});
    const post=()=>postRoute(new Request('http://localhost:3022/api/pre-evaluation/stripe-webhook',
      {method:'POST',headers:{'stripe-signature':signature},body:payload}),{params:Promise.resolve({path:['stripe-webhook']})});
    await sql().unsafe(`create function aet.block_callback_release() returns trigger language plpgsql as $$ begin
      if new.result->>'status'='released' then raise exception 'synthetic release outage'; end if; return new; end $$;
      create trigger block_callback_release before update on aet.aet_service_detail for each row execute function aet.block_callback_release();`);
    try{expect((await post()).status).toBe(503);expect((await service(a.id)).result.status).toBe('draft');}
    finally{await sql().unsafe('drop trigger block_callback_release on aet.aet_service_detail; drop function aet.block_callback_release();');}
    const payments=await sql()`select * from aet.aet_payments where application_id=${a.id}`;expect(payments[0].payment_status).toBe('paid');
    expect((await post()).status).toBe(200);expect((await application(a.id)).result).toEqual(result);
    expect(await sql()`select * from aet.aet_payments where application_id=${a.id}`).toEqual(payments);
    expect(analyze).toHaveBeenCalledTimes(1);
    expect((await compactNotificationRows(a.id)).filter(n=>n.kind==='result')).toHaveLength(1);
  });
  it('keeps cumulative refunds monotonic across concurrent duplicates and stale success or expiry',async()=>{
    const a=await uploaded();await ai(a.id);await paid(a.id);
    const partial=charge(a.id,500),full=charge(a.id,TOTAL_CENTS);
    const refund=(c:ReturnType<typeof charge>,id:string)=>handleStripeEvent({id,livemode:false,type:'charge.refunded',data:{object:c}} as Stripe.Event);
    await Promise.all([refund(partial,'evt_partial_'+a.id),refund(full,'evt_full_'+a.id),refund(full,'evt_full_'+a.id)]);
    const payments=await sql()`select * from aet.aet_payments where application_id=${a.id}`;
    expect(payments[0]).toMatchObject({payment_status:'refunded',refunded_cents:TOTAL_CENTS});
    await refund(partial,'evt_late_partial_'+a.id);
    await applyCheckout(session(a.id),'evt_late_success_'+a.id,'checkout.session.completed');
    await applyCheckout({...session(a.id),payment_status:'unpaid',status:'expired'},'evt_late_expiry_'+a.id,'checkout.session.expired');
    expect(await sql()`select * from aet.aet_payments where application_id=${a.id}`).toEqual(payments);
    expect((await application(a.id)).result).toBeNull();
  });

  it('has no request counters or operation history while retaining validation and access checks',async()=>{
    const {app}=await submit(input());
    // A zero quota would always reject in legacy mode; no rate limiter is active here.
    await expect(limit('synthetic-six',0,600)).resolves.toBeUndefined();
    for(let i=0;i<35;i++){
      const response=await lookupRoute(new NextRequest('http://localhost:3022/api/pre-evaluation/lookup',
        {method:'POST',headers:{origin:'http://localhost:3022','content-type':'application/json','x-forwarded-for':'192.0.2.1'},
          body:JSON.stringify({applicationId:app.id,locale:'en'})}));
      expect(response.status).toBe(200);
    }
    await staffAction(app.id,{action:'notes',notes:'Current note only'},'staff-should-not-be-stored');
    const response=await application(app.id,true);expect(response.notes).toBe('Current note only');expect(response.audit).toEqual([]);
    const saved=await service(app.id);expect(JSON.stringify(saved)).not.toContain('staff-should-not-be-stored');
    for(const name of ['aet_audit','aet_rate_limits'])
      expect((await sql()`select to_regclass(${'aet.'+name}) relation`)[0].relation).toBeNull();
    expect(()=>convergedTableName(sql(),'preeval.audit')).toThrow('Retired audit/rate-limit');
    expect(()=>convergedTableName(sql(),'preeval.rate_limits')).toThrow('Retired audit/rate-limit');
    await expect(staffAction(app.id,{action:'information',message:''},'staff')).rejects.toMatchObject({code:'invalid_request'});
  });

});
