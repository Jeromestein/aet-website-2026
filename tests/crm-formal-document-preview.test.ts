import { beforeEach, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/preeval/domain';
import { GET, POST } from '@/app/api/evaluation/[...path]/route';

const mocks = vi.hoisted(() => ({ staff: vi.fn(), query: vi.fn(), metadata: vi.fn(), sync: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/application-release', () => ({ applicationUnavailableResponse: () => null }));
vi.mock('@/lib/preeval/config', () => ({ configuration: () => ({origin:'http://localhost'}) }));
vi.mock('@/lib/dropbox/formal-documents', () => ({ synchronizeFormalDocuments: mocks.sync }));
vi.mock('@/lib/preeval/db', () => ({ db: () => mocks.query }));
vi.mock('@/lib/evaluation-application/service', () => ({ staffAccess: mocks.staff, access: mocks.staff, application: async () => ({}) }));
vi.mock('@/lib/application-core/formal-store', () => ({
  formalCore: () => true, formalFiles: () => 'files', formalRows: () => 'applications',
}));
vi.mock('@/lib/application-core/documents', () => ({ coreFileMetadata: mocks.metadata, downloadIndexedBytes: async () => Buffer.from('synthetic') }));
vi.mock('@/lib/dropbox/server', () => ({ requireEnabled: () => {} }));

const application = '11111111-1111-4111-8111-111111111111';
const document = '22222222-2222-4222-8222-222222222222';
function getDetails(query = '') {
  const path = ['applications', application, 'admin', 'documents', document];
  return GET(new Request('http://localhost/api/evaluation/' + path.join('/') + query), { params: Promise.resolve({ path }) });
}
function refresh(origin = 'http://localhost') {
  const path = ['applications', application, 'admin', 'documents'];
  return POST(new Request('http://localhost/api/evaluation/' + path.join('/'), {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{}',
  }), { params: Promise.resolve({ path }) });
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.staff.mockResolvedValue({admin: true});
  mocks.query.mockImplementation(() => []);
});

it.each([
  ['degree.PDF', null, 'application/pdf'],
  ['degree.pdf', 'null', 'application/pdf'],
  ['scan.jpg', 'application/octet-stream', 'image/jpeg'],
  ['report', 'application/pdf', 'application/pdf'],
  ['other.html', 'text/html', 'application/octet-stream'],
])('downloads %s as a typed attachment', async (name, mime_type, expected) => {
  const path = ['applications', application, 'files', document];
  mocks.query.mockImplementation((parts: TemplateStringsArray) =>
    parts.join('').includes("and state='ready'") ? [{name, mime_type, kind:'document'}] : []);
  const response = await GET(new Request('http://localhost/api/evaluation/' + path.join('/')), { params: Promise.resolve({ path }) });
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe(expected);
  expect(response.headers.get('Content-Disposition')).toContain('attachment');
  expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(await response.text()).toBe('synthetic');
});

it('returns the current Dropbox path and provider timestamp for the authorized file', async () => {
  const file = {id: document, storage_file_id: 'id:stable'};
  mocks.query.mockImplementation((parts: TemplateStringsArray, ...values: unknown[]) => {
    if (!parts.join('').includes("kind='document' and state='ready'")) return [];
    expect(values.slice(-2)).toEqual([application, document]);
    return [file];
  });
  mocks.metadata.mockResolvedValue({'.tag': 'file', path_display: '/Moved/Transcripts #2.pdf', server_modified: '2026-11-20T16:46:00Z'});
  const result = await getDetails();
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({previewUrl: 'https://www.dropbox.com/preview/Moved/Transcripts%20%232.pdf', uploadedAt: '2026-11-20T16:46:00Z'});
  expect(mocks.staff).toHaveBeenCalledWith(application);
  expect(mocks.metadata).toHaveBeenCalledWith(file);
});

it('requires staff office access before reading a file', async () => {
  mocks.staff.mockRejectedValue(new AppError('access_denied',403));
  expect((await getDetails()).status).toBe(403);
  expect(mocks.query).not.toHaveBeenCalled();
  expect(mocks.metadata).not.toHaveBeenCalled();
});

it('checks origin and office access before syncing and reports whether CRM needs a reload', async () => {
  expect((await refresh('https://elsewhere.example')).status).toBe(403);
  expect(mocks.staff).not.toHaveBeenCalled();
  mocks.staff.mockRejectedValueOnce(new AppError('access_denied',403));
  expect((await refresh()).status).toBe(403);
  expect(mocks.sync).not.toHaveBeenCalled();
  mocks.sync.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  expect(await (await refresh()).json()).toEqual({ok:true,changed:false});
  expect(await (await refresh()).json()).toEqual({ok:true,changed:true});
  expect(mocks.sync).toHaveBeenCalledWith(application);
});

it('does not resolve metadata for an unrelated or unavailable document', async () => {
  expect((await getDetails()).status).toBe(404);
  expect(mocks.metadata).not.toHaveBeenCalled();
});

it('redirects only the explicit open link to the current Dropbox path', async () => {
  mocks.query.mockImplementation((parts: TemplateStringsArray) =>
    parts.join('').includes("kind='document'") ? [{id: document, storage_file_id:'id:stable'}] : []);
  mocks.metadata.mockResolvedValue({'.tag':'file', path_display:'/Moved/Name #2.pdf'});
  const result = await getDetails('?open=1');
  expect(result.status).toBe(302);
  expect(result.headers.get('location')).toBe('https://www.dropbox.com/preview/Moved/Name%20%232.pdf');
  expect(result.headers.get('cache-control')).toContain('no-store');
  expect(mocks.metadata).toHaveBeenCalledTimes(1);
});
