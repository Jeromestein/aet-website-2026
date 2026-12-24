import { describe, expect, it } from 'vitest';
import { evaluateProgram } from '@/lib/gpa/evaluate';
import { matchGrade, parseGradeKey } from '@/lib/gpa/grade-key';

const rule = { id: 'lecture', from: 1, to: 1, unit: 'semester credits', source: 'catalog p. 1' };
const course = (grade: string, units: number, repeatGroup?: string) =>
  ({ name: 'Methods', grade, units, repeatGroup, rule: rule.id, source: 'transcript p. 2' });
const program = { program: 'Example', unit: 'us_semester_credit', complete: true, creditRules: [rule] };
const gradeKey = { source: 'p. 3', bands: ['80–89 = B', 'A− 90-94', '95 - 100 A'] };

describe('published grade intervals', () => {
  it('matches printed boundaries, decimal commas and percentages without extending a band', () => {
    const bands = parseGradeKey(gradeKey.bands);
    expect(matchGrade(bands, '８０')).toMatchObject({ letter: 'B', evidence: '80–89 = B' });
    expect(matchGrade(bands, '89.5')).toBeUndefined();
    expect(matchGrade(bands, '91,5')).toMatchObject({ letter: 'A-' });
    expect(matchGrade(bands, '100%')).toMatchObject({ letter: 'A' });
    expect(matchGrade(bands, '101')).toBeUndefined();
    expect(matchGrade(bands, '9/10')).toBeUndefined();
  });

  it('rejects overlapping, inverted, unbounded or unsupported bands', () => {
    for (const lines of [['80-90 B', '90-100 A'], ['100-90 A'], ['above 90 A'], ['60-69 O']]) {
      expect(parseGradeKey(lines)).toBeNull();
    }
  });
});

describe('reviewed single-program GPA', () => {
  it('rounds each course only when the evaluation specifically calls for it', () => {
    const load = { ...rule, unit: 'local units', from: 40, to: 16 };
    const courses = [course('B', 5), ...Array(3).fill(course('B', 7)), course('C', 6),
      ...Array(2).fill(course('C', 5)), ...Array(14).fill(course('C', 7))];
    const run = (roundTo?: string) => evaluateProgram({ ...program, creditRules: [{ ...load, roundTo }], courses });
    const rounded = run('0.25');
    expect(rounded.allAttempts?.gpaCredits).toBe(55.25);
    expect(run().allAttempts?.gpaCredits).toBeCloseTo(56);
    expect(rounded.allAttempts?.gpa?.toFixed(2)).toBe('2.19');
    expect(run().allAttempts?.gpa?.toFixed(2)).toBe('2.19');
    expect(rounded.highestGrade).toBeNull();
  });

  it('uses separate weights for different activities and keeps pass units outside GPA', () => {
    const result = evaluateProgram({ ...program, gradeKey, creditRules: [rule,
      { ...rule, id: 'clinical', from: 2, unit: 'clinical units', source: 'practice guide p. 8' }],
    courses: [course('95', 3), { ...course('80', 4), rule: 'clinical' }, course('Pass', 7),
      { ...course('IP', 6), excludeReason: 'In progress at transcript date' }] });
    expect(result.rows[1]).toMatchObject({ letter: 'B', credits: 2, band: '80–89 = B',
      creditSource: 'practice guide p. 8', gradeSource: 'p. 3' });
    expect(result.allAttempts).toEqual({ totalCredits: 12, gpaCredits: 5, qualityPoints: 18, gpa: 3.6 });
  });

  it('does not report a complete GPA on missing, conflicting or unconfirmed evidence', () => {
    const other = course('B', 3);
    for (const suspect of [
      { ...other, units: null }, { ...other, rule: 'unknown' }, { ...other, review: true },
      { ...other, grade: null }, { ...other, grade: 'IP' }, { ...other, grade: '89.5' },
      { ...other, grade: '95', conversion: { letter: 'C', source: 'different key' } },
    ]) {
      const result = evaluateProgram({ ...program, gradeKey, courses: [other, suspect] });
      expect(result.allAttempts).toBeNull();
      expect(result.issues[0].row).toBe(2);
    }
    expect(evaluateProgram({ ...program, complete: false, courses: [other] }).allAttempts).toBeNull();
    expect(() => evaluateProgram({ ...program, creditRules: [rule, rule], courses: [other] })).toThrow();
    expect(() => evaluateProgram({ ...program, courses: [{ ...other, source: ' ' }] })).toThrow();
  });

  it('keeps failures and only offers an alternative for identified repeated attempts', () => {
    const courses = [course('F', 3, 'M'), course('B', 3, 'M'), course('P', 1), course('B', 3)];
    const result = evaluateProgram({ ...program, courses });
    expect(result.allAttempts).toEqual({ totalCredits: 10, gpaCredits: 9, qualityPoints: 18, gpa: 2 });
    expect(result.highestGrade).toMatchObject({ gpa: 3, gpaCredits: 6, omittedRows: [1] });
    const tied = evaluateProgram({ ...program, courses: [...courses, course('B', 4, 'M')] });
    expect(tied.highestGrade).toBeNull();
    expect(tied.repeatIssue).toBe('tied_grades_different_weights');
    expect(tied.allAttempts).not.toBeNull();
  });

  it('distinguishes a grade of zero, no GPA credits and an explicit historical scale', () => {
    const gpa = (grade: string) => evaluateProgram({ ...program, courses: [course(grade, 3)] }).allAttempts?.gpa;
    expect(gpa('WF')).toBe(0);
    expect(gpa('T')).toBeNull();
    expect(evaluateProgram({ ...program, courses: [course('A+', 3)],
      historicalScale: { source: 'historic report p. 2', points: { 'A+': 4 } } }).allAttempts?.gpa).toBe(4);
    expect(gpa('A+')).toBeCloseTo(4.35);
  });
});
