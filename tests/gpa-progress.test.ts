import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/gpa-calculator/upload/route';
import { analyzeTranscript, estimateProgress, type Transfer } from '@/lib/gpa/upload-client';
import { progressFormat, transcriptTypes } from '@/lib/gpa/transcripts';

vi.mock('server-only', () => ({}));

const type = transcriptTypes.pdf;
const file = new File(['%PDF-1.4\n%%EOF'], 'test.pdf', { type });
const course = { name: 'Art', grade: 'B', credits: '3', letter: null, evidence: null, review: false };
const result = { complete: true, courses: [course], size: file.size, type };
const answer = (value: object) => Response.json({
  status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] }],
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stream(provider: typeof fetch) {
  const origin = 'http://localhost:3021';
  vi.stubEnv('APP_ORIGIN', origin);
  vi.stubEnv('APP_ENV', 'local');
  vi.stubEnv('VERCEL', undefined);
  vi.stubEnv('VERCEL_ENV', undefined);
  vi.stubEnv('GPA_AI_ENABLED', 'true');
  vi.stubEnv('OPENAI_API_KEY', 'test-only');
  vi.stubGlobal('fetch', provider);
  return POST(new Request(origin + '/api/gpa-calculator/upload', {
    method: 'POST', body: file, headers: { origin, accept: progressFormat, 'x-gpa-action': 'extract' },
  }));
}

describe('GPA progress estimates', () => {
  const file = { index: 1, count: 1 };
  it('uses byte progress for the upload and slows down over long reads', () => {
    const upload = (percent: number) => estimateProgress({ ...file, phase: 'sending', percent }, 100);
    const reading = (ms: number) => estimateProgress({ ...file, phase: 'reading' }, ms);
    expect(upload(10)).toBeLessThan(upload(90));
    expect(upload(100)).toBe(reading(0));
    expect(reading(10000) - reading(0)).toBeGreaterThan(reading(20000) - reading(10000));
    expect(reading(20000)).toBeGreaterThan(65);
  });

  it('never goes backwards or reaches 100 while files and extra reviews are running', () => {
    const phases: Transfer[] = [
      { phase: 'sending' }, { phase: 'reading' }, { phase: 'checking', round: 1 },
      { phase: 'checking', round: 2 }, { phase: 'checking' },
    ];
    let previous = 0;
    for (let index = 1; index <= 5; index++) {
      for (const phase of phases) {
        for (const ms of [0, 5000, 240000]) {
          const value = estimateProgress({ index, count: 5, ...phase }, ms);
          expect(value).toBeGreaterThanOrEqual(previous);
          expect(value).toBeLessThan(index * 20);
          previous = value;
        }
      }
    }
  });
});

describe('GPA analysis progress', () => {
  it('announces actual model calls before returning the final rows without intermediate data', async () => {
    let finish!: (value: Response) => void;
    const review = new Promise<Response>(resolve => { finish = resolve; });
    vi.stubEnv('GPA_RESEARCH_ENABLED', 'false');
    const response = await stream(vi.fn<typeof fetch>()
      .mockResolvedValueOnce(answer({ complete: true, courses: [{ ...course, credits: null }],
        context: { country: 'US', institution: null, year: null, level: 'undergraduate',
          discipline: 'other', scale: 'letters', unit: 'semester' } }))
      .mockReturnValueOnce(review));
    expect(response.headers.get('content-type')).toContain(progressFormat);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    expect((await reader.read()).value).toBe('{"pass":1}\n');
    expect((await reader.read()).value).toBe('{"pass":2}\n');
    finish(answer({ complete: true, additions: [], repairs: [{ row: 1, course, source: 'p1 Art 3 B' }] }));
    expect(JSON.parse((await reader.read()).value!)).toEqual({ ...result, passes: 2, creditUnit: 'us_semester_credit' });
    expect((await reader.read()).done).toBe(true);
  });

  it('signals a retryable error without exposing provider details', async () => {
    const response = await stream(async () => new Response('private', { status: 429 }));
    expect(await response.text()).toBe('{"pass":1}\n{"error":"busy"}\n');
  });

  function request() {
    const xhr = {
      upload: { onprogress: vi.fn(), onload: vi.fn() }, status: 200, responseText: '',
      onprogress: vi.fn(), onload: vi.fn(),
      open: vi.fn(), setRequestHeader: vi.fn(), send: vi.fn(), getResponseHeader: () => progressFormat,
    };
    vi.stubGlobal('XMLHttpRequest', class { constructor() { return xhr; } });
    const progress = vi.fn();
    const pending = analyzeTranscript(file, type, new AbortController().signal, progress);
    return { xhr, pending, progress };
  }

  it('distinguishes byte progress, reading, and split or batched review events', async () => {
    const { xhr, pending, progress } = request();
    xhr.upload.onprogress({ lengthComputable: true, loaded: 1, total: 4 });
    xhr.upload.onload();
    xhr.responseText = '{"pass":1}\n{"pass":2';
    xhr.onprogress();
    expect(progress).toHaveBeenCalledTimes(2);
    xhr.responseText += '}\n{"pass":3}\n';
    xhr.onprogress();
    xhr.onprogress();
    expect(progress.mock.calls.flat()).toEqual([
      { phase: 'sending', percent: 25 }, { phase: 'reading' },
      { phase: 'checking', round: 1 }, { phase: 'checking', round: 2 },
    ]);
    xhr.responseText += JSON.stringify(result) + '\n';
    xhr.onload();
    expect(await pending).toEqual({ status: 'uploaded', result });
  });

  it.each([['{"pass":1}\n', 'failed'], ['{"pass":1}\n{"error":"busy"}\n', 'busy']])(
    'never treats an interrupted or unsuccessful analysis as complete (%s)', async (text, status) => {
      const { xhr, pending } = request();
      xhr.responseText = text;
      xhr.onload();
      expect(await pending).toEqual({ status });
    });
});
