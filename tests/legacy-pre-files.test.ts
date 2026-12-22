import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/customer-status/legacy-files/route';
import { legacyFileAccess } from '@/lib/customer-status/legacy-pre-files';
import { unseal } from '@/lib/dropbox/server';
import { initialStorage } from '@/lib/dropbox/paths';

const mocks = vi.hoisted(() => ({
  production: vi.fn(),
  read: vi.fn(),
  list: vi.fn(),
  download: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/application-release', () => ({ applicationUnavailableResponse: () => null }));
vi.mock('@/lib/preeval/production', () => ({ productionMode: mocks.production }));
vi.mock('@/lib/customer-status/legacy-read', () => ({ readLegacyRows: mocks.read }));
vi.mock('@/lib/dropbox/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/dropbox/server')>()),
  listFiles: mocks.list,
  readDocument: mocks.download,
}));

const id = 'ab938630-34fd-4707-aecb-ec8351c7f353';
const row = {
  id,
  created_at: '2026-01-01T00:00:00Z',
  first_name: 'Alex',
  last_name: 'Lee',
  email: 'alex@example.invalid',
};
let token: string;
function request(overrides = {}, origin = 'https://example.org') {
  return POST(
    new Request('https://example.org/api/customer-status/legacy-files', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ applicationId: id, token, ...overrides }),
    }),
  );
}

describe('Historical pre-evaluation documents', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.production.mockReturnValue(true);
    vi.stubEnv('DROPBOX_DOCUMENTS_ENABLED', 'true');
    for (const key of ['KEY', 'SECRET', 'REFRESH_TOKEN', 'NAMESPACE_ID'])
      vi.stubEnv('DROPBOX_AET_App_' + key, 'test');
    token = legacyFileAccess(row)!;
    mocks.read.mockResolvedValue([{ id }]);
    mocks.list.mockResolvedValue({
      files: [{ id: 'file', name: 'Diploma.pdf', pathDisplay: 'private' }],
      nextCursor: null,
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('restricts reads to a matching application and never authorizes upload or exposes paths', async () => {
    expect(token).toBeTruthy();
    expect(() => unseal(token, 'access')).toThrow();
    const response = await request();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      files: [{ id: 'file', name: 'Diploma.pdf' }],
      nextCursor: null,
      idOnly: false,
    });
    expect(mocks.list.mock.calls[0][0]).toMatchObject({
      id,
      office: 'Miami',
      canUpload: false,
      legacyPreEvaluation: true,
      legacyFolderKey: row.email,
    });
    expect(initialStorage(mocks.list.mock.calls[0][0]).reads.map((folder) => folder.path)).toEqual([
      '/Team Files/WebsitesDev/Miami/Alex Lee - ' + id,
      '/Team Files/WebsitesDev/Miami/Alex Lee - ' + row.email,
    ]);
    mocks.download.mockResolvedValue(Buffer.from('test'));
    const file = await request({ fileId: 'file' });
    expect(file.headers.get('content-disposition')).toBe('attachment');
    expect(await file.text()).toBe('test');
    expect(mocks.download).toHaveBeenCalledWith(expect.objectContaining({ id, canUpload: false }), 'file');
  });

  it('never exposes a shared email folder, even for a direct file request', async () => {
    mocks.read.mockResolvedValueOnce([{ id }, { id: 'other' }]).mockRejectedValueOnce(new Error('unavailable'));
    expect(await (await request()).json()).toMatchObject({ idOnly: true });
    expect(mocks.list.mock.calls[0][0]).not.toHaveProperty('legacyFolderKey');
    mocks.download.mockResolvedValue(Buffer.from('test'));
    await request({ fileId: 'file' });
    expect(mocks.download.mock.calls[0][0]).not.toHaveProperty('legacyFolderKey');
  });

  it('only allows the ID folder when the email matches a different record or no record', async () => {
    mocks.read.mockResolvedValueOnce([{ id: 'another' }]).mockResolvedValueOnce([]);
    for (let i = 0; i < 2; i++) {
      expect(await (await request()).json()).toMatchObject({ idOnly: true });
      expect(initialStorage(mocks.list.mock.calls[i][0]).reads).toEqual([
        { office: 'Miami', path: '/Team Files/WebsitesDev/Miami/Alex Lee - ' + id },
      ]);
    }
  });

  it('rejects unauthorized access before querying storage', async () => {
    expect((await request({}, 'https://other.example.org')).status).toBe(403);
    expect((await request({ token: 'bad' })).status).toBe(401);
    expect((await request({ applicationId: '11111111-1111-4111-8111-111111111111' })).status).toBe(403);
    mocks.production.mockReturnValue(false);
    expect((await request()).status).toBe(404);
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
  });
});
