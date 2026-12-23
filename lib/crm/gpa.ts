// Compatibility with AET App's GPACalculator.tsx, including its 4.35 scale.
export const DEFAULT_SCALE = {
  'A+': 4.35, A: 4, 'A-': 3.65, 'B+': 3.35, B: 3, 'B-': 2.65,
  'C+': 2.35, C: 2, 'C-': 1.65, 'D+': 1.35, D: 1, 'D-': 0.65,
  F: 0,
} as const;
export type ScaleGrade = keyof typeof DEFAULT_SCALE;
export const SCALE_GRADES = Object.keys(DEFAULT_SCALE) as ScaleGrade[];
export const GRADE_POINTS = { ...DEFAULT_SCALE, WF: DEFAULT_SCALE.F, P: 0, CR: 0, T: 0 } as const;
export type Grade = keyof typeof GRADE_POINTS;
const aliases: Record<string, string> = { FAIL: 'F', PASS: 'P', CREDIT: 'CR' };
const creditOnly = new Set<Grade>(['P', 'CR', 'T']);
export function normalizeGrade(value: string): Grade | null {
  const raw = value.trim().toUpperCase();
  const grade = Object.hasOwn(aliases, raw) ? aliases[raw] : raw;
  return Object.hasOwn(GRADE_POINTS, grade) ? grade as Grade : null;
}
export function countsForGPA(grade: Grade) {
  return !creditOnly.has(grade);
}
export type GPAResult = {
  finalGPA: number;
  totalCredits: number;
  gpaCredits: number;
  courseCount: number;
  gradeDistribution: Record<Grade, { count: number; credits: number }>;
};
export type GPAIssue = { line: number; message: string };

export function parseGradePoints(value: string) {
  const decimal = value.trim().replace(',', '.');
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(decimal) ? Number(decimal) : NaN;
}

export function calculateGPA(input: string, overrides: Partial<Record<ScaleGrade, number>> = {}): { result: GPAResult | null; issues: GPAIssue[] } {
  const scale = { ...DEFAULT_SCALE, ...overrides };
  const invalid = SCALE_GRADES.find(grade => !Number.isFinite(scale[grade]) || scale[grade] < 0);
  if (invalid) return { result: null, issues: [{ line: 0, message: `Enter non-negative grade points for ${invalid}.` }] };
  const points = { ...GRADE_POINTS, ...scale, WF: scale.F };
  const issues: GPAIssue[] = [];
  const distribution = Object.fromEntries(Object.keys(GRADE_POINTS).map(grade => [grade, { count: 0, credits: 0 }])) as GPAResult['gradeDistribution'];
  let totalCredits = 0, gpaCredits = 0, totalPoints = 0, courseCount = 0;
  input.split(/\r\n?|\n/).forEach((line, index) => {
    if (!line.trim()) return;
    let parts = line.trim().split('\t');
    if (parts.length !== 3) parts = line.trim().split(/\s+/);
    const grade = normalizeGrade(parts.at(-1)!);
    if (parts.length < 3 || !grade) {
      issues.push({ line: index + 1, message: 'Use Course name, Credits, then a supported letter grade, separated by tabs or spaces.' });
      return;
    }
    // Like the original, scan backwards for credits before the final grade.
    let creditIndex = parts.length - 2;
    while (creditIndex > 0 && !/^[+-]?(?:\d|\.\d)/.test(parts[creditIndex].trim())) creditIndex--;
    const token = parts[creditIndex].trim();
    const credits = Number(token);
    if (creditIndex === 0 || !parts.slice(0, creditIndex).join(' ').trim() ||
        !/^[+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(token) || !Number.isFinite(credits)) {
      issues.push({ line: index + 1, message: 'Enter a course name and non-negative numeric credits (for example, 2.50).' });
      return;
    }
    totalCredits += credits;
    if (countsForGPA(grade)) { gpaCredits += credits; totalPoints += credits * points[grade]; }
    distribution[grade].count++;
    distribution[grade].credits += credits;
    courseCount++;
  });
  if (!courseCount && !issues.length) issues.push({ line: 0, message: 'Enter at least one course before calculating.' });
  if (![totalCredits, gpaCredits, totalPoints].every(Number.isFinite)) issues.push({ line: 0, message: 'Credit totals are too large. Check your input.' });
  // Do not silently omit malformed transcript rows from an apparently complete GPA.
  if (issues.length) return { result: null, issues };
  return { result: { finalGPA: gpaCredits > 0 ? totalPoints / gpaCredits : 0, totalCredits, gpaCredits, courseCount, gradeDistribution: distribution }, issues };
}

export function formatGPASummary(result: GPAResult): string {
  // Match aet-app's fixed transcript layout, including tabs and trailing spaces.
  // Transfer credits contribute to the total without a separate distribution row.
  const separator = '----------------------------------------------';
  const rows: [string, Grade[]][] = SCALE_GRADES.filter(grade => grade !== 'F').map(grade => [grade, [grade]]);
  rows.push(['F/WF', ['F', 'WF']], ['P/CR', ['P', 'CR']]);
  return [
    '======   GPA SUMMARY  ====== ',
    `Final GPA: ${result.finalGPA.toFixed(6)} `,
    `Final Total Credits/Units: ${result.totalCredits.toFixed(3)} `,
    separator + ' ',
    '      Occurrences    Subtotal Course Credits ',
    separator + ' ',
    ...rows.flatMap(([label, grades]) => {
      const count = grades.reduce((sum, grade) => sum + result.gradeDistribution[grade].count, 0);
      const credits = grades.reduce((sum, grade) => sum + result.gradeDistribution[grade].credits, 0);
      return [`${label}\t${count}\t\t${credits.toFixed(2)}\t  `, separator];
    }),
  ].join('\n');
}
