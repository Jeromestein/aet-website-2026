import { describe, expect, it } from 'vitest';
import { calculateGPA, formatGPASummary, parseGradePoints } from '../lib/crm/gpa';

describe('legacy AET transcript GPA', () => {
  it('accepts the original space/tab examples and multiword course names', () => {
    const { result, issues } = calculateGPA('College English 2.50 C\nAdvanced Mathematics\t3.00\tB+');
    expect(issues).toEqual([]);
    expect(result?.finalGPA).toBeCloseTo(15.05 / 5.5, 10);
    expect(result?.totalCredits).toBe(5.5);
    expect(formatGPASummary(result!)).toContain('Final GPA: 2.736364');
    expect(formatGPASummary(result!)).toContain('Final Total Credits/Units: 5.500');
  });
  it('keeps the original A+ and plus/minus points instead of the 4.0 modal scale', () => {
    const cases = [['A+',4.35],['A',4],['A-',3.65],['B+',3.35],['B',3],['B-',2.65],['C+',2.35],['C',2],['C-',1.65],['D+',1.35],['D',1],['D-',0.65]] as const;
    for (const [grade, points] of cases) expect(calculateGPA(`Course 3 ${grade}`).result?.finalGPA).toBeCloseTo(points, 10);
  });
  it('applies a custom scale to the weighted GPA without changing the default or credit totals', () => {
    const input = 'English 3 A+\nMath 1 A\nLab 2 CR';
    const original = calculateGPA(input).result!;
    for (const [points, gpa] of [[4.2, '4.150000'], [4, '4.000000'], [0, '1.000000']] as const) {
      const result = calculateGPA(input, { 'A+': points }).result!;
      expect(formatGPASummary(result)).toBe(formatGPASummary(original).replace('4.262500', gpa));
    }
    expect(calculateGPA(input, {}).result).toEqual(original);
    expect(calculateGPA(input).result?.finalGPA).toBeCloseTo(4.2625);
  });
  it('shares the failure value and keeps credit-only grades out of a custom GPA', () => {
    const input = 'A 2 fail\nB 1 wf\nC 3 B+\nD 2 p\nE 3 t';
    const { result } = calculateGPA(input, { F: 0.5, 'B+': 3.25 });
    expect(result).toMatchObject({ gpaCredits: 6, totalCredits: 11, finalGPA: 1.875 });
    expect(formatGPASummary(result!)).toContain('F/WF\t2\t\t3.00');
  });
  it('accepts decimal points and commas but never calculates with an invalid scale', () => {
    expect(parseGradePoints('4.20')).toBe(4.2);
    expect(parseGradePoints('4,0')).toBe(4);
    expect(parseGradePoints('.5')).toBe(0.5);
    for (const value of ['', ' ', '4x', '-2', '1e3', '.', '4.2.0']) {
      expect(parseGradePoints(value)).toBeNaN();
    }
    for (const value of [NaN, Infinity, -1]) {
      expect(calculateGPA('Math 3 A+', { 'A+': value })).toMatchObject({ result: null, issues: [{ line: 0 }] });
    }
  });
  it('counts failures in GPA, excludes credit-only grades, and combines distribution aliases', () => {
    const { result, issues } = calculateGPA('Math 3 A+\r\nScience 3 a-\r\nEnglish 2 Fail\r\nHistory 1 wf\r\nLab 4 Pass\r\nArt 2 CREDIT\r\nTransfer 3 t\r\n');
    expect(issues).toEqual([]);
    expect(result).toMatchObject({totalCredits:18,gpaCredits:9,courseCount:7});
    expect(result?.finalGPA).toBeCloseTo(24 / 9, 10);
    const summary = formatGPASummary(result!);
    expect(summary).toContain('Final GPA: 2.666667');
    expect(summary).toContain('F/WF\t2\t\t3.00');
    expect(summary).toContain('P/CR\t2\t\t6.00');
    expect(summary).not.toContain('\nT\t');
  });
  it('handles blank lines, extra whitespace, numbered course names and zero credits', () => {
    const { result, issues } = calculateGPA('\n MATH 101   2.50   b+ \n\nPhysics 201\t0\tF\nBiology 3.5 units A');
    expect(issues).toEqual([]);
    expect(result).toMatchObject({totalCredits:6,gpaCredits:6,courseCount:3});
    expect(result?.finalGPA).toBeCloseTo(22.375 / 6, 10);
  });
  it('matches the legacy zero-GPA result when no GPA-eligible credits exist', () => {
    const result = calculateGPA('Lab 3 P\nArt 2 CR\nTransfer 1 T').result!;
    expect(result).toMatchObject({finalGPA:0,gpaCredits:0,totalCredits:6});
    expect(formatGPASummary(result)).toContain('Final GPA: 0.000000');
  });
  it('reports malformed rows rather than silently calculating an incomplete result', () => {
    for (const line of ['Course 3 unknown','Course -3 A','Course 3oops A','Course NaN A','Course Infinity A','3 A','Course A']) {
      const value = calculateGPA('Valid Course 3 A\n\n' + line);
      expect(value.result, line).toBeNull();
      expect(value.issues, line).toEqual([expect.objectContaining({line:3})]);
    }
  });
  it('does not present empty input as a calculated GPA', () => {
    expect(calculateGPA(' \n\t')).toMatchObject({result:null,issues:[{line:0}]});
  });
  it('matches the complete aet-app summary for a single three-credit B+ course', () => {
    const summary = formatGPASummary(calculateGPA('English 3 B+').result!);
    const rule = '-'.repeat(46);
    const grades = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F/WF', 'P/CR'];
    expect(summary).toBe([
      '======   GPA SUMMARY  ====== ',
      'Final GPA: 3.350000 ',
      'Final Total Credits/Units: 3.000 ',
      rule + ' ',
      '      Occurrences    Subtotal Course Credits ',
      rule + ' ',
      ...grades.flatMap(grade => [
        grade + (grade === 'B+' ? '\t1\t\t3.00\t  ' : '\t0\t\t0.00\t  '), rule,
      ]),
    ].join('\n'));
  });
});
