import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/customer-status/route';
import { POST as localAction } from '@/app/api/customer-status/local/route';
import LegacyStatusPage from '@/app/[locale]/status-check/page';
import { AppError } from '@/lib/preeval/domain';
import { unseal } from '@/lib/dropbox/server';
import { CLOUD_PROJECT } from '@/lib/preeval/config';
import { initialDraft } from '@/lib/application/model';
import { selectEvaluationService } from '@/lib/application/evaluation';
import { intakeQuote } from '@/lib/application/intake';

const mocks = vi.hoisted(() => ({
  staff: vi.fn(), liveQuery: vi.fn(), loadOld: vi.fn(),
  query: vi.fn(), readLegacy: vi.fn(), checkOrigin: vi.fn(), limit: vi.fn(),
  production: vi.fn(), readIntake: vi.fn(), fetch: vi.fn(),
  compact: vi.fn(() => true), liveEnabled: vi.fn(() => false),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/preeval/auth', () => ({ sameOrigin: mocks.checkOrigin, limit: mocks.limit }));
vi.mock('@/lib/application-release', () => ({ applicationUnavailableResponse: () => null }));
vi.mock('@/lib/application-core/compact-files', () => ({ compact: mocks.compact }));
vi.mock('@/lib/preeval/db', () => ({db: () => mocks.query}));
vi.mock('@/lib/application-core/connection', () => ({coreTable: () => 'applications'}));
vi.mock('@/lib/application-core/formal-store', () => ({formalCore: () => true, formalLegacy: mocks.readLegacy}));
vi.mock('@/lib/crm/live-db', () => ({
  liveEnabled: mocks.liveEnabled,
  liveDb: () => ({begin: (mode: string, run: (tx: unknown) => unknown) => {
    expect(mode).toContain('read only');
    return run(mocks.liveQuery);
  }}),
}));
vi.mock('@/lib/crm/live-server', () => ({loadLiveRecord: mocks.loadOld}));
vi.mock('@/lib/staff/session', () => ({
  requireStaff: mocks.staff,
  canAccessOffice: (staff: {offices: string[]}, office: string) => staff.offices.includes(office),
}));
vi.mock('@/lib/preeval/production', () => ({productionMode: mocks.production}));
vi.mock('@/lib/application/intake-server', () => ({readIntake: mocks.readIntake}));

const id = 'eeeeeeee-2354-4abc-8def-123456789000';
function check(applicationId: string, search = '', ip = 'local') {
  return POST(new Request('http://localhost/api/customer-status' + search, {
    method: 'POST', headers: {origin: 'http://localhost','x-forwarded-for':ip}, body: JSON.stringify({ applicationId }),
  }));
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', mocks.fetch);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('routes a saved pre-evaluation ID without returning a result or formal application data', async () => {
  mocks.query.mockResolvedValue([{primary_service:'pre-evaluation',submission_version:1}]);
  const res = await check(id.toUpperCase());
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({kind:'pre-evaluation', id});
  expect(mocks.readLegacy).not.toHaveBeenCalled();
  expect(mocks.checkOrigin).toHaveBeenCalledOnce();
});

it('keeps the formal fallback for an ID absent from the new application table', async () => {
  mocks.query.mockResolvedValue([]);
  mocks.readLegacy.mockRejectedValue(new AppError('not_found',404));
  expect((await check(id)).status).toBe(404);
  expect(mocks.readLegacy).toHaveBeenCalledWith(id);
  expect(mocks.fetch).not.toHaveBeenCalled();
});

describe('historical formal Status', () => {
  const origin = `https://${CLOUD_PROJECT}.supabase.co`;
  const row = {
    id, status: 'processing', payment_status: 'pending', office: 'Miami', due_amount: 125.50,
    service_type: { coursebyCourse: { firstDegree: { speed: '8day' } } },
    submitted_at: '2026-10-15T16:29:32Z', paid_at: null,
    name: 'Test Contact', first_name: 'Test', last_name: 'Evaluee', email: 'customer@example.invalid',
    delivery_method: 'usps_first_class_domestic', additional_services: ['pdf_with_hard_copy'], additional_services_quantity: null,
    educations: [{ id: 'education', school_name: 'Example University', country_of_study: 'US',
      degree_obtained: 'BA', study_start_date: { year: 2015, month: 9 }, study_end_date: null, ai_output: 'private' }],
  };
  beforeEach(() => {
    mocks.production.mockReturnValue(true);
    mocks.query.mockResolvedValue([]);
    vi.stubEnv('SUPABASE_URL', origin);
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');
    vi.stubEnv('DROPBOX_DOCUMENTS_ENABLED', 'true');
    for (const key of ['KEY','SECRET','REFRESH_TOKEN','NAMESPACE_ID']) vi.stubEnv('DROPBOX_AET_App_' + key, 'test');
  });

  describe('local Live with the retired Preview rate table', () => {
    beforeEach(() => {
      vi.stubEnv('APP_ENV', 'local');
      vi.stubEnv('APPLICATION_DATABASE_MODE', 'cloud-preview');
      mocks.production.mockReturnValue(false);
      mocks.compact.mockReturnValue(false);
      mocks.liveEnabled.mockReturnValue(true);
      mocks.staff.mockResolvedValue({id:'actor',offices:['Miami']});
      mocks.liveQuery.mockResolvedValue([]);
      mocks.loadOld.mockResolvedValue({row,educations:row.educations});
      mocks.limit.mockRejectedValue(new Error('Missing Preview rate table'));
    });

    it('serves scoped legacy IDs without upload or payment capabilities and isolates explicit Preview', async () => {
      const result = await check(id);
      expect(result.status).toBe(200);
      const body = await result.json();
      expect(body).toMatchObject({id, source:'live', workflow:{readOnly:true,canPay:false}});
      expect(body.documents).toBeUndefined();
      expect(mocks.checkOrigin).toHaveBeenCalledOnce();
      expect(mocks.limit).not.toHaveBeenCalled();
      expect(mocks.query).toHaveBeenCalledOnce();
      expect((await check(id, '?source=preview')).status).toBe(404);
      mocks.liveEnabled.mockReturnValue(false);
      expect((await check(id)).status).toBe(404);
      expect(mocks.staff).toHaveBeenCalledOnce();
      expect(mocks.loadOld).toHaveBeenCalledOnce();
      expect(mocks.fetch).not.toHaveBeenCalled();
    });

    describe('localhost test controls', () => {
      beforeEach(() => {
        vi.stubEnv('NODE_ENV', 'development');
        vi.stubEnv('APP_ORIGIN','http://localhost:3021');
        vi.stubEnv('STRIPE_PAYMENT_MODE','test');
        vi.stubEnv('STRIPE_TEST_SECRET_KEY','sk_test_example');
      });
      const action = (name:string, file?:File, override:Record<string,string>={}) => {
        const form = new FormData();
        for (const [key,value] of Object.entries({applicationId:id,source:'live',action:name,locale:'zh',
          office:'Miami',amount:'12550',...override})) form.set(key,value);
        if (file) form.set('file',file);
        return localAction(new Request('http://localhost:3021/api/customer-status/local', {
          method:'POST', headers:{origin:'http://localhost:3021'},body:form,
        }));
      };

      describe('current pre-evaluation', () => {
        const order = {service:'pre-evaluation', amount:'1900', total:'1988'};
        const summary = {id,office:'Miami',kind:'preeval',status:'processing',amount:1988,
          payment_status:'unpaid',educations:[],files:Array.from({length:4}, (_,index) => ({
            id:String(index),name:index+'.pdf',bytes:100,created_at:'2026-11-20T19:00:00Z',path:'private',
          }))};
        const detail = {base_cents:1900,ai_status:'completed',uploads_pending:false,requires_review:false};
        const read = async () => (await check(id,'','192.0.2.1')).json();
        beforeEach(() => { mocks.liveQuery.mockResolvedValue([{summary,detail}]); });

        it('combines original and temporary files for limits and clears only temporary files', async () => {
          const file = new File(['%PDF-1.7'], 'local.pdf', {type:'application/pdf'});
          expect((await action('upload',file)).status).toBe(403);
          expect((await action('upload',new File(['bad'],'fake.pdf',{type:'application/pdf'}),order)).status).toBe(415);
          mocks.liveQuery.mockResolvedValueOnce([{summary:{...summary,files:[{bytes:30*1024*1024}]},detail}]);
          expect((await action('upload',file,order)).status).toBe(413);
          expect((await action('upload',file,order)).status).toBe(200);
          expect((await action('upload',file,order)).status).toBe(409);
          const result = await read();
          expect(result.localTest.files).toMatchObject([{name:'local.pdf',size:8}]);
          expect(result.readOnlyApplication.files).toHaveLength(4);
          expect(result.readOnlyApplication.files[0]).toMatchObject({size:100,name:'0.pdf'});
          expect(JSON.stringify(result)).not.toContain('private');
          expect((await action('clear',undefined,order)).status).toBe(200);
          const cleared = await read();
          expect(cleared.localTest.files).toEqual([]);
          expect(cleared.readOnlyApplication).toEqual(result.readOnlyApplication);
          expect(mocks.fetch).not.toHaveBeenCalled();
        });

        it('uses the saved pre-evaluation price and Stripe test credentials without a customer reference', async () => {
          const result = await read();
          expect(result.localTest.payment).toMatchObject({stripe:true,total:1988,
            recipient:{test:true,email:'transfer@example.invalid',memo:expect.stringMatching(/^AET-[A-F0-9]{12}$/)}});
          expect(result.readOnlyApplication).not.toHaveProperty('can_checkout');
          const invalid: Record<string, string>[] = [{total:'1'}, {amount:'2000'}, {office:'Boston'}];
          for (const override of invalid) {
            expect((await action('stripe',undefined,{...order,...override})).status).toBe(409);
          }
          const url = 'https://checkout.stripe.com/c/pay/cs_test_sample';
          mocks.fetch.mockResolvedValueOnce(Response.json({url,id:'cs_test_sample',livemode:false}));
          expect(await (await action('stripe',undefined,order)).json()).toEqual({url});
          const fields = mocks.fetch.mock.calls[0][1].body as URLSearchParams;
          expect(fields.get('line_items[0][price_data][unit_amount]')).toBe('1900');
          expect(fields.get('line_items[1][price_data][unit_amount]')).toBe('88');
          expect(fields.get('line_items[2][quantity]')).toBeNull();
          expect(fields.get('metadata[total_cents]')).toBe('1988');
          expect(fields.get('metadata[service]')).toBe('pre-evaluation');
          expect(fields.get('customer_email')).toBe('test@example.invalid');
          expect(fields.toString()).not.toContain(id);
          vi.stubEnv('STRIPE_PAYMENT_MODE','live');
          expect((await action('stripe',undefined,order)).status).toBe(409);
          expect(mocks.fetch).toHaveBeenCalledOnce();
        });

        it('rechecks eligibility at checkout and keeps inactive applications closed', async () => {
          for (const overrides of [{ai_status:'running'}, {requires_review:true}, {uploads_pending:true}]) {
            mocks.liveQuery.mockResolvedValueOnce([{summary,detail:{...detail,...overrides}}]);
            expect((await action('stripe',undefined,order)).status).toBe(409);
          }
          for (const overrides of [{payment_status:'paid'}, {status:'needs_information'}]) {
            mocks.liveQuery.mockResolvedValueOnce([{summary:{...summary,...overrides},detail}]);
            expect((await read()).localTest).toEqual({files:[]});
          }
          for (const overrides of [{status:'cancelled'},{status:'completed'},{payment_status:'refunded'}]) {
            mocks.liveQuery.mockResolvedValueOnce([{summary:{...summary,...overrides},detail}]);
            expect((await read()).localTest).toBeUndefined();
          }
          expect(mocks.fetch).not.toHaveBeenCalled();
        });
      });

      it('stores temporary files separately and checks access on each operation', async () => {
        const file = new File(['test'], 'example.pdf', {type:'application/pdf'});
        expect((await action('upload',file,{source:'preview'})).status).toBe(404);
        expect((await action('upload',new File(['bad'],'bad.txt'))).status).toBe(415);
        expect((await action('upload',file)).status).toBe(200);
        const body = await (await check(id)).json();
        expect(body.localTest.files).toMatchObject([{name:'example.pdf',size:4}]);
        expect(body.documents).toBeUndefined();
        expect(body.workflow).toMatchObject({readOnly:true,canPay:false});
        mocks.staff.mockRejectedValueOnce(new AppError('access_denied',401));
        expect((await action('clear')).status).toBe(401);
        expect((await (await check(id)).json()).localTest.files).toHaveLength(1);
        expect((await action('clear')).status).toBe(200);
        expect((await (await check(id)).json()).localTest.files).toHaveLength(0);
        expect(mocks.fetch).not.toHaveBeenCalled();
      });

      it('isolates current Preview files, removes temporary data after an hour and never consults Live', async () => {
        const intake = {...initialDraft('evaluation'), office:'miami', email:'preview@example.invalid'};
        intake.evaluationRequest = selectEvaluationService(intake.evaluationRequest,'document',1);
        mocks.query.mockResolvedValue([{id,primary_service:'evaluation',submission_version:2,
          submitted:{intake},quote:intakeQuote(intake),created_at:'2026-10-12T12:00:00Z',
          status:'submitted',payment:'unpaid',amount_cents:11000,locale:'en'}]);
        vi.useFakeTimers({toFake:['setTimeout','clearTimeout']});
        try {
          const file = new File(['sample'], 'sample.pdf', {type:'application/pdf'});
          expect((await action('upload',file,{source:'preview'})).status).toBe(200);
          const read = async () => (await (await check(id,'?source=preview')).json()).localTest;
          expect(await read()).toMatchObject({files:[{name:'sample.pdf'}],payment:{stripe:true}});
          vi.advanceTimersByTime(3_600_001);
          expect((await read()).files).toHaveLength(0);
          expect(mocks.staff).not.toHaveBeenCalled();
          expect(mocks.loadOld).not.toHaveBeenCalled();
        } finally { vi.useRealTimers(); }
      });

      it('keeps Stripe test-only, checks the server balance and strips customer identifiers',async () => {
        const payment = (await (await check(id)).json()).localTest.payment;
        expect(payment).toMatchObject({stripe:true,recipient:{test:true,email:'transfer@example.invalid'}});
        expect((await action('stripe',undefined,{amount:'1'})).status).toBe(409);
        expect((await action('stripe',undefined,{office:'Boston'})).status).toBe(409);
        expect(mocks.fetch).not.toHaveBeenCalled();
        const url = 'https://checkout.stripe.com/c/pay/cs_test_demo';
        mocks.fetch.mockResolvedValueOnce(Response.json({url,id:'cs_test_demo',livemode:false}));
        expect(await (await action('stripe')).json()).toEqual({url});
        const fields = mocks.fetch.mock.calls[0][1].body as URLSearchParams;
        expect(fields.get('line_items[0][price_data][unit_amount]')).toBe('12550');
        expect(fields.get('line_items[1][price_data][unit_amount]')).toBe('406');
        expect(fields.get('line_items[2][quantity]')).toBeNull();
        expect(fields.get('metadata[total_cents]')).toBe('12956');
        expect(fields.get('metadata[service_details]')).toContain(payment.recipient.memo);
        for (const value of [id,row.name,row.email]) expect(decodeURIComponent(fields.toString().replaceAll('+',' '))).not.toContain(value);
        vi.stubEnv('STRIPE_PAYMENT_MODE','live');
        expect((await action('stripe')).status).toBe(409);
        expect(mocks.fetch).toHaveBeenCalledOnce();
      });

      it('keeps paid and closed applications out of test checkout and disallows hosted calls',async () => {
        mocks.loadOld.mockResolvedValueOnce({row:{...row,payment_status:'paid'},educations:[]});
        expect((await (await check(id)).json()).localTest.payment).toBeUndefined();
        mocks.loadOld.mockResolvedValueOnce({row:{...row,status:'completed'},educations:[]});
        expect((await (await check(id)).json()).localTest).toBeUndefined();
        vi.stubEnv('VERCEL','1');
        expect((await action('stripe')).status).toBe(404);
        expect((await action('upload')).status).toBe(404);
        expect(mocks.fetch).not.toHaveBeenCalled();
      });
    });

    it('requires a staff session and never falls back on a denial or a superseded ID', async () => {
      mocks.staff.mockRejectedValueOnce(new AppError('access_denied',401));
      expect((await check(id)).status).toBe(401);
      expect(mocks.liveQuery).not.toHaveBeenCalled();
      mocks.liveQuery.mockResolvedValueOnce([{summary:{id,office:'Boston',kind:'formal'}}]);
      expect((await check(id)).status).toBe(404);
      mocks.liveQuery.mockResolvedValueOnce([]).mockResolvedValueOnce([{exists:true}]);
      expect((await check(id)).status).toBe(404);
      expect(mocks.loadOld).not.toHaveBeenCalled();
      expect(mocks.fetch).not.toHaveBeenCalled();
    });

    it('adds test controls to a reviewing application while protecting its indexed files', async () => {
      vi.stubEnv('NODE_ENV', 'development');
      vi.stubEnv('APP_ORIGIN','http://localhost:3021');
      const intake = {...initialDraft('evaluation'),office:'miami',email:'client@example.invalid',
        educations:[{degree:'BA',school:'Example University',country:'US',start:'2012-09',end:'2016-05'}]};
      intake.evaluationRequest = selectEvaluationService(intake.evaluationRequest,'document',1);
      mocks.liveQuery.mockResolvedValueOnce([{
        summary:{id,office:'Miami',kind:'formal',intakeVersion:2,status:'reviewing',
          created_at:'2026-10-12T12:00:00Z',payment_status:'unpaid',amount:10500,
          files:[{id,name:'example.pdf',bytes:512,created_at:'2026-10-12T12:00:00Z',path:'private'}]},
        detail:{submitted:{intake},locale:'en',quote:intakeQuote(intake),staff_notes:'private'},
      }]);
      const body = await (await check(id)).json();
      expect(body).toMatchObject({id,office:'Miami',source:'live',amount:10500,payment:'unpaid',
        documents:{state:'indexed',files:[{name:'example.pdf',size:512}]},
        workflow:{production:true,readOnly:true,canPay:false,report:null}});
      expect(body.localTest).toMatchObject({files:[],payment:{recipient:{test:true}}});
      expect(body.documents).not.toHaveProperty('token');
      expect(body).not.toHaveProperty('email');
      expect(JSON.stringify(body)).not.toContain('private');
      expect(mocks.loadOld).not.toHaveBeenCalled();
    });

    it('projects local pre-evaluations without draft notes or storage information', async () => {
      mocks.liveQuery.mockResolvedValueOnce([{summary:{id,office:'Miami',kind:'preeval',
        status:'processing',payment_status:'unpaid',educations:[],files:[{id,name:'test.pdf',path:'private'}]},
        detail:{staff_notes:'private',result:null}}]);
      const body = await (await check(id)).json();
      expect(body).toMatchObject({kind:'pre-evaluation',readOnlyApplication:{id,result:null,files:[{id,name:'test.pdf'}]}});
      expect(JSON.stringify(body)).not.toContain('private');
      expect(mocks.loadOld).not.toHaveBeenCalled();
    });

    describe('historical pre-evaluation lookup', () => {
      const staff = {id:'actor', offices:['Miami'], include_unassigned:true};
      const missing = new AppError('not_found',404);
      const legacy = {
        row:{id,status:'completed',created_at:'2026-01-02T00:00:00Z',first_name:'Alex',email:'case@example.invalid'},
        educations:[{...row.educations[0],ai_output:'Bachelor degree',internal:'private'}],
        payments:[{payment_status:'pending'},{payment_status:'paid',due_amount:'19.00',payment_id:'private'}],
      };
      beforeEach(() => {
        mocks.staff.mockResolvedValue(staff);
        mocks.loadOld.mockRejectedValueOnce(missing);
      });

      it('opens the saved result only after a formal miss, with no provider calls or local checkout', async () => {
        mocks.loadOld.mockResolvedValueOnce(legacy);
        const response = await check(id);
        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body).toMatchObject({id,kind:'pre-evaluation',readOnlyApplication:{
          id,status:'completed',payment_status:'paid',created_at:legacy.row.created_at,base_cents:1900,
          result:{result:'Bachelor degree',reasoning:''},files:null,
          education:{school_name:'Example University',start_date:'2015-09',end_date:''},
        }});
        expect(JSON.stringify(body)).not.toMatch(/private|ai_output|payment_id|localTest|can_checkout/);
        expect(mocks.loadOld).toHaveBeenNthCalledWith(1,mocks.liveQuery,'formal',id,staff);
        expect(mocks.loadOld).toHaveBeenNthCalledWith(2,mocks.liveQuery,'preeval',id,staff);
        expect(mocks.fetch).not.toHaveBeenCalled();
      });

      it.each([
        ['completed','unpaid'],['processing','paid'],['cancelled','paid'],
        ['completed','refunded'],['completed','partially_refunded'],
      ])('withholds the saved assessment for %s / %s', async (status,payment) => {
        const payments = payment.includes('refunded') ? [...legacy.payments,{payment_status:payment}]
          : payment === 'unpaid' ? [] : legacy.payments;
        mocks.loadOld.mockResolvedValueOnce({...legacy,row:{...legacy.row,status},payments});
        const body = await (await check(id)).json();
        expect(body.readOnlyApplication).toMatchObject({status,payment_status:payment,result:null});
        expect(JSON.stringify(body)).not.toContain('Bachelor degree');
      });

      it('requires Unassigned access and keeps drafts and unknown IDs hidden', async () => {
        mocks.staff.mockResolvedValueOnce({...staff,include_unassigned:false});
        expect((await check(id)).status).toBe(404);
        expect(mocks.loadOld).toHaveBeenCalledOnce();
        mocks.loadOld.mockRejectedValueOnce(missing).mockResolvedValueOnce({...legacy,row:{...legacy.row,status:'draft'}})
          .mockRejectedValue(missing);
        expect((await check(id)).status).toBe(404);
        expect((await check(id)).status).toBe(404);
      });
    });

    it('does not retry an office denial or database failure as a pre-evaluation', async () => {
      mocks.staff.mockResolvedValue({id:'actor',offices:[],include_unassigned:true});
      mocks.loadOld.mockRejectedValueOnce(new AppError('access_denied',403)).mockRejectedValueOnce(new Error('offline'));
      expect((await check(id)).status).toBe(403);
      expect((await check(id)).status).toBe(503);
      expect(mocks.loadOld.mock.calls.map(call => call[1])).toEqual(['formal','formal']);
    });

    it('keeps failed local Preview reads and non-formal IDs away from Live', async () => {
      mocks.query.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValueOnce([{primary_service:'pre-evaluation'}]);
      expect((await check(id)).status).toBe(503);
      expect((await check(id)).status).toBe(404);
      expect(mocks.fetch).not.toHaveBeenCalled();
    });

    it('throttles repeated requests before lookup and expires the local counter', async () => {
      vi.useFakeTimers({toFake: ['Date']});
      try {
        vi.advanceTimersByTime(600_000);
        for (let i = 0; i < 30; i++) expect((await check('invalid')).status).toBe(400);
        expect((await check(id)).status).toBe(429);
        expect(mocks.fetch).not.toHaveBeenCalled();
        vi.advanceTimersByTime(600_000);
        expect((await check(id)).status).toBe(200);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('projects the matching full customer review, keeping the estimate separate from the saved balance', async () => {
    mocks.fetch.mockResolvedValue(Response.json([{...row, staff_notes: 'private', payment_id: 'private'}]));
    const res = await check(id.toUpperCase());
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const result = await res.json();
    expect(result).toMatchObject({
      id, status: 'processing', payment: 'pending', services: 'Course by Course', amount: 12550,
      deadline: '2026-10-17T16:29:32.000Z', source: 'live',
      isLegacyFormal: true,
    });
    expect(result).toMatchObject({
      client: { name: row.name, email: row.email }, evaluee: { first: 'Test', last: 'Evaluee' },
      educations: [{ school: 'Example University', start: '2015-09', degree: 'BA' }],
      details: { delivery: { report: 'paper', shipping: 'domesticFirst' },
        quote: { min: 21000, max: 21000, needsQuote: false, lines: [
          {id:'course', min:18000, turnaround:{kind:'businessDays', value:8}},
          {id:'paper', min:2000}, {id:'domesticFirst', min:1000},
        ] } },
      documents: { state: 'ready', canUpload: true },
    });
    expect(result).not.toHaveProperty('portalUrl');
    expect(unseal(result.documents.token, 'access').data).toMatchObject({id, kind: 'evaluation', legacyFormal: true, office: 'Miami'});
    expect(result).not.toHaveProperty('workflow');
    expect(JSON.stringify(result)).not.toContain('private');
    expect(mocks.fetch).toHaveBeenCalledOnce();
    const [url, options] = mocks.fetch.mock.calls[0];
    expect(url.origin + url.pathname).toBe(origin + '/rest/v1/fce_applications');
    expect(url.searchParams.get('select')).not.toMatch(/staff_notes|payment_id|ai_output|\*/);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      select: expect.stringContaining('educations:fce_educations(id,country_of_study,degree_obtained,school_name,study_start_date,study_end_date)'),
      'educations.order': 'id.asc',
      id: 'eq.' + id, limit: '1', status: 'neq.draft',
    });
    expect(options).toMatchObject({cache: 'no-store', redirect: 'error', headers: {apikey: 'test-key'}});
    expect(mocks.readIntake).not.toHaveBeenCalled();
  });

  it('keeps completed applications read-only and shows details even when file access is unavailable', async () => {
    mocks.fetch.mockResolvedValueOnce(Response.json([{...row, status: 'completed'}]))
      .mockResolvedValueOnce(Response.json([row]));
    expect((await (await check(id)).json()).documents.canUpload).toBe(false);
    vi.stubEnv('DROPBOX_DOCUMENTS_ENABLED', 'false');
    expect(await (await check(id)).json()).toMatchObject({
      client: {name: row.name}, documents: {state: 'unavailable'}, details: {quote:{min:21000}},
    });
  });

  describe('read-only pre-evaluation after a formal miss', () => {
    const legacy = {
      id, purpose:'degree-equivalency', status:'completed', created_at:row.submitted_at,
      first_name: row.first_name, last_name: row.last_name, email:row.email,
      educations:[{...row.educations[0], application_id:id, ai_output:'Saved degree'}],
      payments:[{application_id:id, payment_status:'paid', due_amount:19, payment_id:'private'}],
    };
    const setup = (changes: Record<string, unknown> = {}) => {
      mocks.fetch.mockResolvedValueOnce(Response.json([]))
        .mockResolvedValueOnce(Response.json([{...legacy, ...changes}]));
    };

    it('reads only the requested degree-equivalency record, including linked payments and education', async () => {
      setup();
      const response = await check(id);
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(body).toMatchObject({id,kind:'pre-evaluation',readOnlyApplication:{
        historical:true, id, payment_status:'paid', status:'completed', files:null,
        result:{result:'Saved degree',reasoning:''}, education:{school_name:'Example University',start_date:'2015-09'},
      }});
      expect(JSON.stringify(body)).not.toMatch(/private|ai_output|payment_id|can_checkout|localTest/);
      expect(mocks.fetch).toHaveBeenCalledTimes(2);
      const [url, options] = mocks.fetch.mock.calls[1];
      expect(url.origin + url.pathname).toBe(origin + '/rest/v1/aet_core_applications');
      expect(Object.fromEntries(url.searchParams)).toMatchObject({
        id:'eq.'+id, purpose:'eq.degree-equivalency', status:'neq.draft', limit:'1',
      });
      expect(url.searchParams.get('select')).not.toMatch(/payment_id|notes|\*/);
      expect(options).toMatchObject({cache:'no-store', redirect:'error', headers:{apikey:'test-key'}});
      expect(mocks.staff).not.toHaveBeenCalled();
      expect(mocks.readIntake).not.toHaveBeenCalled();
    });

    it.each([
      ['completed','unpaid'],['processing','paid'],['cancelled','paid'],
      ['completed','refunded'],['completed','partially_refunded'],
    ])('withholds the saved outcome for %s / %s', async (status, payment) => {
      const payments = payment.includes('refunded') ? [...legacy.payments,{application_id:id,payment_status:payment}]
        : payment === 'unpaid' ? [] : legacy.payments;
      setup({status, payments});
      const body = await (await check(id)).json();
      expect(body.readOnlyApplication).toMatchObject({status,payment_status:payment,result:null});
      expect(JSON.stringify(body)).not.toContain('Saved degree');
    });

    it('does not assign an outcome to a missing or ambiguous education', async () => {
      for (const educations of [[], [...legacy.educations, ...legacy.educations]]) {
        setup({educations});
        const body = await (await check(id)).json();
        expect(body.readOnlyApplication).toMatchObject({payment_status:'paid',result:null});
        expect(JSON.stringify(body)).not.toContain('Saved degree');
      }
    });

    it('filters placeholder results and returns only public fields for structured outcomes', async () => {
      vi.stubEnv('DROPBOX_DOCUMENTS_ENABLED','false');
      for (const value of ['Evaluate Degree Equivalency', {result:'BBA', reasoning:'4 years', internal:'private'}]) {
        setup({educations:[{...legacy.educations[0],ai_output:value}]});
        const body = await (await check(id)).json();
        expect(body.readOnlyApplication.fileAccess).toBeNull();
        expect(body.readOnlyApplication.result).toEqual(typeof value === 'string' ? null : {result:'BBA',reasoning:'4 years'});
      }
    });

    it('rejects drafts, unrelated purposes, inconsistent parent IDs and failed reads', async () => {
      setup({status:'draft'});
      setup({purpose:'evaluation-employment'});
      setup({id:'11111111-1111-4111-8111-111111111111'});
      setup({payments:[{...legacy.payments[0],application_id:'11111111-1111-4111-8111-111111111111'}]});
      mocks.fetch.mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json({}, { status:403 }));
      for (const status of [404,404,503,503,503]) expect((await check(id)).status).toBe(status);
    });
  });

  it('returns not_found only after all three sources miss', async () => {
    mocks.fetch.mockImplementation(() => Promise.resolve(Response.json([])));
    const res = await check(id);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({error: 'not_found'});
  });

  it('never queries the old portal for current IDs, failed new reads or explicit Preview', async () => {
    mocks.query.mockResolvedValueOnce([{primary_service: 'pre-evaluation'}])
      .mockResolvedValueOnce([{primary_service: 'evaluation', submission_version: 2}])
      .mockRejectedValueOnce(new Error('database unavailable'));
    mocks.readIntake.mockRejectedValue(new AppError('not_found', 404));
    expect(await (await check(id)).json()).toEqual({kind: 'pre-evaluation', id});
    expect((await check(id)).status).toBe(404);
    expect((await check(id)).status).toBe(503);
    expect((await check(id, '?source=preview')).status).toBe(404);
    expect(mocks.readIntake).toHaveBeenCalledTimes(2);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('distinguishes missing configuration, read errors and mismatched IDs from a miss', async () => {
    mocks.fetch.mockResolvedValueOnce(Response.json({}, {status: 403}))
      .mockResolvedValueOnce(Response.json([{...row, id: '11111111-1111-4111-8111-111111111111'}]));
    expect((await check(id)).status).toBe(503);
    expect((await check(id)).status).toBe(503);
    vi.stubEnv('SUPABASE_URL', 'https://other.example.invalid');
    expect((await check(id)).status).toBe(503);
    vi.stubEnv('SUPABASE_URL', origin);
    vi.stubEnv('SUPABASE_ANON_KEY', '');
    expect((await check(id)).status).toBe(503);
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });
});

it('rejects incomplete IDs before selecting a workflow', async () => {
  expect((await check('123')).status).toBe(400);
  expect(mocks.query).not.toHaveBeenCalled();
});

it.each([['en',''],['zh','/zh'],['es','/es']])('redirects old %s result links with checkout and upload state',async(locale,prefix)=>{
  const query={applicationId:id,checkout:'cancelled',upload:'retry',unused:'discard'};
  await expect(LegacyStatusPage({params:Promise.resolve({locale}),searchParams:Promise.resolve(query)}))
    .rejects.toMatchObject({digest:`NEXT_REDIRECT;replace;${prefix}/status?applicationId=${id}&checkout=cancelled&upload=retry;307;`});
});
