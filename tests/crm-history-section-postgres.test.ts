import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { GET as documents } from '../app/api/staff-records/[kind]/[id]/documents/route';
import { GET } from '../app/api/staff-workspace/history/route';
import { historySectionPath, historySections, type HistorySection } from '../lib/crm/history-section';
import { projectWorkspaceBatch } from '../lib/crm/workspace-feed';
import type { WorkspaceRow } from '../lib/crm/contracts';

const fixture = vi.hoisted(() => ({
  sql: undefined as postgres.Sql | undefined,
  staff: {
    id: 'a93ca6c2-5468-4c2b-831a-486fef8cf7e3',
    email: 'reader@example.invalid',
    offices: ['Boston'],
    include_unassigned: true,
  },
  production: true,
}));
const files = vi.hoisted(() => ({ list: vi.fn(), more: vi.fn(), metadata: vi.fn() }));
vi.mock('dropbox', () => ({
  Dropbox: class {
    filesListFolder = files.list;
    filesListFolderContinue = files.more;
    filesGetMetadata = files.metadata;
  },
}));
vi.mock('server-only', () => ({}));
vi.mock('../lib/preeval/db', () => ({ db: () => fixture.sql! }));
vi.mock('../lib/preeval/production', () => ({ productionMode: () => fixture.production }));
vi.mock('../lib/staff/session', () => ({
  requireStaff: async () => fixture.staff,
  canAccessOffice: (staff: typeof fixture.staff, office: string | null) =>
    office === null ? staff.include_unassigned : staff.offices.includes(office),
}));

const bin = process.env.APPLICATION_CORE_TEST_PG_BIN;
const id = 'b9cd0180-075f-42f0-b453-d647a2b80cbc';
const version = '2026-12-21T18:07:09.123456Z';
const read = (row: WorkspaceRow, section: HistorySection, overrides: Record<string, string> = {}) => {
  const url = new URL(historySectionPath(row, section), 'https://test.invalid');
  for (const [k, v] of Object.entries(overrides)) url.searchParams.set(k, v);
  return GET(new Request(url));
};

describe.skipIf(!bin)('staff drawer sections on disposable PostgreSQL', () => {
  let directory: string,
    started = false,
    admin: postgres.Sql,
    runtime: postgres.Sql;
  let formal: WorkspaceRow, preeval: WorkspaceRow, external: WorkspaceRow;
  const run = (name: string, args: string[]) =>
    execFileSync(join(bin!, name), ['-D', join(directory, 'data'), ...args], {
      stdio: 'pipe',
      timeout: 30000,
    });
  async function rows() {
    const records = runtime`select h.*, true as historical from aet.crm_history_with_timing(${fixture.staff.id}) h`;
    return (await projectWorkspaceBatch(runtime, records, {}, fixture.staff, false, true)).rows;
  }
  beforeAll(async () => {
    directory = mkdtempSync(join(tmpdir(), 'crm-drawer-'));
    run('initdb', ['-U', 'fixture_owner', '-A', 'trust', '--locale=C', '--encoding=UTF8']);
    run('pg_ctl', [
      '-l',
      join(directory, 'pg.log'),
      '-o',
      `-F -k ${directory} -h '' -p 55458`,
      '-w',
      'start',
    ]);
    started = true;
    const connection = { host: directory, database: 'postgres', port: 55458, max: 1, onnotice: () => {} };
    admin = postgres({ ...connection, username: 'fixture_owner' });
    await admin.unsafe(`create role anon; create role authenticated; create role aet_runtime login;
      create schema aet; create schema aet_private; grant usage on schema aet to aet_runtime;
      create table aet_private.staff_accounts(auth_user_id uuid primary key, offices text[], active boolean, include_unassigned boolean);
      create table aet.aet_core_applications(id uuid primary key,primary_service text);
      create table public.fce_external_orders(id uuid primary key,first_name text,middle_name text,last_name text,purpose text,
        due_amount numeric,office text,paid_at timestamptz,notes text,status text,payment_status text,created_at timestamptz,updated_at timestamptz);`);
    for (const file of [
      'legacy/schema-fixture.sql',
      'database/production-crm-history.sql',
      'database/crm-history-section.sql',
    ])
      await admin.unsafe(readFileSync('scripts/' + file, 'utf8'));
    runtime = postgres({ ...connection, username: 'aet_runtime' });
    fixture.sql = runtime;
    await admin`insert into aet_private.staff_accounts values (${fixture.staff.id},array['Boston'],true,true)`;
    await admin`insert into public.fce_applications(id,name,first_name,last_name,pronouns,date_of_birth,email,phone,fax,
      country,street_address,street_address2,city,region,zip_code,office,created_at,submitted_at,updated_at,status,
      purpose,purpose_other,service_type,delivery_method,additional_services,additional_services_quantity,
      due_amount,payment_id,payment_status,paid_at)
      values(${id},'Harbor Education Group','Maya','Chen','ms','1998-01-10','admissions@example.invalid',
        '617-555-0128','617-555-0143','US','48 Beacon Street','Suite 210','Boston','MA','02108','Boston',
        '2026-12-15 18:00Z','2026-12-16 16:30Z',${version},'processing','other','Graduate admission and professional licensing',
        '{"coursebyCourse":{"firstDegree":{"speed":"5day"},"secondDegrees":1},"privateNote":"internal-only"}',
        'usps_priority_domestic',array['pdf_with_hard_copy','extra_copy'],'{"extra_copy":2}',
        347,'Transfer receipt 2148','paid','2026-12-18T18:00:01.123456Z')`;
    await admin`insert into public.fce_educations(id,application_id,school_name,degree_obtained,country_of_study,study_start_date,study_end_date)
      values('1b571321-46d0-4065-ad90-f7b64e1ca193',${id},'Northbridge University','Bachelor of Arts','CA','{"year":2016,"month":9}','{"year":2020,"month":6}'),
      ('2b571321-46d0-4065-ad90-f7b64e1ca193',${id},'Westlake College','Master of Education','GB','{"year":2020,"month":10}','{"year":2022,"month":5}')`;
    await admin`insert into public.aet_core_applications(id,first_name,last_name,email,purpose,status,created_at,updated_at)
      values(${id},'Jordan','Lee','jordan@example.invalid','employment','submitted','2026-12-14',${version})`;
    await admin`insert into public.aet_core_educations(application_id,school_name,degree_obtained,country_of_study,study_start_date,study_end_date,ai_output)
      values(${id},'Lakeside Institute','Diploma','FR','{"year":2019}','{}','{"text":"not in this section"}')`;
    await admin`insert into public.aet_core_payments(id,application_id,payment_id,due_amount,payment_status,paid_at,notes)
      values('attempt-1',${id},'ref-1',79,'paid','2026-12-16 17:00Z','private payment note'),
        ('attempt-2',${id},null,95,'pending',null,null),('standalone',null,'unlinked',10,'paid',now(),null)`;
    await admin`insert into public.fce_external_orders values(${id},'Alex','J.','Rivera','Translation',125,'Boston',
      '2026-12-12 20:15Z','Collect the original at the Boston office.','processing','completed','2026-12-12',${version})`;
    [formal, preeval, external] = await rows();
  }, 60000);
  afterAll(async () => {
    await runtime?.end();
    await admin?.end();
    if (started) run('pg_ctl', ['-m', 'immediate', '-w', 'stop']);
    if (directory) rmSync(directory, { recursive: true, force: true });
  });

  it('loads four independent sections for distinct records with the same UUID', async () => {
    expect([formal.kind, preeval.kind, external.kind]).toEqual(['formal', 'preeval', 'external']);
    const sections: Record<string, Record<string, any>> = {};
    for (const row of [formal, preeval, external]) {
      sections[row.kind] = {};
      for (const tab of historySections) {
        if (row.kind === 'external' && tab === 'education') continue;
        const response = await read(row, tab);
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toContain('no-store');
        sections[row.kind][tab] = await response.json();
      }
    }
    const f = sections.formal;
    expect(formal.name).toBe('Ms. Maya Chen');
    expect(JSON.stringify(formal)).not.toMatch(/Harbor|Beacon|receipt|Graduate admission|internal-only/);
    expect(f.overview).toMatchObject({
      name: 'Harbor Education Group',
      phone: '617-555-0128',
      fax: '617-555-0143',
      street_address2: 'Suite 210',
      country: 'US',
    });
    expect(Date.parse(f.overview.submitted_at)).toEqual(Date.parse('2026-12-16T16:30Z'));
    expect(Object.keys(f.education)).toEqual(['educations']);
    expect(f.education.educations).toHaveLength(2);
    expect(f.education.educations[1]).toMatchObject({
      id: expect.any(String),
      school_name: 'Westlake College',
      study_start_date: { month: 10, year: 2020 },
    });
    expect(f.service.details.totalValue).toBe('$347.00');
    for (const value of [
      'Other',
      'Graduate admission',
      '5 Business Days',
      'Second Degree',
      'Priority Mail',
      'Extra Hard Copy',
      '2 ×',
    ])
      expect(JSON.stringify(f.service)).toContain(value);
    expect(f.payment).toEqual({ payment_id: 'Transfer receipt 2148', paid_at: formal.paid_at });
    expect(JSON.stringify(sections)).not.toMatch(
      /date_of_birth|current_step|ai_output|internal-only|service_type|private payment note|standalone|unlinked/,
    );
    expect(sections.preeval.education.educations.map((e: { school_name: string }) => e.school_name)).toEqual([
      'Lakeside Institute',
    ]);
    expect(sections.preeval.payment.payments.map((p: { payment_id: string }) => p.payment_id)).toEqual([
      'ref-1',
      null,
    ]);
    expect(sections.external.overview).toMatchObject({
      middle_name: 'J.',
      notes: expect.stringContaining('Boston'),
    });
    expect(sections.external.overview).not.toHaveProperty('email');
    expect(Date.parse(sections.external.payment.paid_at)).toEqual(Date.parse('2026-12-12T20:15Z'));
    expect((await read(external, 'education')).status).toBe(400);
  });

  describe('historical formal attachments', () => {
    const folder = '/WebsitesDev/Boston/Maya Chen - ' + id;
    const file = {
      '.tag': 'file',
      id: 'id:first',
      name: 'Academic Transcript.pdf',
      size: 1512300,
      server_modified: '2026-12-18T18:14:00Z',
      path_display: folder + '/Academic Transcript.pdf',
    };
    const docs = (params: Record<string, string> = {}, kind = 'formal') => {
      const query = new URLSearchParams({
        source: 'history',
        office: 'Boston',
        updated_at: formal.updated_at,
        ...params,
      });
      return documents(new Request('https://test.invalid/documents?' + query), {
        params: Promise.resolve({ kind, id }),
      });
    };
    beforeAll(() => {
      vi.stubEnv('DROPBOX_DOCUMENTS_ENABLED', 'true');
      for (const key of ['KEY', 'SECRET', 'REFRESH_TOKEN', 'NAMESPACE_ID']) {
        vi.stubEnv('DROPBOX_AET_App_East_' + key, 'fixture-' + key);
        vi.stubEnv('DROPBOX_AET_App_' + key, 'fixture-' + key);
      }
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url !== 'https://api.dropbox.com/oauth2/token') throw new Error('Unexpected network request');
          return Response.json({ access_token: 'stub', expires_in: 3600 });
        }),
      );
    });
    afterAll(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it('lists one page on demand and resolves the renamed File ID only when clicked', async () => {
      expect(files.list).not.toHaveBeenCalled();
      files.list.mockResolvedValueOnce({
        result: { entries: [file, { '.tag': 'folder' }], has_more: true, cursor: 'provider-only' },
      });
      const response = await docs();
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toContain('no-store');
      const page = await response.json();
      expect(files.list).toHaveBeenCalledExactlyOnceWith({ path: folder, limit: 100 });
      expect(files.metadata).not.toHaveBeenCalled();
      expect(page.files).toHaveLength(1);
      expect(page.files[0]).toMatchObject({
        id: file.id,
        name: file.name,
        uploadedAt: file.server_modified,
        size: file.size,
      });
      expect(JSON.stringify(page)).not.toMatch(
        /WebsitesDev|Maya Chen|provider-only|pathDisplay|fixture-SECRET/,
      );
      files.more.mockResolvedValueOnce({ result: { entries: [], has_more: false } });
      expect(await (await docs({ cursor: page.nextCursor })).json()).toEqual({ files: [], nextCursor: null });
      expect(files.more).toHaveBeenCalledExactlyOnceWith({ cursor: 'provider-only' });
      const preview = page.files[0].preview;
      files.metadata.mockResolvedValueOnce({
        result: { ...file, path_display: folder + '/Transcript #2.pdf' },
      });
      const click = await docs({ preview });
      expect(files.metadata).toHaveBeenCalledExactlyOnceWith({ path: file.id });
      expect(click.status).toBe(302);
      expect(click.headers.get('location')).toBe(
        'https://www.dropbox.com/preview/WebsitesDev/Boston/Maya%20Chen%20-%20' +
          id +
          '/Transcript%20%232.pdf',
      );
      expect(click.headers.get('referrer-policy')).toBe('no-referrer');
      expect(files.list).toHaveBeenCalledTimes(1);
    });

    it('withholds moved, missing, mismatched or unlisted files and rechecks membership before preview', async () => {
      files.list.mockResolvedValueOnce({ result: { entries: [file], has_more: false } });
      const { preview } = (await (await docs()).json()).files[0];
      files.metadata.mockClear();
      const invalid: Record<string, string>[] = [
        { preview: file.id },
        { preview, cursor: 'invalid' },
        { path: folder },
        { file_id: file.id },
        { source: 'live' },
        { source: 'preview' },
      ];
      for (const params of invalid) {
        expect((await docs(params)).status).toBe(400);
      }
      expect((await docs({}, 'external')).status).toBe(400);
      expect((await docs({}, 'preeval')).status).toBe(409);
      expect((await docs({ office: 'Miami' })).status).toBe(403);
      expect((await docs({ updated_at: '2025-01-01T00:00:00Z' })).status).toBe(409);
      await admin`update aet_private.staff_accounts set active=false`;
      try {
        expect((await docs({ preview })).status).toBe(403);
        expect((await docs()).status).toBe(403);
      } finally {
        await admin`update aet_private.staff_accounts set active=true`;
      }
      expect(files.metadata).not.toHaveBeenCalled();
      for (const result of [
        { ...file, id: 'id:another' },
        { ...file, path_display: folder + ' copy/Other.pdf' },
        { '.tag': 'folder' },
      ]) {
        files.metadata.mockResolvedValueOnce({ result });
        const rejected = await docs({ preview });
        expect(rejected.status).toBe(404);
        expect(rejected.headers.has('location')).toBe(false);
      }
      files.metadata.mockRejectedValueOnce({ error: { error_summary: 'path/not_found/...' } });
      expect((await docs({ preview })).status).toBe(404);
    });

    it('binds the preview to staff and folder even when two users have the same office', async () => {
      const previous = fixture.staff.id;
      const other = '322f7b8a-664a-40d4-b2fa-0b51217a286c';
      files.list.mockResolvedValueOnce({ result: { entries: [file], has_more: false } });
      const { preview } = (await (await docs()).json()).files[0];
      files.metadata.mockClear();
      await admin`insert into aet_private.staff_accounts values (${other},array['Boston'],true,false)`;
      try {
        fixture.staff.id = other;
        expect((await docs({ preview })).status).toBe(403);
        fixture.staff.id = previous;
        await admin`update public.fce_applications set first_name='Other' where id=${id}`;
        expect((await docs({ preview })).status).toBe(403);
      } finally {
        fixture.staff.id = previous;
        await admin`delete from aet_private.staff_accounts where auth_user_id=${other}`;
        await admin`update public.fce_applications set first_name='Maya' where id=${id}`;
      }
      expect(files.metadata).not.toHaveBeenCalled();
    });

    it('leaves the live and current readers alone when the history reader is disabled', async () => {
      files.list.mockClear();
      fixture.production = false;
      try {
        expect((await docs()).status).toBe(404);
      } finally {
        fixture.production = true;
      }
      expect(files.list).not.toHaveBeenCalled();
    });

    it('distinguishes empty folders, storage failure, missing office and current-service collisions', async () => {
      files.list.mockRejectedValueOnce({ error: { error_summary: 'path/not_found/...' } });
      expect(await (await docs()).json()).toEqual({ files: [], nextCursor: null });
      files.list.mockRejectedValueOnce(new Error('private provider error'));
      const failed = await docs();
      expect(failed.status).toBe(503);
      expect(await failed.json()).toEqual({ error: 'documents_unavailable' });
      files.list.mockClear();
      try {
        await admin`update public.fce_applications set office=null where id=${id}`;
        expect((await docs({ office: '' })).status).toBe(422);
        await admin`insert into aet.aet_core_applications values(${id},'evaluation')`;
        expect((await docs()).status).toBe(403);
      } finally {
        await admin`delete from aet.aet_core_applications where id=${id}`;
        await admin`update public.fce_applications set office='Boston' where id=${id}`;
      }
      expect(files.list).not.toHaveBeenCalled();
    });

    it('opens a historical pre-evaluation in its original email folder and rechecks the file on click', async () => {
      const path = '/Team Files/WebsitesDev/Miami/Jordan Lee - jordan@example.invalid';
      const historical = { ...file, path_display: path + '/' + file.name };
      files.list.mockRejectedValueOnce({ error: { error_summary: 'path/not_found/...' } });
      files.list.mockResolvedValueOnce({ result: { entries: [historical], has_more: false } });
      const list = await docs({ office: '' }, 'preeval');
      expect(list.status).toBe(200);
      const page = await list.json();
      expect(page.files[0].uploadedAt).toBe(file.server_modified);
      expect(JSON.stringify(page)).not.toContain('jordan@example.invalid');
      const preview = page.files[0].preview;
      files.metadata.mockResolvedValueOnce({ result: historical });
      expect((await docs({ office: '', preview }, 'preeval')).status).toBe(302);
      files.metadata.mockResolvedValueOnce({ result: file });
      expect((await docs({ office: '', preview }, 'preeval')).status).toBe(404);
    });
  });

  it('rejects wrong source, office, stale version, unknown fields and revoked access', async () => {
    const invalid: Record<string, string>[] = [
      { source: 'current' },
      { kind: 'payment' },
      { section: 'documents' },
      { employee: fixture.staff.id },
      { id: 'bad' },
    ];
    for (const params of invalid) expect((await read(formal, 'overview', params)).status).toBe(400);
    expect((await read(formal, 'overview', { office: 'Miami' })).status).toBe(403);
    expect((await read(formal, 'service', { updated_at: '2026-12-20T00:00:00Z' })).status).toBe(409);
    expect((await read(formal, 'overview', { office: '' })).status).toBe(409);
    await admin`update aet_private.staff_accounts set include_unassigned=false, offices=array['Miami']`;
    try {
      for (const row of [formal, preeval, external]) expect((await read(row, 'overview')).status).toBe(403);
      await admin`update aet_private.staff_accounts set active=false,offices=array['Boston']`;
      expect((await read(formal, 'payment')).status).toBe(403);
    } finally {
      await admin`update aet_private.staff_accounts set active=true,offices=array['Boston'],include_unassigned=true`;
    }
    fixture.production = false;
    try {
      expect((await read(formal, 'overview')).status).toBe(404);
    } finally {
      fixture.production = true;
    }
  });

  it('honors current record precedence only for the matching kind', async () => {
    try {
      for (const [service, hidden, visible] of [
        ['evaluation', formal, preeval],
        ['pre-evaluation', preeval, formal],
      ] as const) {
        await admin`insert into aet.aet_core_applications values(${id},${service}) on conflict(id) do update set primary_service=excluded.primary_service`;
        expect((await read(hidden, 'overview')).status).toBe(403);
        expect((await read(visible, 'overview')).status).toBe(200);
        expect((await read(external, 'overview')).status).toBe(200);
      }
    } finally {
      await admin`delete from aet.aet_core_applications where id=${id}`;
    }
  });

  it('rejects stale details after a save and reads a new amount without repricing', async () => {
    await admin`update public.fce_applications set due_amount=0,updated_at=updated_at+interval '1 second' where id=${id}`;
    expect((await read(formal, 'service')).status).toBe(409);
    const [current] = await rows();
    expect((await (await read(current, 'service')).json()).details.totalValue).toBe('$0.00');
    expect((await read(current, 'payment')).status).toBe(200);
  });

  it('grants only the runtime function and handles a missing rollout', async () => {
    const [rights] =
      await runtime`select has_table_privilege(current_user,'public.fce_applications','SELECT') as direct,
      has_function_privilege('anon','aet.crm_history_section(uuid,text,uuid,text,text,timestamptz)','EXECUTE') as anonymous,
      has_function_privilege('authenticated','aet.crm_history_section(uuid,text,uuid,text,text,timestamptz)','EXECUTE') as customer`;
    expect(rights).toMatchObject({ direct: false, anonymous: false, customer: false });
    await admin.unsafe(
      'alter function aet.crm_history_section(uuid,text,uuid,text,text,timestamptz) rename to fixture_unavailable',
    );
    try {
      expect(await (await read(external, 'overview')).json()).toEqual({ error: 'history_unavailable' });
      const query = new URLSearchParams({
        source: 'history',
        office: 'Boston',
        updated_at: formal.updated_at,
      });
      const unavailable = await documents(new Request('https://test.invalid/documents?' + query), {
        params: Promise.resolve({ kind: 'formal', id }),
      });
      expect(unavailable.status).toBe(503);
      expect(await unavailable.json()).toEqual({ error: 'history_unavailable' });
    } finally {
      await admin.unsafe(
        'alter function aet.fixture_unavailable(uuid,text,uuid,text,text,timestamptz) rename to crm_history_section',
      );
    }
  });
});
