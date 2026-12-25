import { describe, expect, it, vi } from 'vitest';
import { applyGradeScale, matchScale, undoGradeScale } from '@/lib/gpa/grade-choice';
import { recommendGradeScale } from '@/lib/gpa/grade-scales';
import { courseRow } from '@/lib/gpa/courses';
import { estimate } from '@/lib/gpa/estimate';
import type { Reading } from '@/lib/gpa/review';

vi.mock('server-only', () => ({}));

type Profile = NonNullable<Reading['context']>;
const context: Profile = { country: 'CA', level: 'undergraduate', discipline: 'sciences', scale: '100',
  institution: 'McGill University', unit: 'local', year: 2024 };
const row = { name: 'Course', credits: '3', letter: null, evidence: null, grade: '85', review: false };
const reading: Reading = { complete: true, context, courses: [row] };
function recommend(profile: Partial<Profile>, grade = '85') {
  return recommendGradeScale({ ...reading, context: { ...context, institution: null, ...profile }, courses: [{ ...row, grade }] });
}

describe('suggested grade scales', () => {
  it('uses the school and level before a regional comparison and leaves silent gaps', () => {
    const school = recommendGradeScale(reading)!;
    expect(school.id).toBe('mcgill');
    expect(matchScale(school, '81')?.letter).toBe('A-');
    expect(matchScale(school, '84.7')).toBeUndefined();
    const cegep = recommend({ institution: 'Vanier College' })!;
    expect(cegep.id).toBe('cegep');
    expect(matchScale(cegep, '81')?.letter).toBe('A-');
    expect(matchScale(cegep, '90')?.letter).toBe('A+');
    const secondary = recommend({ level: 'secondary', program: 'Québec Secondary' })!;
    expect(matchScale(secondary, '81')?.letter).toBe('A');
    expect(recommend({ level: 'secondary', program: 'Ontario' })).toBeUndefined();
    expect(recommend({ institution: 'McGill University Annex' })).toBeUndefined();
    expect(recommend({ institution: 'McGill University', country: 'GB' })).toBeUndefined();
    expect(recommend({ institution: 'Vanier College', level: 'secondary' })).toBeUndefined();
  });

  it('uses compatible numeric ranges without rounding or rescaling other denominators', () => {
    const china = recommend({ country: 'CN' })!;
    expect(matchScale(china, '良好')?.letter).toBe('B');
    expect(matchScale(china, '89,99%')?.letter).toBe('B');
    expect(matchScale(china, '89.999')).toBeUndefined();
    expect(matchScale(china, '16/20')).toBeUndefined();
    expect(recommend({ country: 'CN', scale: 'unknown' })).toBeUndefined();
    const italy = recommend({ country: 'IT', scale: '30' }, '30 e lode')!;
    expect(matchScale(italy, '30 e lode')?.letter).toBe('A+');
    expect(matchScale(italy, '27/30')?.letter).toBe('A');
    expect(matchScale(italy, '27%')).toBeUndefined();
    expect(recommend({ country: 'IT', level: 'secondary', scale: '30' }, '26')).toBeUndefined();
    expect(matchScale(recommend({ country: 'DE', scale: '5' }, '2.0')!, '4,1')?.letter).toBe('F');
    expect(matchScale(recommend({ country: 'FR', scale: '20' }, '14')!, '12')?.letter).toBe('B');
    expect(matchScale(recommend({ country: 'JP' })!, '秀')?.letter).toBe('A+');
  });

  it('asks about an unprinted percentage scale only for compatible evidence and scope', () => {
    const profile = { ...context, institution: null, region: 'Québec', level: 'secondary', scale: 'unknown' } as const;
    const propose = (...marks: string[]) => recommendGradeScale({ complete: true,
      context: profile, courses: marks.map(grade => ({ ...row, grade })) });
    expect(propose('73', '85')).toMatchObject({ id: 'quebec', checkPercent: true });
    expect(propose('73', '73')).toBeUndefined();
    expect(propose('73', '85', '26/30')).toBeUndefined();
    expect(propose('73', '85', '105')).toBeUndefined();
    expect(recommend({ ...context, region: 'Ontario' })).toBeUndefined();
    expect(recommend({ country: 'CN', scale: 'descriptive' }, '良')?.id).toBe('china');
  });

  it('respects the document key and contradictory row evidence', () => {
    expect(recommendGradeScale({ ...reading, printedKey: ['0-59 F'] })).toBeUndefined();
    expect(recommendGradeScale({ ...reading, courses: [row,
      { ...row, grade: '90', letter: 'B', evidence: 'B as printed' }] })).toBeUndefined();
  });

  it('fills only applicable rows, keeps every raw mark, and undoes only untouched suggestions', () => {
    const source = recommendGradeScale(reading)!;
    const rows = ['90', '75', '75', 'IP', 'W', 'NG', 'P', 'F', '', '99', '80', '60', 'T'].map((grade, i) =>
      courseRow(i, { ...row, grade }));
    rows[9].mapped = 'exclude';
    rows[10].mapped = 'D';
    rows[11].manualGrade = true;
    const updated = applyGradeScale(rows, source);
    expect(updated.map(r => r.mapped)).toEqual(['A','B+','B+','','','','P','F','','exclude','D','','T']);
    expect(updated.map(r => r.grade)).toEqual(rows.map(r => r.grade));
    expect(estimate(rows.slice(0, 2), false).gpa).toBeNull();
    expect(estimate(updated.slice(0, 2), false).gpa).toBeCloseTo(3.675);
    expect(estimate(updated, false, 'equal').gpa).toBeNull();
    expect(applyGradeScale(updated, source)).toEqual(updated);
    updated[1] = { ...updated[1], mapped: 'C', manualGrade: true, scaleBasis: undefined };
    const undone = undoGradeScale(updated);
    expect(undone.map(r => r.mapped).slice(0, 3)).toEqual(['', 'C', '']);
    expect(undone[10].mapped).toBe('D');
  });
});
