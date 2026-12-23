import { describe, expect, it } from 'vitest';
import { calculateGPA, GRADE_POINTS } from '@/lib/crm/gpa';
import { assessCourse, courseRow, courseSummary, gradeFromText, type Course } from '@/lib/gpa/courses';

function row(credits: string, grade: string): Course {
  return courseRow(1, { name: 'Course 101', credits, grade, letter: null, evidence: null, review: false });
}

describe('editable GPA worksheet', () => {
  it('agrees with the staff tool on all AET grades and aliases', () => {
    const grades = [...Object.keys(GRADE_POINTS), 'PASS', 'credit', 'fail'];
    const rows = grades.map((grade, index) => row(String(index + 0.5), grade));
    const input = rows.map(item => [item.name, item.credits, item.grade].join('\t')).join('\n');
    const original = calculateGPA(input).result!;
    expect(courseSummary(rows, false)).toMatchObject({
      gpa: original.finalGPA, totalCredits: original.totalCredits, gpaCredits: original.gpaCredits, reviewCount: 0,
    });
    expect(gradeFromText('Ａ−')).toBe('A-');
    expect(gradeFromText('通过')).toBe('P');
  });

  it('recalculates edited rows, counts failed courses and distinguishes exclusions from credit-only passes', () => {
    const rows = [row('4', 'A'), row('3', 'B+'), row('1,5', 'P'), row('2', 'A-')];
    expect(courseSummary(rows, false).gpa).toBeCloseTo(33.35 / 9);
    rows[1] = row('4', 'A+');
    expect(courseSummary(rows, false).gpa).toBeCloseTo(4.07);
    rows.push(row('2', 'WF'));
    expect(courseSummary(rows, false)).toMatchObject({ gpaCredits: 12, totalCredits: 13.5 });
    rows[4].mapped = 'exclude';
    expect(courseSummary(rows, false)).toMatchObject({ gpaCredits: 10, totalCredits: 11.5 });
    expect(courseSummary([row('1', 'F')], false).gpa).toBe(0);
    expect(courseSummary([row('1', 'P'), row('0', 'A')], false).gpa).toBeNull();
  });

  it('requires a documented conversion or user selection for numeric grades', () => {
    const raw = { name: 'Calculus', grade: '95', credits: '3', letter: 'A', evidence: null, review: false };
    const course = courseRow(1, raw);
    expect(course.mapped).toBe('');
    expect(courseSummary([course], false).gpa).toBeNull();
    course.mapped = 'B+';
    expect(courseSummary([course], false).gpa).toBeCloseTo(3.35);
    const converted = courseRow(1, { ...raw, evidence: '90-100 = A' });
    expect(converted).toMatchObject({ grade: '95', mapped: 'A', evidence: '90-100 = A' });
    expect(courseSummary([converted], false).gpa).toBe(4);
  });

  it('includes flagged courses after file confirmation without a second approval', () => {
    const rows = [row('4', 'A'), ...['B', 'C', 'P'].map(grade => ({ ...row('2', grade), review: true }))];
    expect(courseSummary(rows, true)).toMatchObject({ gpa: null, ready: false });
    const confirmed = courseSummary(rows, false);
    expect(confirmed).toMatchObject({
      gpa: 3.25, totalCredits: 10, gpaCredits: 8, ready: true, invalidCount: 0, reviewCount: 3,
    });
    rows[1].review = false;
    expect(courseSummary(rows, false)).toEqual({ ...confirmed, reviewCount: 2 });
    rows[2].mapped = 'exclude';
    expect(courseSummary(rows, false)).toMatchObject({ gpaCredits: 6, totalCredits: 8, reviewCount: 1 });
  });

  it('withholds incomplete results and never silently drops an invalid row', () => {
    const valid = row('3', 'A');
    for (const invalid of [courseRow(2), row('', 'B'), row('-2', 'A'), row('1e3', 'A'), row('2', 'W'),
      { ...valid, review: true, credits: '' }, { ...valid, name: ' ' }, { ...valid, grade: '' }]) {
      expect(assessCourse(invalid).invalid).toBe(true);
      expect(courseSummary([valid, invalid], false)).toMatchObject({ gpa: null, invalidCount: 1, reviewCount: 0 });
    }
    expect(courseSummary([valid], true)).toMatchObject({ gpa: null, ready: false });
    expect(courseSummary([], false).gpa).toBeNull();
  });
});
