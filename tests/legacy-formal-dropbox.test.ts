import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { historicalDocumentPreview, staffDocuments } from '@/lib/crm/documents-server';
import { withDocuments } from '@/lib/customer-status/documents';
import { projectStatus } from '@/lib/customer-status/model';
import { contextFor } from '@/lib/dropbox/application';
import { archiveRoot } from '@/lib/dropbox/paths';
import { CHUNK_SIZE } from '@/lib/dropbox/shared';
import {
  continueUpload, dropboxHash, listFiles, startUpload, unseal, uploadSmall, type ApplicationContext,
} from '@/lib/dropbox/server';

const mock = vi.hoisted(() => ({
  list: vi.fn(), more: vi.fn(), metadata: vi.fn(), upload: vi.fn(), finish: vi.fn(),
  history: vi.fn(), allowed: vi.fn(), copy: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/preeval/production', () => ({ productionMode: () => true }));
vi.mock('@/lib/preeval/db', () => ({ db: () => mock.history }));
vi.mock('@/lib/staff/session', () => ({
  requireStaff: async () => ({ id: 'staff' }), canAccessOffice: mock.allowed,
}));
vi.mock('dropbox', () => ({
  Dropbox: class {
    filesListFolder = mock.list;
    filesListFolderContinue = mock.more;
    filesGetMetadata = mock.metadata;
    filesUpload = mock.upload;
    filesCopyV2 = mock.copy;
    filesUploadSessionStart = async () => ({ result: { session_id: 'fixture' } });
    filesUploadSessionAppendV2 = async () => ({});
    filesUploadSessionFinish = mock.finish;
  },
}));

const id = '11111111-1111-4111-8111-111111111111';
const row = {
  id, first_name: 'Ana  Maria', last_name: 'Chen  ', office: 'Boston',
  submitted_at: '2026-12-01T00:00:00Z', status: 'processing', payment_status: 'paid',
};
const source = { office: row.office, updated_at: row.submitted_at };
const original = '/WebsitesDev/Boston/Ana  Maria Chen   - ' + id;
const alternate = '/WebsitesDev/Boston/Ana  Maria Chen - ' + id;
const missing = { error: { error_summary: 'path/not_found/...' } };
const file = {
  '.tag': 'file', id: 'id:doc', name: 'degree.pdf', size: 10,
  path_display: alternate + '/degree.pdf', server_modified: row.submitted_at,
};

function statusContext() {
  const { documents } = withDocuments(projectStatus(row));
  if (documents?.state !== 'ready') throw new Error('Status did not authorize documents');
  return unseal<ApplicationContext>(documents.token, 'access').data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('DROPBOX_DOCUMENTS_ENABLED', 'true');
  for (const key of ['KEY', 'SECRET', 'REFRESH_TOKEN', 'NAMESPACE_ID']) {
    vi.stubEnv('DROPBOX_AET_App_' + key, 'fixture');
    vi.stubEnv('DROPBOX_AET_App_East_' + key, 'fixture');
  }
  vi.stubGlobal('fetch', async (url: string) => {
    if (url !== 'https://api.dropbox.com/oauth2/token') throw new Error('Unexpected network request');
    return Response.json({ access_token: 'stub', expires_in: 3600 });
  });
  mock.allowed.mockReturnValue(true);
  mock.history.mockResolvedValue([{ detail: row }]);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('historical formal Dropbox folders with trailing name spaces', () => {
  it('keeps the exact original folder even when empty and uploads to it', async () => {
    const context = statusContext();
    expect(context).toMatchObject({ legacyFormal: true, canUpload: true, fullName: 'Ana  Maria Chen  ' });
    mock.list.mockResolvedValueOnce({ result: { entries: [], has_more: false } });
    expect(await listFiles(context)).toEqual({ files: [], nextCursor: null });
    expect(mock.list).toHaveBeenCalledExactlyOnceWith({ path: original, limit: 100 });
    mock.metadata.mockResolvedValueOnce({ result: { '.tag': 'folder' } });
    mock.upload.mockResolvedValueOnce({ result: { ...file, path_display: original + '/' + file.name } });
    await uploadSmall(context, new File(['%PDF-1.7'], file.name, { type: 'application/pdf' }));
    expect(mock.metadata).toHaveBeenCalledExactlyOnceWith({ path: original });
    expect(mock.upload.mock.calls[0][0].path).toBe(original + '/' + file.name);
    expect(mock.history).not.toHaveBeenCalled();
  });

  it('stops after the two exact office paths when neither folder exists', async () => {
    mock.list.mockRejectedValue(missing);
    expect(await listFiles(statusContext())).toEqual({ files: [], nextCursor: null });
    expect(mock.list.mock.calls.map(([arg]) => arg.path)).toEqual([original, alternate]);
    expect(mock.metadata).not.toHaveBeenCalled();
    expect(mock.history).not.toHaveBeenCalled();
  });

  it('uses the same spelling for a Los Angeles upload and its archive copy', async () => {
    const context = contextFor({ ...row, office: 'Los Angeles' }, 'legacy-formal');
    const path = '/Team Files/WebsitesDev/Los Angeles/Ana  Maria Chen - ' + id + '/' + file.name;
    mock.metadata.mockRejectedValueOnce(missing);
    mock.upload.mockResolvedValueOnce({ result: { ...file, path_display: path } });
    const saved = await uploadSmall(context, new File(['%PDF-1.7'], file.name, { type: 'application/pdf' }));
    expect(saved.archive).toBe('saved');
    expect(mock.upload.mock.calls[0][0].path).toBe(path);
    expect(mock.copy.mock.calls[0][0].to_path).toBe(
      archiveRoot + '/2026/December/Ana  Maria Chen - ' + id + '/' + file.name,
    );
  });

  it('paginates the trimmed folder only after the original is missing', async () => {
    const context = statusContext();
    mock.list.mockRejectedValueOnce(missing).mockResolvedValueOnce({
      result: { entries: [file], has_more: true, cursor: 'next' },
    });
    mock.more.mockResolvedValueOnce({ result: { entries: [], has_more: false } });
    const page = await listFiles(context);
    expect(page.files[0].id).toBe(file.id);
    expect(mock.list.mock.calls.map(([arg]) => arg.path)).toEqual([original, alternate]);
    expect((await listFiles(context, page.nextCursor)).nextCursor).toBeNull();
    expect(mock.more).toHaveBeenCalledExactlyOnceWith({ cursor: 'next' });
    expect(mock.list).toHaveBeenCalledTimes(2);
  });

  it('keeps CRM preview bound to the authorized office and the folder that listed the file', async () => {
    mock.list.mockRejectedValueOnce(missing).mockResolvedValueOnce({ result: { entries: [file], has_more: false } });
    const page = await staffDocuments('formal', id, source);
    const preview = (page.files[0] as { preview: string }).preview;
    const open = () => historicalDocumentPreview('formal', id, source, preview);
    mock.metadata.mockResolvedValueOnce({ result: file });
    expect(await open()).toContain(encodeURIComponent('Ana  Maria Chen - ' + id));
    mock.metadata.mockResolvedValueOnce({ result: { ...file, path_display: original + '/' + file.name } });
    await expect(open()).rejects.toMatchObject({ code: 'document_unavailable' });
    mock.allowed.mockReturnValue(false);
    await expect(open()).rejects.toMatchObject({ code: 'access_denied' });
    expect(mock.metadata).toHaveBeenCalledTimes(2);
  });

  it('uses the same fallback for small uploads and chunked commits', async () => {
    const context = statusContext();
    mock.metadata.mockRejectedValue(missing);
    mock.upload.mockResolvedValueOnce({ result: file });
    await uploadSmall(context, new File(['%PDF-1.7'], file.name, { type: 'application/pdf' }));
    expect(mock.upload.mock.calls[0][0].path).toBe(file.path_display);
    const bytes = Buffer.alloc(CHUNK_SIZE + 1);
    bytes.write('%PDF-1.7');
    const contentHash = dropboxHash(bytes);
    const session = await startUpload(context, {
      fileName: file.name, fileSize: bytes.length, mime: 'application/pdf', contentHash,
    }, Date.now() + 60000);
    let uploadKey = session.uploadKey;
    for (const [chunkIndex, chunk] of [bytes.subarray(0, CHUNK_SIZE), bytes.subarray(CHUNK_SIZE)].entries()) {
      const next = await continueUpload(context, { action: 'append', uploadKey, chunkIndex, chunkData: chunk.toString('base64') });
      if (!('uploadKey' in next) || !next.uploadKey) throw new Error('Missing upload continuation');
      uploadKey = next.uploadKey;
    }
    mock.finish.mockResolvedValueOnce({ result: { ...file, size: bytes.length, content_hash: contentHash } });
    await continueUpload(context, { action: 'finish', uploadKey });
    expect(mock.finish.mock.calls[0][0].commit.path).toBe(file.path_display);
  });

  it('never retries a provider error as a missing folder', async () => {
    const denied = { error: { error_summary: 'path/no_permission/...' } };
    const context = statusContext();
    mock.list.mockRejectedValue(denied);
    await expect(listFiles(context)).rejects.toBe(denied);
    expect(mock.list).toHaveBeenCalledTimes(1);
    mock.metadata.mockRejectedValue(denied);
    await expect(uploadSmall(context, new File(['%PDF-1.7'], file.name))).rejects.toBe(denied);
    expect(mock.upload).not.toHaveBeenCalled();
  });

  it('keeps strict validation of unsafe names, current applications and pre-evaluations', () => {
    for (const last_name of ['  ', '.. ', 'Doe. ', 'A/B ', 'A\\B ', 'A\t ', 'A\n ']) {
      expect(() => contextFor({ ...row, first_name: null, last_name }, 'legacy-formal')).toThrow();
    }
    expect(() => contextFor(row, 'evaluation')).toThrow();
    expect(() => contextFor({ ...row, created_at: row.submitted_at }, 'pre-evaluation')).toThrow();
  });
});
