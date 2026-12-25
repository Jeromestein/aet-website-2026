import { describe, expect, it } from 'vitest';
import { courseRow } from '@/lib/gpa/courses';
import { validateCredits } from '@/lib/gpa/credit-validation';
import { estimate, methods, weightedRow } from '@/lib/gpa/estimate';
import type { Extraction } from '@/lib/gpa/review';

function row(grade: string, fields: Partial<Extraction['courses'][number]> = {}) {
  return courseRow(1, { name: 'Course', grade, letter: null, evidence: null, review: false, credits: null, ...fields });
}

describe('public GPA weights', () => {
  it('preserves the original column when no US conversion is available', () => {
    const transcript = { complete: true, courses: ['A', 'B'].map((grade, i) => ({
      name: 'Course', grade, credits: i ? '2' : '6', letter: null, evidence: null, review: false,
    })) };
    const rows = validateCredits(transcript, transcript).courses.map((c, i) => courseRow(i, c));
    expect(rows.map(r => r.credits)).toEqual(['', '']);
    expect(estimate(rows, false)).toMatchObject({ method: 'original', gpa: 3.75, gpaCredits: 8 });
    expect(estimate(rows, false, 'converted').gpa).toBeNull();
  });

  it('selects one usable column for the whole record and keeps the columns independent', () => {
    const a = row('A', { credits: '1', creditSource: 1, originalCredits: '6', hours: [{ kind: 'clock', amount: 20 }] });
    const b = row('B', { credits: '3', creditSource: 1, originalCredits: '2', hours: [{ kind: 'clock', amount: 40 }] });
    expect(estimate([a, b], false)).toMatchObject({ method: 'converted', gpa: 3.25 });
    expect(estimate([{ ...a, credits: '' }, b], false)).toMatchObject({ method: 'original', gpa: 3.75 });
    const hours = estimate([{ ...a, credits: '' }, { ...b, localWeight: '' }], false);
    expect(hours).toMatchObject({ method: 'hours', gpaCredits: 60, gradeAudit: { qualityPoints: 200 } });
    expect(hours.gpa).toBeCloseTo(200 / 60);
    expect(estimate([a, b], false, 'equal')).toMatchObject({ method: 'equal', gpa: 3.5, gpaCredits: 2 });
    expect(a.credits).toBe('1');
    expect(b.localWeight).toBe('2');
  });

  it('rejects mixed measurements both within courses and across courses', () => {
    const a = row('A', { hours: [{ kind: 'academic', amount: 25 }] });
    const b = row('C', { hours: [{ kind: 'clock', amount: 30 }] });
    const c = row('D', { hours: [{ kind: 'theory', amount: 20 }, { kind: 'clinical', amount: 18 }] });
    for (const other of [b, c]) {
      expect(estimate([a, other], false)).toMatchObject({ gpa: null, mixed: true });
      expect(estimate([a, other], false, 'hours').gpa).toBeNull();
    }
    const local = row('A', { originalUnit: 'local', originalCredits: '6' });
    const ects = row('B', { originalUnit: 'ects', originalCredits: '3' });
    expect(estimate([local, ects], false)).toMatchObject({ gpa: null, mixed: true });
  });

  it('does not count a missing pass weight as earned credit or block the graded denominator', () => {
    const rows = [row('A', { credits: '2' }), row('P'), row('T'), row('CR')];
    expect(estimate(rows, false)).toMatchObject({ gpa: 4, unknownTotal: true, gpaCredits: 2, totalCredits: null });
    expect(estimate(rows.slice(1), false).gpa).toBeNull();
  });

  it('requires consent for equal weighting and keeps failures, exclusions and zero weights straight', () => {
    const rows = [row('A'), row('WF'), row('F'), row('A+', { originalCredits: '0' }),
      row('A', { credits: '0' }), row('CR'), row('T'), row('P'), { ...row('D'), mapped: 'exclude' as const }];
    expect(estimate(rows, false).gpa).toBeNull();
    const result = estimate(rows, false, 'equal');
    expect(result.gpaCredits).toBe(3);
    expect(result.gpa).toBeCloseTo(4 / 3);
    expect(result.gradeAudit?.qualityPoints).toBe(4);
    expect(weightedRow(rows[1], 'equal').credits).toBe('1');
  });

  it.each(methods)('keeps unresolved grades, names and incomplete lists blocked in %s mode', method => {
    const a = row('A', { credits: '1', hours: [{ kind: 'academic', amount: 60 }] });
    expect(estimate([a], false, method).gpa).toBe(4);
    expect(estimate([a], true, method).gpa).toBeNull();
    expect(estimate([a, { ...a, grade: '' }], false, method).gpa).toBeNull();
    expect(estimate([a, { ...a, name: '' }], false, method).gpa).toBeNull();
    expect(estimate([a, { ...a, grade: '81', mapped: '' }], false, method).gpa).toBeNull();
  });
});
