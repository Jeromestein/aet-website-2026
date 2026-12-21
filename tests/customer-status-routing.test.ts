import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/customer-status/route';
import LegacyStatusPage from '@/app/[locale]/status-check/page';
import { AppError } from '@/lib/preeval/domain';
import { unseal } from '@/lib/dropbox/server';
import { CLOUD_PROJECT } from '@/lib/preeval/config';

const mocks = vi.hoisted(() => ({
  query: vi.fn(), readLegacy: vi.fn(), checkOrigin: vi.fn(), limit: vi.fn(),
  production: vi.fn(), readIntake: vi.fn(), fetch: vi.fn(),
  compact: vi.fn(() => true), liveEnabled: vi.fn(() => false),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/preeval/auth', () => ({ sameOrigin: mocks.checkOrigin, limit: mocks.limit }));
vi.mock('@/lib/application-release', () => ({ applicationUnavailableResponse: () => null }));
vi.mock('@/lib/application-page-access', () => ({requireApplicationPage: () => {}}));
vi.mock('@/lib/application-core/compact-files', () => ({ compact: mocks.compact }));
vi.mock('@/lib/preeval/db', () => ({db: () => mocks.query}));
vi.mock('@/lib/application-core/connection', () => ({coreTable: () => 'applications'}));
vi.mock('@/lib/application-core/formal-store', () => ({formalCore: () => true, formalLegacy: mocks.readLegacy}));
vi.mock('@/lib/crm/live-db', () => ({liveEnabled: mocks.liveEnabled}));
vi.mock('@/lib/preeval/production', () => ({productionMode: mocks.production}));
vi.mock('@/lib/application/intake-server', () => ({readIntake: mocks.readIntake}));

const id = 'eeeeeeee-2354-4abc-8def-123456789000';
function check(applicationId: string, search = '') {
  return POST(new Request('http://localhost/api/customer-status' + search, {
    method: 'POST', headers: {origin: 'http://localhost'}, body: JSON.stringify({ applicationId }),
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
      mocks.limit.mockRejectedValue(new Error('Missing Preview rate table'));
    });

    it('serves the original ID without the retired table and isolates explicit Preview', async () => {
      mocks.fetch.mockResolvedValue(Response.json([row]));
      const result = await check(id);
      expect(result.status).toBe(200);
      expect(await result.json()).toMatchObject({id, source: 'live', documents: {state: 'ready', canUpload: true}});
      expect(mocks.checkOrigin).toHaveBeenCalledOnce();
      expect(mocks.limit).not.toHaveBeenCalled();
      expect(mocks.query).toHaveBeenCalledOnce();
      expect((await check(id, '?source=preview')).status).toBe(404);
      mocks.liveEnabled.mockReturnValue(false);
      expect((await check(id)).status).toBe(404);
      expect(mocks.fetch).toHaveBeenCalledOnce();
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
        mocks.fetch.mockResolvedValue(Response.json([row]));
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
      portalUrl: 'https://app.americantranslationservice.com/status?applicationId=' + id,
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

  it('returns not_found only after both sources miss', async () => {
    mocks.fetch.mockResolvedValue(Response.json([]));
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
