import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCreditKnowledge } from '@/lib/gpa/credit-knowledge';
import { researchQuery } from '@/lib/gpa/research';
import { courseRow, courseSummary } from '@/lib/gpa/courses';
import { reviewAudit, type Reading } from '@/lib/gpa/review';

vi.mock('server-only', () => ({}));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const glasgow = {
  institution: 'University of Glasgow', year: null, program: null, level: 'undergraduate',
  country: 'GB', creditColumn: 'credit_with_ects', unit: 'local', scale: 'letters', discipline: 'arts',
} as const;

function row(grade: string, credits: string | null = '20', name = 'Art') {
  return { grade, name, credits, letter: null, evidence: null, review: false };
}

type Profile = NonNullable<Reading['context']>;
function read(context: Partial<Profile> = {}, courses: Reading['courses'] = [row('E1'), row('C2')]): Reading {
  return { context: { ...glasgow, ...context }, complete: true, courses };
}

describe('scoped AET comparisons', () => {
  it('requires an explicit institution, academic system, period and program when applicable', () => {
    for (const bad of [{ institution: null }, { institution: 'University of Glasgow College' },
      { country: 'US' }, { year: 1987 }, { creditColumn: 'credit' }, { unit: 'ects' },
      { level: 'secondary' }] as Partial<Profile>[]) {
      expect(applyCreditKnowledge(read(bad))).toBeNull();
    }
    expect(applyCreditKnowledge(read({}, [row('75')]))).toBeNull();
    vi.stubEnv('GPA_KNOWLEDGE_ENABLED', 'false');
    expect(applyCreditKnowledge(read())).toBeNull();
  });

  it('keeps the original column and checks totals in original units', () => {
    const original = { ...read(), printedCredits: '40' };
    const result = applyCreditKnowledge(original)!;
    expect(result.courses[0]).toMatchObject({ originalCredits: '20', credits: '5', grade: 'E1', letter: 'D', review: true });
    const summary = courseSummary(result.courses.map((r, i) => courseRow(i, r)), !result.complete);
    expect(summary).toMatchObject({ gpa: 2, gpaCredits: 10, reviewCount: 2 });
    expect(original.courses[0].credits).toBe('20');
    expect(applyCreditKnowledge({ ...original, printedCredits: '39' })?.complete).toBe(false);
  });

  it('respects printed keys and distinguishes approved credit from graded credit', () => {
    const p = { country: 'MX', institution: 'Instituto Tecnológico de Matamoros', year: 2020,
      program: 'Administración Industrial', level: 'graduate', creditColumn: 'credit', scale: '100' } as const;
    const input = read(p, [row('88', '6'),row('AC', '40')]);
    expect(applyCreditKnowledge(read({ ...p, program: null }))).toBeNull();
    expect(applyCreditKnowledge(read({ ...p, year: null }))).toBeNull();
    const result = applyCreditKnowledge(input)!;
    expect(courseSummary(result.courses.map((r,i) => courseRow(i,r)), false))
      .toMatchObject({ gpa: 3, gpaCredits: 3, totalCredits: 23 });
    expect(applyCreditKnowledge({ ...input, printedKey: ['90–100 A'] })!.courses[0].letter).toBeNull();
  });

  it('looks up only documented plan weights and rounds each course separately', () => {
    const p = { institution: 'Universidade Católica de Angola', country: 'AO', year: 2023,
      program: 'Ciências da Terra e Geo-Recursos', creditColumn: 'none', unit: 'unknown', scale: '20' } as const;
    const input = read(p, [row('14', null, 'Geomorfologia'),row('11', null, 'Física'),row('14', null, 'Other')]);
    expect(applyCreditKnowledge(input)?.courses.map(c => c.credits)).toEqual(['2.5','2.75',null]);
    expect(applyCreditKnowledge(read(p, [row('14','3', 'Física')]))).toBeNull();
  });

  it('accepts degree wrappers and known punctuation but rejects other schools, years and tracks', () => {
    const p = { institution: 'Universidade Católica de Angola (UCAN)', country: 'AO', year: 2023,
      program: 'Licenciatura em Ciências da Terra e Geo‑Recursos', creditColumn: 'none',
      unit: 'unknown', scale: '20' } as const;
    const courses = ['Mineralogia', 'Geologia Estratigráfica', 'Mineralogia II'].map(n => row('16', null, n));
    const input = read(p, courses);
    const result = applyCreditKnowledge(input)!;
    expect(result.courses.map(c => c.credits)).toEqual(['2.75','2.5',null]);
    expect(result.courses[0]).toMatchObject({ originalCredits: null, creditSource: 1,
      creditBasis: 'ucan-earth-sciences:plan', review: true });
    expect(reviewAudit(input, result).issues).toEqual([{ row: 3, fields: ['credits'], needsReview: false }]);
    for (const change of [{ institution: 'UCAN' }, { year: 2021 }, { level: 'graduate' as const },
      { program: p.program + ' II' }, { program: 'Master in Ciências da Terra e Geo-Recursos' }]) {
      expect(applyCreditKnowledge(read({ ...p, ...change }, courses))).toBeNull();
    }
  });

  it('completes only blank base-course weights and refuses a conflicting printed attempted total', () => {
    const p = { country: 'MX', institution: 'TecNM Campus Matamoros', year: 2016,
      program: 'Ingeniería en Mecatrónica', creditColumn: 'credit', scale: '100' } as const;
    const courses = [row('80',null,'Calculo Diferencial'), row('90','4','Control'), row('75','0','Dinámica')];
    const original = { ...read(p, courses), printedCredits: '9' };
    const result = applyCreditKnowledge(original)!;
    expect(result.courses.map(c => c.credits)).toEqual(['2.5','2','0']);
    expect(result.courses[1].creditBasis).toBe('matamoros-mechatronics');
    expect(original.courses[0].credits).toBeNull();
    expect(reviewAudit(original, result)).toMatchObject({ complete: true, issues: [], creditGap: null });
    const mismatch = applyCreditKnowledge({ ...original, printedCredits: '10' })!;
    expect(mismatch.complete).toBe(false);
    expect(mismatch.courses[0].credits).toBeNull();
    const unknown = [row('80',null,'Especialidad'), row('90','?','Control')];
    expect(applyCreditKnowledge(read(p, unknown))!.courses.map(c => c.credits)).toEqual([null,null]);
  });

  it('distinguishes academic courses, PE, vertical internship and state exam', () => {
    const p = { institution: 'University of Medical Sciences of Havana', country: 'CU', year: 2018,
      program: 'Medicina', creditColumn: 'none', unit: 'unknown', scale: '5' } as const;
    const input = read(p, ['Pediatría','Farmacología II','Educación Física IV',
      'Ortopedia y Traumatología','Examen Estatal','Unknown'].map(name => row('Bien',null,name)));
    expect(applyCreditKnowledge(input)?.courses.map(c => c.credits)).toEqual(['3','4','1','12','0',null]);
    const aliases = ['Introducción Medicina General Integral', 'Metodología de la Investig. y Estadística',
      'Interno Vertical Ortopedia y Traumatología', 'Metodología de la Investig. II'];
    expect(applyCreditKnowledge(read(p, aliases.map(n => row('Bien',null,n))))?.courses.map(c => c.credits))
      .toEqual(['3','3','12',null]);
  });

  it('keeps ungraded transfer credit outside GPA without overriding current A+ points', () => {
    const p = { institution: 'University of Toronto', country: 'CA', year: 2013, creditColumn: 'weight' } as const;
    const result = applyCreditKnowledge(read(p, [row('A+', '0.5'),row('T','1')]))!;
    expect(courseSummary(result.courses.map((r,i) => courseRow(i,r)), false))
      .toMatchObject({ gpa: 4.35, gpaCredits: 3, totalCredits: 9 });
  });

  it('requires the matching Matamoros curriculum and does not pass program text to search', () => {
    const input = read({ country: 'MX', institution: 'Matamoros Institute of Technology', year: 2017,
      program: 'Ingeniería Mecatrónica', creditColumn: 'credit', scale: '100' }, [row('80','5')]);
    expect(applyCreditKnowledge(input)?.courses[0]).toMatchObject({ credits: '2.5', letter: 'B' });
    expect(researchQuery(input)).not.toHaveProperty('program');
    expect(researchQuery(input)).not.toHaveProperty('creditColumn');
  });

  it('retains every graded attempt for explicit Spicer semester hours', () => {
    const input = read({ country: 'IN', institution: 'Spicer Memorial College', year: 1992,
      creditColumn: 'semester', unit: 'semester' }, [row('F','3'), row('B','3')]);
    const result = applyCreditKnowledge(input)!;
    expect(courseSummary(result.courses.map((r,i) => courseRow(i,r)), false))
      .toMatchObject({ gpa: 1.5, gpaCredits: 6 });
  });

  it('applies Yangon units to the reviewed program only and leaves missing marks blank', () => {
    const p = { country: 'MM', institution: 'University of Yangon', year: 2018,
      program: 'Political Science', creditColumn: 'credit', scale: '5' } as const;
    const input = read(p, [row('4', '3'), row('','4')]);
    const result = applyCreditKnowledge(input)!;
    expect(result.courses[0]).toMatchObject({ credits: '2.25', letter: 'B' });
    expect(result.courses[1]).toMatchObject({ credits: '3', letter: null });
    expect(applyCreditKnowledge(read({ ...p, program: 'Architecture' }))).toBeNull();
    const wrapped = { ...p, program: 'Undergraduate studies in Political Science' };
    expect(applyCreditKnowledge(read(wrapped, input.courses))?.courses).toEqual(result.courses);
    expect(applyCreditKnowledge(read({ ...wrapped, program: wrapped.program + ' and Law' }))).toBeNull();
  });

  it('reconciles a document repair before converting and never converts twice', async () => {
    vi.resetModules();
    vi.stubEnv('GPA_AI_ENABLED', 'true');
    vi.stubEnv('OPENAI_API_KEY', 'unit-test');
    const first = { ...read({}, [row('D1', null), row('A1')]), printedCredits: '40' };
    const outputs = [first, { complete: true, repairs: [
      { row: 1, course: row('D1'), source: 'page one' },
    ], additions: [] }];
    const provider = vi.fn(async () => Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(outputs.shift()) }] },
    ] }));
    vi.stubGlobal('fetch', provider);
    const { extractTranscript } = await import('@/lib/gpa/extract');
    const { result, passes } = await extractTranscript(Buffer.from('file'), 'application/pdf', new AbortController().signal);
    expect(result.complete).toBe(true);
    expect(result.courses.map(c => [c.originalCredits, c.credits])).toEqual([['20','5'],['20','5']]);
    expect(passes).toBe(2);
  });

  it('resolves supported uploads before public research', async () => {
    vi.resetModules();
    vi.stubEnv('GPA_AI_ENABLED', 'true');
    vi.stubEnv('OPENAI_API_KEY', 'unit-test');
    const provider = vi.fn(async () => Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(read()) }] },
    ] }));
    vi.stubGlobal('fetch', provider);
    const { extractTranscript } = await import('@/lib/gpa/extract');
    const { result, passes } = await extractTranscript(Buffer.from('file'), 'application/pdf', new AbortController().signal);
    expect(result.sources?.[0]).toMatchObject({ rule: 'glasgow-scqf' });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(passes).toBe(1);
  });
});
