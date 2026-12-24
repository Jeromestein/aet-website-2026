import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { courseRow, courseSummary } from '@/lib/gpa/courses';
import { applyReview, audit, type Extraction } from '@/lib/gpa/review';

vi.mock('server-only', () => ({}));

const course = { name: 'Biology', credits: '3', grade: 'A', review: false, letter: null, evidence: null };
const missing = { ...course, credits: null };
const flagged = { ...course, review: true };
const source = 'p1 row 1 Biology 3 A';
const clean = { complete: true, courses: [course] };
const noChanges = { complete: true, repairs: [], additions: [] };
function answer(value: unknown) {
  return Response.json({ status: 'completed', output: [
    { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] },
  ] });
}

describe('transcript review loop', () => {
  const provider = vi.fn<typeof fetch>();
  const body = (index: number) => JSON.parse(String(provider.mock.calls[index][1]?.body));

  async function analyze(signal?: AbortSignal, started = Date.now()) {
    const { extractTranscript } = await import('@/lib/gpa/extract');
    return extractTranscript(Buffer.from('synthetic'), 'application/pdf', signal ?? new AbortController().signal, started);
  }

  beforeEach(() => {
    vi.resetModules();
    provider.mockReset();
    vi.stubGlobal('fetch', provider);
    vi.stubEnv('GPA_AI_ENABLED', 'true');
    vi.stubEnv('OPENAI_API_KEY', 'test-only');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('takes one pass when decimal credits, repeats, failed and pass attempts reconcile', async () => {
    const reading = { complete: true, courses: [
      { ...course, grade: 'F' }, course, { ...course, grade: 'P', credits: '1,5' },
    ] };
    provider.mockResolvedValueOnce(answer({ ...reading, printedAttempts: 3, printedCredits: '7.5' }));
    expect(await analyze()).toEqual({ passes: 1, result: reading });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(body(0).text.format.schema.required).toContain('printedCredits');
  });

  it('uses a single printed key for numeric rows without another model call or cross-file reuse', async () => {
    const numeric = { ...course, grade: '82' };
    const reading = { complete: true, courses: [numeric, { ...numeric, grade: '90' }] };
    provider.mockResolvedValueOnce(answer({ ...reading, printedKey: ['80-89 B', '90-100 A'] }));
    const { result, passes } = await analyze();
    expect(body(0).text.format.schema.required).toContain('printedKey');
    expect(passes).toBe(1);
    expect(result.courses[0]).toMatchObject({ grade: '82', letter: 'B', evidence: '80-89 B' });
    const summary = courseSummary(result.courses.map((r, i) => courseRow(i, r)), !result.complete);
    expect(summary.gpa).toBe(3.5);
    provider.mockResolvedValueOnce(answer({ ...reading, printedKey: [] })).mockResolvedValueOnce(answer(noChanges));
    expect((await analyze()).result.courses[0].letter).toBeNull();
  });

  it('blocks a contradictory or out-of-range mapping even after a different row is repaired', async () => {
    const mapped = { ...course, grade: '92', letter: 'C', evidence: 'incorrect key' };
    provider.mockResolvedValueOnce(answer({ complete: true, printedKey: ['90-99 A'],
      courses: [mapped, { ...mapped, grade: '100' }, missing] }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 3, course, source }] }))
      .mockResolvedValueOnce(answer(noChanges));
    const { result } = await analyze();
    expect(result.courses[0]).toMatchObject({ grade: '92', letter: null, evidence: null, review: true });
    expect(result.courses[1]).toMatchObject({ grade: '100', letter: null, review: true });
    expect(result.courses[2]).toEqual(course);
    expect(courseSummary(result.courses.map((r, i) => courseRow(i, r)), false).gpa).toBeNull();
  });

  it('keeps conflicting bands unresolved if review proposes a letter within the overlap', async () => {
    const raw = { ...course, grade: '90' };
    const proposal = { ...raw, letter: 'A', evidence: '90-100 A' };
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [raw], printedKey: ['80-90 B', '90-100 A'] }))
      .mockResolvedValue(answer({ ...noChanges, repairs: [{ row: 1, course: proposal, source }] }));
    const { result, passes } = await analyze();
    expect(passes).toBe(2);
    expect(result.courses[0]).toMatchObject({ grade: '90', letter: null, review: true });
  });

  it('rejects an out-of-range row excerpt even without a common key', async () => {
    const wrong = { ...course, grade: '65', letter: 'A', evidence: '90-100 = A' };
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [wrong], printedKey: [] }))
      .mockResolvedValueOnce(answer(noChanges));
    const { result } = await analyze();
    expect(result.courses[0]).toMatchObject({ grade: '65', letter: null, review: true });
  });

  it('uses the original and precise issues, returns only the repaired rows and keeps GPA deterministic', async () => {
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [missing] }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 1, source, course }] }));
    const { result, passes } = await analyze();
    expect(result).toEqual(clean);
    expect(passes).toBe(2);
    expect(provider).toHaveBeenCalledTimes(2);
    expect(body(1)).toMatchObject({ tools: [], store: false, text: { format: { strict: true, name: 'transcript_review' } } });
    expect(body(1).input[0].content[0]).toEqual(body(0).input[0].content[0]);
    expect(JSON.parse(body(1).input[0].content[1].text).issues).toEqual([{ row: 1, fields: ['credits'], needsReview: false }]);
    expect(courseSummary(result.courses.map((row, i) => courseRow(i, row)), !result.complete).gpa).toBe(4);
  });

  it('stops at three even when another issue remains and rechecks only unresolved issues', async () => {
    const courses = [flagged, { ...flagged, name: 'Art' }, { ...flagged, name: 'Writing' }];
    provider.mockResolvedValueOnce(answer({ complete: true, courses }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 1, course, source }] }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 2, course: { ...course, name: 'Art' }, source: 'p1 Art 3 A' }] }));
    const { result, passes } = await analyze();
    expect(passes).toBe(3);
    expect(provider).toHaveBeenCalledTimes(3);
    expect(JSON.parse(body(2).input[0].content[1].text).issues.map((issue: { row: number }) => issue.row)).toEqual([2, 3]);
    expect(result.courses.map(row => row.review)).toEqual([false, false, true]);
  });

  it('recovers missing attempts in source order from explicit totals even if the first reading claims completeness', async () => {
    const earlier = { ...course, grade: 'F' };
    const art = { ...course, name: 'Art', credits: '1' };
    provider.mockResolvedValueOnce(answer({ ...clean, printedCredits: '7', printedAttempts: 3 }))
      .mockResolvedValueOnce(answer({ ...noChanges, additions: [
        { afterRow: 0, course: earlier, source: 'p1 Biology 3 F' },
        { afterRow: 0, course: art, source: 'p1 Art 1 A' },
      ] }));
    expect(await analyze()).toEqual({ passes: 2, result: { complete: true, courses: [earlier, art, course] } });
    expect(JSON.parse(body(1).input[0].content[1].text)).toMatchObject({ countGap: 2, creditGap: 4 });
  });

  it('will not declare a file complete just because the same rows were returned', async () => {
    provider.mockResolvedValueOnce(answer({ ...clean, printedCredits: '6' }))
      .mockResolvedValueOnce(answer(noChanges));
    expect(await analyze()).toEqual({ passes: 2, result: { ...clean, complete: false } });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('preserves a supported insertion if the final review tries to add the same source again', async () => {
    const addition = { afterRow: 1, course: { ...course, name: 'Art' }, source: 'p1 line 2 Art 3 A' };
    provider.mockResolvedValueOnce(answer({ ...clean, complete: false }))
      .mockResolvedValueOnce(answer({ ...noChanges, complete: false, additions: [addition] }))
      .mockResolvedValueOnce(answer({ ...noChanges, additions: [addition] }));
    expect(await analyze()).toEqual({ passes: 3, result: { complete: false, courses: [course, addition.course] } });
  });

  it('preserves valid repairs and leaves remaining rows flagged if the last review fails', async () => {
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [missing, flagged] }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 1, course, source }] }))
      .mockRejectedValueOnce(new Error('provider unavailable'));
    expect(await analyze()).toEqual({ passes: 3, result: { complete: true, courses: [course, flagged] } });
  });

  it.each(['malformed', 'timeout', 'refused', 'busy', 'cut short'])('keeps the best result on %s review', async failure => {
    const reading = { complete: false, courses: [flagged] };
    provider.mockResolvedValueOnce(answer(reading)).mockImplementationOnce(async () => {
      if (failure === 'busy') return new Response(null, { status: 429 });
      if (failure === 'timeout') throw new DOMException('Timed out', 'TimeoutError');
      if (failure === 'cut short') return Response.json({ status: 'incomplete', output: [] });
      if (failure === 'refused') return Response.json({ status: 'completed', output: [
        { type: 'message', content: [{ type: 'refusal' }] },
      ] });
      return answer({ ...noChanges, repairs: [{ row: 1, course, source: '' }] });
    });
    expect(await analyze()).toEqual({ passes: 2, result: reading });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('does not start a last review without time left in the shared budget', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = Date.now();
    const reading = { complete: true, courses: [missing, flagged] };
    provider.mockImplementationOnce(async () => {
      vi.setSystemTime(start + 145_000);
      return answer(reading);
    }).mockImplementationOnce(async () => {
      vi.setSystemTime(start + 215_000);
      return answer({ ...noChanges, repairs: [{ row: 1, course, source }] });
    });
    // The request spent its first 20 seconds receiving the upload.
    expect(await analyze(undefined, start - 20_000)).toEqual({ passes: 2, result: { complete: true, courses: [course, flagged] } });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('never schedules review after cancellation', async () => {
    const abort = new AbortController();
    provider.mockImplementationOnce(async () => {
      abort.abort();
      return answer({ complete: false, courses: [missing] });
    });
    await analyze(abort.signal);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('counts review calls towards the existing per-process provider limit', async () => {
    for (let i = 0; i < 7; i++) {
      provider.mockResolvedValueOnce(answer({ complete: true, courses: [missing] })).mockResolvedValueOnce(answer(noChanges));
      expect((await analyze()).passes).toBe(2);
    }
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [flagged] }));
    expect((await analyze()).passes).toBe(1);
    await expect(analyze()).rejects.toMatchObject({ code: 'busy' });
    expect(provider).toHaveBeenCalledTimes(15);
  });
});

describe('review acceptance', () => {
  const repair = (reading: Extraction, next: Extraction['courses'][number]) =>
    applyReview(reading, { ...noChanges, repairs: [{ row: 1, source, course: next }] });

  it('allows a documented mapping only while preserving the original grade', () => {
    const raw = { ...course, grade: '92' };
    const reading = { ...clean, courses: [raw] };
    expect(repair(reading, course)).toBe(reading);
    expect(repair(reading, { ...raw, letter: 'A' })).toBe(reading);
    const mapped = { ...raw, letter: 'A', evidence: '90-100 = A' };
    expect(repair(reading, mapped).courses).toEqual([mapped]);
  });

  it('rejects unrelated rewrites, invalid values, unexplained inserts and conflicting totals', () => {
    expect(repair(clean, { ...course, grade: 'F' })).toBe(clean);
    const reading = { ...clean, courses: [flagged], printedCredits: '3' };
    expect(repair(reading, missing)).toBe(reading);
    expect(repair(reading, { ...course, credits: '4' })).toBe(reading);
    expect(applyReview(reading, { ...noChanges, additions: [{ afterRow: 0, course, source }] })).toBe(reading);
    expect(applyReview(reading, { ...noChanges, repairs: [{ row: 2, course, source }] })).toBe(reading);
  });

  it('rechecks totals as soon as the missing weight becomes readable', () => {
    const reading = { ...clean, courses: [missing], printedCredits: '6' };
    expect(audit(repair(reading, course))).toMatchObject({ complete: false, creditGap: 3 });
  });
});
