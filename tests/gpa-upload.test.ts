import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { POST } from '@/app/api/gpa-calculator/upload/route';
import { MAX_BYTES, MAX_FILES, selectTranscripts, transcriptTypes } from '@/lib/gpa/transcripts';

vi.mock('server-only', () => ({}));

describe('transcript selection', () => {
  it('keeps supported files and reports duplicates, mismatches, empty files and oversize files', () => {
    const first = new File(['a'], 'page.PDF');
    const second = new File(['b'], 'page-2.jpeg', { type: 'image/jpeg' });
    const { accepted, errors } = selectTranscripts([first], [
      first, new File(['a'], 'notes.txt'), new File(['b'], 'mismatch.jpg', { type: 'text/html' }),
      new File([], 'empty.png'), new File([new Uint8Array(MAX_BYTES + 1)], 'big.pdf'), second, second,
    ]);
    expect(accepted).toEqual([{ file: second, type: 'image/jpeg' }]);
    expect(errors.map(e => e.reason)).toEqual(['duplicate', 'unsupported', 'unsupported', 'empty', 'large', 'duplicate']);
  });

  it('applies the selection limit across batches and infers a missing MIME type', () => {
    const files = Array.from({ length: MAX_FILES + 1 }, (_, i) => new File(['x'], i + '.XLSX'));
    const { accepted, errors } = selectTranscripts(files.slice(0, 2), files.slice(2));
    expect(accepted).toHaveLength(MAX_FILES - 2);
    expect(accepted[0].type).toBe(transcriptTypes.xlsx);
    expect(errors[0].reason).toBe('limit');
  });
});

describe('GPA upload pilot', () => {
  const origin = 'http://localhost:3021';
  function upload(type: string, body: BodyInit, headers: Record<string, string> = {}) {
    return POST(new Request(origin + '/api/gpa-calculator/upload', {
      method: 'POST', headers: { origin, 'content-type': type, ...headers }, body,
    }));
  }
  beforeEach(() => {
    vi.stubEnv('APP_ORIGIN', origin);
    vi.stubEnv('APP_ENV', 'local');
    vi.stubEnv('VERCEL', undefined);
    vi.stubEnv('VERCEL_ENV', undefined);
    vi.stubEnv('APPLICATIONS_ENABLED', undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function mockProvider(result: unknown) {
    vi.stubEnv('GPA_AI_ENABLED', 'true');
    vi.stubEnv('OPENAI_API_KEY', 'test-only');
    const provider = vi.fn(async (_url: string, _init: RequestInit) => Response.json(result));
    vi.stubGlobal('fetch', provider);
    return provider;
  }

  const analyze = { 'x-gpa-action': 'extract' };
  const image = readFileSync('public/brand/aet-icon-48.png');
  const output = (result: unknown) => ({ status: 'completed', output: [
    { type: 'reasoning' },
    { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(result) }] },
  ] });

  it('applies only the matching printed interval and keeps the original score in the upload response', async () => {
    const course = { name: 'English', credits: '3', grade: '87', letter: null, evidence: null, review: false };
    const provider = mockProvider(output({ context: { country: 'US', institution: null, year: null,
      level: 'undergraduate', discipline: 'other', scale: '100', unit: 'semester' },
      complete: true, courses: [course], printedKey: ['90–100 A', '80–89 B'] }));
    const response = await upload(transcriptTypes.png, image, analyze);
    expect(await response.json()).toEqual({
      type: transcriptTypes.png, size: image.length, complete: true, creditUnit: 'us_semester_credit',
      courses: [{ ...course, letter: 'B', evidence: '80–89 B' }],
    });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('requires the AI action, valid content, allowed origin and configured pilot before sending anything', async () => {
    const provider = mockProvider({});
    await upload(transcriptTypes.png, image);
    await upload(transcriptTypes.png, 'not an image', analyze);
    await upload(transcriptTypes.png, image, { ...analyze, origin: 'https://example.org' });
    vi.stubEnv('GPA_AI_ENABLED', 'false');
    expect((await upload(transcriptTypes.png, image, analyze)).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });

  it('returns structured data and partial-read flags, without provider metadata', async () => {
    const courses = [{ name: 'English', credits: null, grade: 'B+', letter: null, evidence: null, review: true }];
    const provider = mockProvider({ ...output({ complete: false, courses }), id: 'private' });
    const result = await upload(transcriptTypes.png, image, analyze);
    expect(await result.json()).toEqual({ courses, complete: false, creditUnit: 'us_semester_credit', type: transcriptTypes.png, size: image.length });
    expect(result.headers.get('cache-control')).toContain('no-store');
    const body = JSON.parse(String(provider.mock.calls[0][1].body));
    expect(body).toMatchObject({ store: false, tools: [], text: { format: { strict: true, type: 'json_schema' } } });
    expect(body.input[0].content[0].image_url).toMatch(/^data:image\/png;base64,/);
  });

  it.each([
    [{ status: 'incomplete', output: [] }, 'incomplete'],
    [output({ complete: true, courses: [] }), 'unreadable'],
    [output({ complete: true, courses: [{ name: 'Not enough fields' }] }), 'failed'],
    [output({ complete: true, courses: [], studentId: 'must not return' }), 'failed'],
  ] as const)('handles extraction errors without releasing raw output (%s)', async (result, error) => {
    mockProvider(result);
    const response = await upload(transcriptTypes.png, image, analyze);
    expect(response.ok).toBe(false);
    expect(await response.json()).toEqual({ error });
  });

  it('returns only the checked type and byte count', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const files = [
      [transcriptTypes.pdf, new Uint8Array(await doc.save())],
      [transcriptTypes.jpg, readFileSync('public/images/bbb.jpg')],
      [transcriptTypes.png, readFileSync('public/brand/aet-icon-48.png')],
    ] as const;
    for (const [type, bytes] of files) {
      const response = await upload(type, bytes);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(await response.json()).toEqual({ type, size: bytes.byteLength });
    }
  });

  it('rejects empty, mislabeled, truncated and invalid containers', async () => {
    expect((await upload(transcriptTypes.pdf, '')).status).toBe(400);
    expect((await upload('text/plain', 'test')).status).toBe(415);
    expect((await upload(transcriptTypes.pdf, '%PDF-1.4')).status).toBe(422);
    expect((await upload(transcriptTypes.png, '%PDF-1.4\n%%EOF')).status).toBe(422);
    expect((await upload(transcriptTypes.xlsx, 'PK\x03\x04document.docx')).status).toBe(422);
  });

  it('limits declared and streamed body sizes independently', async () => {
    const large = new Uint8Array(MAX_BYTES + 1);
    expect((await upload(transcriptTypes.png, large)).status).toBe(413);
    expect((await upload(transcriptTypes.png, 'test', { 'content-length': String(large.length) })).status).toBe(413);
  });

  it('blocks other origins and remains closed when normal applications open in production', async () => {
    expect((await upload(transcriptTypes.pdf, 'test', { origin: 'https://example.org' })).status).toBe(403);
    vi.stubEnv('APPLICATIONS_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('VERCEL_GIT_COMMIT_REF', 'main');
    vi.stubEnv('APP_ENV', 'production');
    expect((await upload(transcriptTypes.pdf, 'test')).status).toBe(503);
  });
});
