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
  if (value && typeof value === 'object' && 'courses' in value) {
    value = { context: { country: 'US', institution: null, year: null, level: 'undergraduate',
      discipline: 'other', scale: 'letters', unit: 'semester', creditColumn: 'semester' }, ...value };
  }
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
    vi.stubEnv('GPA_RESEARCH_ENABLED', 'false');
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
    expect(await analyze()).toEqual({ passes: 1, result: { ...reading, creditUnit: 'us_semester_credit' } });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(body(0).text.format.schema.required).toContain('printedCredits');
  });

  it('offers a local grade comparison without a web request or silent conversions', async () => {
    vi.stubEnv('GPA_RESEARCH_ENABLED', 'true');
    const context = { institution: null, country: 'CA', region: 'Québec', year: 2007,
      level: 'secondary', program: 'Secondary', unit: 'local', creditColumn: 'credit',
      discipline: 'other', scale: 'unknown' };
    provider.mockResolvedValueOnce(answer({ context, complete: true,
      courses: [{ ...course, grade: '81' }, { ...course, grade: '70' }] }));
    const { result, passes } = await analyze();
    expect(passes).toBe(1);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(result.recommendation).toMatchObject({ id: 'quebec', checkPercent: true });
    expect(result.courses.map(c => [c.grade, c.letter, c.originalCredits])).toEqual([
      ['81', null, '3'], ['70', null, '3'],
    ]);
  });

  it('checks the file for missing entries even if a grading comparison is available', async () => {
    const context = { institution: 'McGill University', country: 'CA', year: 2024,
      level: 'undergraduate', unit: 'local', creditColumn: 'credit', discipline: 'other', scale: '100' };
    provider.mockResolvedValueOnce(answer({ context, complete: true,
      courses: [{ ...course, grade: '83' }, { ...course, grade: null }] }))
      .mockResolvedValueOnce(answer(noChanges));
    const { result, passes } = await analyze();
    expect(passes).toBe(2);
    expect(body(1).tools).toEqual([]);
    expect(result.recommendation?.id).toBe('mcgill');
    expect(result.courses[1].grade).toBeNull();
  });

  it('ignores repairs to catalog-resolved rows, including when another course still lacks a weight', async () => {
    const context = { institution: 'Instituto Tecnológico de Matamoros', country: 'MX', year: 2018,
      level: 'undergraduate', program: 'Ingeniería Mecatrónica', unit: 'local', creditColumn: 'credit',
      discipline: 'engineering', scale: '100' };
    const base = { ...missing, name: 'Cálculo Integral', grade: '80' };
    const other = { ...missing, name: 'Specialization', grade: '75' };
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [base, other], context }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [
        { row: 1, source, course: { ...base, credits: '100' } },
        { row: 2, source: 'page 1 row 2', course: { ...other, credits: '6' } },
      ] }));
    const { result, passes } = await analyze();
    const review = JSON.parse(body(1).input[0].content[1].text);
    expect(review.issues).toEqual([{ row: 2, fields: ['credits'], needsReview: false }]);
    expect(review.courses).toEqual([base, other]);
    expect(result.courses.map(c => c.credits)).toEqual(['2.5', '3']);
    expect(passes).toBe(2);
  });

  it('retains a verified curriculum weight if a speculative rename would drop it', async () => {
    const context = { institution: 'University of Medical Sciences of Havana', country: 'CU', year: 2019,
      level: 'professional', program: 'Medicina', unit: 'unknown', creditColumn: 'none',
      discipline: 'medicine', scale: '5' };
    const first = { ...missing, review: true, name: 'Cirugía', grade: 'Bien' };
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [first], context }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [
        { row: 1, source, course: { ...first, name: 'Cirugía II', review: false } },
      ] }));
    const { result, passes } = await analyze();
    expect(result.courses[0]).toMatchObject({ name: 'Cirugía', credits: '3', review: true });
    expect(passes).toBe(2);
  });

  it('preserves repeats and weighted results across equivalent headings and row order', async () => {
    const programs = ['Ciências da Terra e Geo-Recursos', 'Licenciatura em Ciências da Terra e Geo‑Recursos',
      'EARTH SCIENCES AND GEORESOURCES'];
    const schools = ['Universidade Católica de Angola (UCAN)', 'Catholic University of Angola'];
    const courses = [{ ...missing, name: 'Mineralogia', grade: '15' }, { ...missing, name: 'ÉTICA I', grade: '10' },
      { ...missing, name: 'Mineralogia', grade: '8' }];
    for (const program of programs) {
      for (const institution of schools) {
        const context = { country: 'AO', unit: 'unknown', year: 2023, level: 'undergraduate', creditColumn: 'none',
          discipline: 'sciences', scale: '20', program, institution };
        for (const order of [courses, [...courses].reverse()]) {
          provider.mockResolvedValueOnce(answer({ context, courses: order, complete: true }));
          const { result, passes } = await analyze();
          const summary = courseSummary(result.courses.map((r, i) => courseRow(i, r)), !result.complete);
          expect(summary).toMatchObject({ gpaCredits: 7.5, gpa: 12.25 / 7.5, reviewCount: 3 });
          expect(passes).toBe(1);
        }
      }
    }
    expect(provider).toHaveBeenCalledTimes(12);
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
    expect(result).toEqual({ ...clean, creditUnit: 'us_semester_credit' });
    expect(passes).toBe(2);
    expect(provider).toHaveBeenCalledTimes(2);
    expect(body(1)).toMatchObject({ tools: [], store: false, text: { format: { strict: true, name: 'transcript_review' } } });
    expect(body(1).input[0].content[0]).toEqual(body(0).input[0].content[0]);
    expect(JSON.parse(body(1).input[0].content[1].text).issues).toEqual([{ row: 1, fields: ['credits'], needsReview: false }]);
    expect(courseSummary(result.courses.map((row, i) => courseRow(i, row)), !result.complete).gpa).toBe(4);
  });

  it('stops after a single review even when more rows remain unresolved', async () => {
    const courses = [flagged, { ...flagged, name: 'Art' }, { ...flagged, name: 'Writing' }];
    provider.mockResolvedValueOnce(answer({ complete: true, courses }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 1, course, source }] }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 2, course: { ...course, name: 'Art' }, source: 'p1 Art 3 A' }] }));
    const { result, passes } = await analyze();
    expect(passes).toBe(2);
    expect(provider).toHaveBeenCalledTimes(2);
    expect(JSON.parse(body(1).input[0].content[1].text).issues.map((issue: { row: number }) => issue.row)).toEqual([1, 2, 3]);
    expect(result.courses.map(row => row.review)).toEqual([false, true, true]);
  });

  it('recovers missing attempts in source order from explicit totals even if the first reading claims completeness', async () => {
    const earlier = { ...course, grade: 'F' };
    const art = { ...course, name: 'Art', credits: '1' };
    provider.mockResolvedValueOnce(answer({ ...clean, printedCredits: '7', printedAttempts: 3 }))
      .mockResolvedValueOnce(answer({ ...noChanges, additions: [
        { afterRow: 0, course: earlier, source: 'p1 Biology 3 F' },
        { afterRow: 0, course: art, source: 'p1 Art 1 A' },
      ] }));
    expect(await analyze()).toEqual({ passes: 2, result: { creditUnit: 'us_semester_credit', complete: true, courses: [earlier, art, course] } });
    expect(JSON.parse(body(1).input[0].content[1].text)).toMatchObject({ countGap: 2, creditGap: 4 });
  });

  it('will not declare a file complete just because the same rows were returned', async () => {
    provider.mockResolvedValueOnce(answer({ ...clean, printedCredits: '6' }))
      .mockResolvedValueOnce(answer(noChanges));
    expect(await analyze()).toEqual({ passes: 2, result: { ...clean, creditUnit: 'us_semester_credit', complete: false } });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('preserves a supported insertion while the roster is still incomplete', async () => {
    const addition = { afterRow: 1, course: { ...course, name: 'Art' }, source: 'p1 line 2 Art 3 A' };
    provider.mockResolvedValueOnce(answer({ ...clean, complete: false }))
      .mockResolvedValueOnce(answer({ ...noChanges, complete: false, additions: [addition] }))
      .mockResolvedValueOnce(answer({ ...noChanges, additions: [addition] }));
    expect(await analyze()).toEqual({ passes: 2, result: { creditUnit: 'us_semester_credit', complete: false, courses: [course, addition.course] } });
  });

  it('preserves valid repairs and leaves unresolved rows flagged at the call limit', async () => {
    provider.mockResolvedValueOnce(answer({ complete: true, courses: [missing, flagged] }))
      .mockResolvedValueOnce(answer({ ...noChanges, repairs: [{ row: 1, course, source }] }))
      .mockRejectedValueOnce(new Error('provider unavailable'));
    expect(await analyze()).toEqual({ passes: 2, result: { creditUnit: 'us_semester_credit', complete: true, courses: [course, flagged] } });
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
    expect(await analyze()).toEqual({ passes: 2, result: { ...reading, creditUnit: 'us_semester_credit' } });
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
    expect(await analyze(undefined, start - 20_000)).toEqual({ passes: 2, result: { creditUnit: 'us_semester_credit', complete: true, courses: [course, flagged] } });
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

  it('requires a second confirmation, both printed controls and no issues to clear coverage alone', () => {
    const reading = { ...clean, complete: false, printedAttempts: 1, printedCredits: '3' };
    expect(applyReview(reading, noChanges)).toEqual({ ...reading, complete: true });
    expect(applyReview(reading, { ...noChanges, complete: false })).toBe(reading);
    for (const partial of [{ printedAttempts: null }, { printedCredits: null }, { printedCredits: '6' },
      { printedAttempts: 2 }, { courses: [flagged] }]) {
      const original = { ...reading, ...partial };
      expect(applyReview(original, noChanges)).toBe(original);
    }
  });

  it('prevents repairs and inserts from inventing a missing credit column', () => {
    const context = { institution: null, country: null, year: null, level: 'undergraduate', unit: 'unknown',
      discipline: 'arts', scale: 'letters', creditColumn: 'none' } as const;
    const reading = { complete: false, courses: [missing], context };
    const next = applyReview(reading, { ...noChanges, repairs: [{ row: 1, source, course }],
      additions: [{ afterRow: 1, source: 'p2 row 1', course: { ...course, name: 'Another course' } }] });
    expect(next.courses.map(c => c.credits)).toEqual([null,null]);
  });
});
