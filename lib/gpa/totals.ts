import { countsForGPA, GRADE_POINTS, type Grade } from '@/lib/crm/gpa';

type Attempt = { credits: number; letter: Grade };

// Shared by the editable worksheet and the reviewed program evaluator.
export function weightedTotals(attempts: Attempt[], scale: Record<Grade, number> = GRADE_POINTS) {
  let totalCredits = 0, gpaCredits = 0, qualityPoints = 0;
  for (const t of attempts) {
    totalCredits += t.credits;
    if (!countsForGPA(t.letter)) continue;
    gpaCredits += t.credits;
    qualityPoints += t.credits * scale[t.letter];
  }
  return { totalCredits, gpaCredits, qualityPoints, gpa: gpaCredits > 0 ? qualityPoints / gpaCredits : null };
}

// Reconstruct the denominator and quality points by grade independently of
// the row-order calculation. Preserve unrounded weights, including failures.
export function reconcileGrades(attempts: Attempt[], totals: ReturnType<typeof weightedTotals>) {
  const byGrade: Partial<Record<Grade, { credits: number; qualityPoints: number }>> = {};
  let creditOnly = 0;
  for (const { letter, credits } of attempts) {
    if (!countsForGPA(letter)) { creditOnly += credits; continue; }
    const group = byGrade[letter] ??= { credits: 0, qualityPoints: 0 };
    group.credits += credits;
    group.qualityPoints = group.credits * GRADE_POINTS[letter];
  }
  let graded = 0, points = 0;
  for (const group of Object.values(byGrade)) {
    graded += group.credits;
    points += group.qualityPoints;
  }
  const same = (a: number, b: number) => Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(b));
  const reconciled = same(graded + creditOnly, totals.totalCredits) && same(graded, totals.gpaCredits) &&
    same(points, totals.qualityPoints) && (graded > 0
      ? totals.gpa !== null && same(points / graded, totals.gpa)
      : totals.gpa === null);
  return { byGrade, creditOnly, qualityPoints: points, reconciled };
}
