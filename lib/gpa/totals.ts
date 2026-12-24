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
