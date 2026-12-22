import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/staff/session', () => ({ requireStaff: vi.fn(), requireStaffApplication: vi.fn() }));
const current = vi.hoisted(() => ({ load: vi.fn(), preview: vi.fn() }));
vi.mock('@/lib/crm/live-db', () => ({
  liveEnabled: vi.fn(() => true),
  liveDb: () => ({ begin: (_: string, read: () => unknown) => read() }),
}));
vi.mock('@/lib/crm/local-current', () => ({ localLive: () => true, localCurrent: current.load }));
vi.mock('@/lib/crm/document-preview', () => ({ staffDocumentPreview: current.preview }));
vi.mock('@/lib/crm/live-server', () => ({ liveDocumentIdentity: vi.fn() }));
vi.mock('@/lib/application/intake-server', () => ({ readIntake: vi.fn(), requireIntakePreview: vi.fn() }));
vi.mock('@/lib/customer-status/model', () => ({ projectIntakeStatus: vi.fn(value => value) }));
vi.mock('@/lib/dropbox/server', () => ({ requireEnabled: vi.fn(), listFiles: vi.fn(), accountConfig: vi.fn(() => ({})), folderPath: vi.fn() }));
import { requireStaff, requireStaffApplication } from '@/lib/staff/session';
import { liveDocumentIdentity } from '@/lib/crm/live-server';
import { readIntake } from '@/lib/application/intake-server';
import { listFiles } from '@/lib/dropbox/server';
import { AppError } from '@/lib/preeval/domain';
import { staffDocuments } from '@/lib/crm/documents-server';
import { GET } from '@/app/api/staff-records/[kind]/[id]/documents/route';
const id = '11111111-1111-4111-8111-111111111111';
const staff = { id: 'staff', email: 'staff@example.com', role: 'admin', staffRole: 'staff', offices: ['San Francisco'], include_unassigned: false } as const;
const row = { id, first_name: 'Test', middle_name: 'Middle', last_name: 'Person', office: 'San Francisco', email: 'Original@Example.com', submitted_at: '2026-10-20T00:00:00Z', created_at: '2026-10-20T00:00:00Z' };
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireStaff).mockResolvedValue(staff as any);
  vi.mocked(requireStaffApplication).mockResolvedValue(staff as any);
  vi.mocked(liveDocumentIdentity).mockResolvedValue(row as any);
  vi.mocked(listFiles).mockResolvedValue({ files: [], nextCursor: null });
});
describe('staff document boundaries', () => {
  it('uses authorized stored identity and forwards the folder-bound pagination cursor', async () => {
    await staffDocuments('formal', id, 'live', 'sealed-cursor');
    expect(liveDocumentIdentity).toHaveBeenCalledWith('formal', id, staff);
    expect(listFiles).toHaveBeenCalledWith({ id, kind: 'evaluation', legacyFormal: true, office: 'San Francisco', fullName: 'Test Middle Person', folderKey: id, submittedAt: row.submitted_at, canUpload: false }, 'sealed-cursor');
  });
  it('never contacts Dropbox for an unauthenticated or office-denied request', async () => {
    vi.mocked(requireStaff).mockRejectedValueOnce(new AppError('access_denied', 401));
    await expect(staffDocuments('formal', id, 'live')).rejects.toMatchObject({status: 401});
    vi.mocked(liveDocumentIdentity).mockRejectedValueOnce(new AppError('access_denied', 403));
    await expect(staffDocuments('formal', id, 'live')).rejects.toMatchObject({status: 403});
    expect(listFiles).not.toHaveBeenCalled();
  });
  it('denies other staff before consulting preview storage', async () => {
    await expect(staffDocuments('formal', id, 'preview')).rejects.toMatchObject({status: 403});
    expect(requireStaffApplication).not.toHaveBeenCalled();
    expect(readIntake).not.toHaveBeenCalled();
    expect(listFiles).not.toHaveBeenCalled();
  });
  it('keeps new preview intake on the indexed path without looking up live records', async () => {
    const tech = {...staff, email: 'tech@meiyugroup.org', offices: ['Miami']};
    vi.mocked(requireStaff).mockResolvedValueOnce(tech);
    vi.mocked(readIntake).mockResolvedValue({ id, office: 'Miami', submitted: row.submitted_at, evaluee: { first: 'Test', middle: '', last: 'Preview' } } as any);
    await staffDocuments('formal', id, 'preview');
    expect(requireStaffApplication).toHaveBeenCalledWith('formal', id, tech);
    expect(liveDocumentIdentity).not.toHaveBeenCalled();
    expect(vi.mocked(listFiles).mock.calls[0][0].legacyFormal).toBeUndefined();
    expect(listFiles).toHaveBeenCalledWith(expect.objectContaining({ folderKey: id, office: 'Miami', fullName: 'Test Preview', canUpload: false }), undefined);
  });
  it('does not fall back to live when preview permission is denied', async () => {
    vi.mocked(requireStaff).mockResolvedValueOnce({...staff, email: 'tech@meiyugroup.org', offices: [...staff.offices]});
    vi.mocked(requireStaffApplication).mockRejectedValueOnce(new AppError('access_denied', 403));
    await expect(staffDocuments('formal', id, 'preview')).rejects.toMatchObject({status: 403});
    expect(readIntake).not.toHaveBeenCalled(); expect(liveDocumentIdentity).not.toHaveBeenCalled(); expect(listFiles).not.toHaveBeenCalled();
  });
  it('authorizes preliminary records before using their historical Miami/email folder', async () => {
    await staffDocuments('preeval', id, 'live');
    expect(liveDocumentIdentity).toHaveBeenCalledWith('preeval', id, staff);
    expect(listFiles).toHaveBeenCalledWith(expect.objectContaining({ kind: 'pre-evaluation', office: 'Miami', folderKey: id, legacyFolderKey: 'Original@Example.com' }), undefined);
  });
  it('does not look up a shared email folder when the identity is ambiguous', async () => {
    vi.mocked(liveDocumentIdentity).mockResolvedValueOnce({ ...row, email: null });
    await staffDocuments('preeval', id, 'live');
    const context = vi.mocked(listFiles).mock.calls[0][0];
    expect(context.legacyPreEvaluation).toBe(true);
    expect(context.legacyFolderKey).toBeUndefined();
    expect(context.folderKey).toBe(id);
  });
  it('resolves only an indexed ready file on the authorized current application', async () => {
    const file = '22222222-2222-4222-8222-222222222222';
    const stored = { storage_location: 'AET_App', storage_file_id: 'id:sample' };
    const detail = { preview_files: { [file]: stored } };
    const read = () => GET(new Request(`http://localhost/documents?source=current&file=${file}`),
      { params: Promise.resolve({ kind: 'preeval', id }) });
    current.load.mockResolvedValueOnce(null).mockResolvedValueOnce({ summary: { files: [] }, detail });
    expect((await read()).status).toBe(404);
    expect((await read()).status).toBe(404);
    expect(current.preview).not.toHaveBeenCalled();
    current.load.mockResolvedValueOnce({ summary: { files: [{ id: file }] }, detail });
    current.preview.mockResolvedValueOnce({ previewUrl: 'https://www.dropbox.com/preview/test.pdf' });
    const response = await read();
    expect(current.load).toHaveBeenCalledWith(undefined, staff, id, 'preeval');
    expect(current.preview).toHaveBeenCalledWith(stored, true);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://www.dropbox.com/preview/test.pdf');
  });
  it('rejects client-supplied office/path and an invalid source', async () => {
    for (const query of ['office=Miami', 'path=/other', 'source=other']) {
      const response = await GET(new Request(`http://localhost/api/staff-documents/formal/${id}?${query}`), { params: Promise.resolve({ kind: 'formal', id }) });
      expect(response.status).toBe(400);
    }
    expect(listFiles).not.toHaveBeenCalled();
  });
  it('returns no-store metadata and redacts provider errors', async () => {
    vi.mocked(listFiles).mockRejectedValueOnce(new Error('secret provider details'));
    const response = await GET(new Request(`http://localhost/api/staff-documents/formal/${id}`), { params: Promise.resolve({ kind: 'formal', id }) });
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.text()).not.toContain('secret');
  });
});
