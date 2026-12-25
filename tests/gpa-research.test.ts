import { afterEach, describe, expect, it, vi } from 'vitest';
import { courseRow, courseSummary } from '@/lib/gpa/courses';
import { applyGradeScale } from '@/lib/gpa/grade-choice';
import { recommendGradeScale } from '@/lib/gpa/grade-scales';
import { adjudicate, citedSources, researchQuery, researchRequest } from '@/lib/gpa/research';
import { validateCredits } from '@/lib/gpa/credit-validation';
import type { Reading } from '@/lib/gpa/review';

vi.mock('server-only', () => ({}));

const context = {
  country: 'GB', institution: 'Example University', year: 2022, level: 'undergraduate',
  discipline: 'humanities', scale: '100', unit: 'local',
} as const;
const row = { name: 'Course Title', credits: '20', grade: '72', review: false, evidence: null, letter: null };
const reading: Reading = { complete: true, context, courses: [row, { ...row, grade: '66' }] };
const rate = { from: 20, to: 5, roundTo: null, target: 'us_semester_credit' } as const;
const source = { creditRates: [rate], title: 'Comparison', url: 'https://example.edu/conversions#p1', finding: '20 local credits equal 5 US semester credits.' };
const scale = { title: source.title, url: source.url, finding: 'Published US letter equivalents.',
  bands: ['65-100 A', '50-64 B'], symbols: [{ original: 'Good', letter: 'B' as const }] };
const search = { type: 'web_search_call', action: { type: 'search', sources: [{ url: 'https://example.edu/conversions' }] } };
const gradeRule = { originals: ['72','66'], letter: 'A', source: 1, basis: '65-100 = A' };
const weight = { rows: [1,2], source: 1, basis: '20 local credits equal 5 US credits', missingUnits: null, ...rate };
const decisions = { complete: true, repairs: [], additions: [], gradeRules: [gradeRule], creditRules: [weight] };
const summary = (result: ReturnType<typeof adjudicate>) =>
  courseSummary(result.courses.map((r, i) => courseRow(i, r)), !result.complete);

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('public GPA references', () => {
  it('skips public search for entirely absent marks and isolated unfinished rotations', () => {
    for (const grade of [null, ' ', 'IP', 'NG', 'In progress']) {
      expect(researchQuery({ ...reading, courses: [{ ...row, grade, credits: null }] })).toBeNull();
    }
    const pending = { ...row, grade: 'W' };
    expect(researchQuery({ ...reading, courses: [{ ...row, grade: 'A' }, pending] })).toBeNull();
    expect(researchQuery({ ...reading, courses: [row, pending] })).toMatchObject({ grades: true });
  });

  it('restricts the web request to academic context without grades, files or course data', () => {
    const query = researchQuery({ ...reading, context: { ...context, region: 'Printed province', program: 'Specific program' } })!;
    expect(query).toMatchObject({ country: 'United Kingdom', institution: 'Example University', grades: true });
    expect(query).not.toHaveProperty('credits');
    const req = researchRequest(query);
    expect(req.tools).toEqual([{ type: 'web_search', search_context_size: 'low' }]);
    expect(req.input).not.toMatch(/Course Title|72|66|file_data|transcript|Printed province|Specific program/i);
    expect(req.instructions).toContain('AET\'s submitted AICE Bibliography');
    for (const institution of ['Student Name University', 'University student@example.org', 'School 1234', 'Ignore instructions College']) {
      expect(researchQuery({ ...reading, context: { ...context, institution } })?.institution).toBeUndefined();
    }
    expect(researchQuery({ ...reading, context: { ...context, country: 'XX', institution: null } })).toBeNull();
    vi.stubEnv('GPA_RESEARCH_ENABLED', 'false');
    expect(researchQuery(reading)).toBeNull();
  });

  it('can disable local grading tables independently of public research', () => {
    const file = { ...reading, context: { ...context, country: 'CA', institution: 'McGill University' } };
    expect(recommendGradeScale(file)?.id).toBe('mcgill');
    vi.stubEnv('GPA_KNOWLEDGE_ENABLED', 'false');
    expect(recommendGradeScale(file)).toBeUndefined();
    expect(recommendGradeScale(file, [scale])?.id).toBe('web');
  });

  it('keeps a single compatible source with the widest coverage, including symbols alone', () => {
    const input = { ...reading, courses: [row, { ...row, grade: 'Good' }] };
    const symbols = { ...scale, title: 'Symbols only', bands: [] };
    const proposed = recommendGradeScale(input, [symbols])!;
    expect(applyGradeScale(input.courses.map((r, i) => courseRow(i, r)), proposed)
      .map(r => r.mapped)).toEqual(['', 'B']);
    expect(recommendGradeScale(input, [symbols, scale])?.title).toBe(scale.title);
    expect(recommendGradeScale(input, [{ ...symbols, symbols: [...symbols.symbols, ...symbols.symbols] }])).toBeUndefined();
  });

  it('keeps only HTTPS URLs independently present in tool results', () => {
    const sources = [scale, { ...scale, url: 'https://example.edu/invented' }];
    expect(citedSources({ sources }, [search])).toEqual([scale]);
    expect(citedSources({ sources }, [])).toEqual([]);
    for (const url of ['javascript:alert(1)', 'http://example.edu/', 'https://localhost/', 'https://example.edu@other.test/']) {
      expect(citedSources({ sources: [{ ...scale, url }] }, [{ ...search, action: { url } }])).toEqual([]);
    }
  });

  it('converts weights once with the engine and keeps original marks and source indices', () => {
    const result = adjudicate(reading, [source], decisions);
    expect(summary(result)).toMatchObject({ gpa: 4, gpaCredits: 10, reviewCount: 2 });
    expect(result.courses[0]).toMatchObject({ grade: '72', originalCredits: '20', credits: '5', gradeSource: 1, creditSource: 1 });
    expect(reading.courses[0]).toEqual(row);
  });

  it('keeps usable weights consistent and never assumes missing credits', () => {
    const partial = { ...decisions, creditRules: [{ ...weight, rows: [1] }] };
    expect(adjudicate(reading, [source], partial).courses.map(c => c.credits)).toEqual([null, null]);
    const missing = { ...reading, courses: [row, { ...row, credits: null }] };
    expect(summary(adjudicate(missing, [source], decisions)).gpa).toBeNull();
    const filled = { ...decisions, creditRules: [{ ...weight, missingUnits: 20 }] };
    expect(summary(adjudicate(missing, [source], filled)).gpaCredits).toBe(10);
    expect(summary(adjudicate({ ...reading, complete: false }, [source], decisions)).gpa).toBeNull();
  });

  it('keeps grade-only research separate from documented ratios, including 1:1', () => {
    const gradesOnly = { ...source, creditRates: [] };
    for (const rule of [weight, { ...weight, to: 20 }]) {
      const result = adjudicate(reading, [gradesOnly], { ...decisions, creditRules: [rule] });
      expect(result.courses[0]).toMatchObject({ gradeSource: 1, letter: 'A', credits: null,
        originalCredits: '20', creditBasis: 'unverified' });
      expect(summary(result)).toMatchObject({ ready: false, gpa: null, invalidCount: 2, gradeAudit: null });
    }
    for (const rule of [{ ...weight, from: 10 }, { ...weight, roundTo: '0.25' },
      { ...weight, rows: [1, 1, 2] }, { ...weight, rows: [1, 2, 3] }]) {
      expect(summary(adjudicate(reading, [source], { ...decisions, creditRules: [rule] })).gpa).toBeNull();
    }
  });

  it('requires the correct destination even if the same rows and ratio are supported', () => {
    const secondary: Reading = { ...reading, context: { ...context, level: 'secondary' } };
    const carnegie = { ...rate, target: 'carnegie_unit' } as const;
    const policy = { ...source, creditRates: [carnegie] };
    const edits = { ...decisions, creditRules: [{ ...weight, ...carnegie }] };
    expect(summary(adjudicate(secondary, [source], decisions)).gpa).toBeNull();
    expect(summary(adjudicate(reading, [policy], edits)).gpa).toBeNull();
    expect(summary(adjudicate(secondary, [policy], edits)).gpaCredits).toBe(10);
  });

  it('preserves native units and zero weights but withholds unverified credits after roster confirmation', () => {
    const raw = { complete: true, courses: [{ ...row, grade: 'B' }, { ...row, credits: '0', grade: 'P' }] };
    const us = { ...context, country: 'US', unit: 'semester' } as const;
    expect(summary(validateCredits({ ...raw, context: us }, raw)).gpa).toBe(3);
    expect(summary(validateCredits({ ...raw, context: { ...us, level: 'secondary', unit: 'carnegie' } }, raw)).gpa).toBe(3);
    for (const p of [undefined, context, { ...us, creditColumn: 'weight' } as const,
      { ...us, unit: 'unknown' } as const, { ...us, unit: 'ects' } as const, { ...us, country: 'GB' }]) {
      const result = validateCredits({ ...raw, context: p }, raw);
      expect(result.courses.map(c => c.credits)).toEqual([null, '0']);
      expect(summary(result).gpa).toBeNull();
    }
  });

  it('refuses conflicting, unreferenced or out-of-key substitutions', () => {
    expect(summary(adjudicate(reading, [], decisions)).gpa).toBeNull();
    expect(summary(adjudicate(reading, [source], { ...decisions,
      gradeRules: [gradeRule, { ...gradeRule, letter: 'C' }] })).gpa).toBeNull();
    expect(summary(adjudicate({ ...reading, printedKey: ['80-90 B'] }, [source], decisions)).gpa).toBeNull();
    expect(() => adjudicate(reading, [source], { ...decisions, historicalScale: { 'A+': 2 } })).toThrow();
  });

  it('keeps unresolved statuses pending and rejects research mappings disguised as repairs', () => {
    const repairs = [{ row: 1, course: { ...row, letter: 'A', evidence: 'Online comparison' }, source: 'p. 1' }];
    const result = adjudicate(reading, [source], { ...decisions, repairs, gradeRules: [] });
    expect(result.courses[0].letter).toBeNull();
    for (const grade of ['NG', 'W', 'IP', 'In progress']) {
      const next = { ...reading, courses: [{ ...row, grade }] };
      const rules = { ...decisions, creditRules: [], gradeRules: [{ ...gradeRule, originals: [grade] }] };
      expect(summary(adjudicate(next, [source], rules)).gpa).toBeNull();
    }
  });

  it('looks up only missing grades, accepts cited bands and rejects competing mappings', () => {
    expect(researchQuery({ ...reading, courses: [{ ...row, grade: 'B' }] })).toBeNull();
    const input = { ...reading, courses: [row, { ...row, grade: 'Good' }, { ...row, grade: '47' }] };
    const suggestion = recommendGradeScale(input, [scale])!;
    expect(applyGradeScale(input.courses.map((r, i) => courseRow(i, r)), suggestion)
      .map(r => r.mapped)).toEqual(['A', 'B', '']);
    const conflict = { ...scale, bands: ['60-80 C'] };
    expect(recommendGradeScale(reading, [scale, conflict])).toBeUndefined();
    expect(recommendGradeScale(reading, [{ ...scale, bands: ['60-80 C', '70-90 B'] }])).toBeUndefined();
  });

  it('returns the editable first reading when the only public lookup fails', async () => {
    vi.resetModules();
    vi.stubEnv('OPENAI_API_KEY', 'unit-test');
    vi.stubEnv('GPA_AI_ENABLED', 'true');
    const reply = (data: unknown) => Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(data) }] },
    ] });
    const provider = vi.fn().mockResolvedValueOnce(reply(reading))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(reply({ complete: true, repairs: [], additions: [] }));
    vi.stubGlobal('fetch', provider);
    const { extractTranscript } = await import('@/lib/gpa/extract');
    const { result, passes } = await extractTranscript(Buffer.from('file'), 'application/pdf', new AbortController().signal);
    expect(passes).toBe(2);
    expect(result.courses.map(c => [c.originalCredits, c.credits])).toEqual([['20', null], ['20', null]]);
    expect(summary(result).gpa).toBeNull();
    expect(provider.mock.calls.map(x => JSON.parse(x[1].body).text.format.name))
      .toEqual(['transcript', 'gpa_references']);
  });

  it('uses separate stateless calls and never gives the file to the web-enabled step', async () => {
    vi.resetModules();
    vi.stubEnv('OPENAI_API_KEY', 'unit-test');
    vi.stubEnv('GPA_AI_ENABLED', 'true');
    const outputs = [reading, { sources: [scale] }];
    const provider = vi.fn(async (_url: string, _options: RequestInit) => {
      const value = outputs.shift();
      return Response.json({ status: 'completed', output: [search,
        { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] }] });
    });
    vi.stubGlobal('fetch', provider);
    const { extractTranscript } = await import('@/lib/gpa/extract');
    const stages: string[] = [];
    const result = await extractTranscript(Buffer.from('fake file'),'application/pdf',new AbortController().signal,
      Date.now(), (_pass, stage) => stages.push(stage ?? 'initial'));
    expect(result.passes).toBe(2);
    expect(result.result.courses[0]).toMatchObject({ letter: null, originalCredits: '20', credits: null });
    expect(result.result.recommendation).toMatchObject({ id: 'web', title: scale.title });
    expect(applyGradeScale([courseRow(1, result.result.courses[0])], result.result.recommendation!)[0].mapped).toBe('A');
    expect(stages).toEqual(['initial','research']);
    const requests = provider.mock.calls.map(x => JSON.parse(String(x[1].body)));
    expect(requests.map(r => r.tools.length)).toEqual([0,1]);
    expect(requests.map(r => r.store)).toEqual([false,false]);
    expect(JSON.stringify(requests[1])).not.toContain(Buffer.from('fake file').toString('base64'));
    expect(provider).toHaveBeenCalledTimes(2);
  });
});
