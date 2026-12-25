import { countsForGPA, GRADE_POINTS, normalizeGrade, parseGradePoints, type Grade } from '@/lib/crm/gpa';
import { reconcileGrades, weightedTotals } from './totals';
import type { Extraction } from './extract';

export const pendingMark = /^(?:IP|IPR|NG|W|INC|INCOMPLETE|IN[ -]PROGRESS|WITHDRAWN|NO (?:RECORDED )?GRADE)$/i;

export type Course = {
  id: number;
  name: string;
  credits: string;
  grade: string;
  mapped: Grade | 'exclude' | '';
  evidence: string;
  review: boolean;
  gradeSource?: number;
  scaleBasis?: string;
  manualGrade?: boolean;
  creditSource?: number;
  creditBasis?: string;
  originalCredits?: string | null;
  originalUnit?: string;
  localWeight?: string;
  hourWeight?: string;
  hourKind?: string;
};

export function gradeFromText(text: string): Grade | null {
  const value = text.normalize('NFKC').trim().replace(/[−–]/g, '-');
  if (['通过', '合格', 'APROBADO'].includes(value.toUpperCase())) return 'P';
  if (['不通过', '不合格', '不及格', 'REPROBADO'].includes(value.toUpperCase())) return 'F';
  return normalizeGrade(value);
}

export function courseRow(id: number, input?: Extraction['courses'][number]): Course {
  const grade = input?.grade?.trim() ?? '';
  const direct = gradeFromText(grade);
  const evidence = input?.evidence?.trim() ?? '';
  const pending = pendingMark.test(grade);
  const parts = input?.hours ?? [];
  const original = input?.creditSource || input?.originalCredits != null ? input?.originalCredits : input?.credits;
  const mapped = grade && !pending && evidence && input?.letter ? normalizeGrade(input.letter) : null;
  return {
    id, name: input?.name?.trim() ?? '', credits: input?.credits?.trim() ?? '', grade,
    mapped: pending && input?.excludePending ? 'exclude' : direct ?? mapped ?? '',
    evidence: !direct && mapped ? evidence : '',
    gradeSource: input?.gradeSource, creditSource: input?.creditSource,
    creditBasis: input?.creditBasis, originalCredits: input?.originalCredits,
    originalUnit: input?.originalUnit ?? (input?.credits && !input.creditSource ? 'native' : undefined),
    localWeight: original && Number.isFinite(parseGradePoints(original)) ? original.trim() : '',
    hourWeight: parts.length === 1 ? String(parts[0].amount) : '',
    hourKind: parts.length === 1 ? parts[0].kind : parts.length ? 'mixed' : undefined,
    review: !!input?.review || !!(direct && mapped && direct !== mapped),
  };
}

export function assessCourse(row: Course) {
  const credits = parseGradePoints(row.credits);
  const excluded = row.mapped === 'exclude';
  const missing = {
    name: !excluded && !row.name.trim(),
    credits: !excluded && (!Number.isFinite(credits) || credits > 9999),
    grade: !excluded && !row.grade.trim(),
    mapped: !row.mapped,
  };
  const invalid = Object.values(missing).some(Boolean);
  const needsReview = !excluded && row.review;
  const points = row.mapped && row.mapped !== 'exclude' && countsForGPA(row.mapped) ? GRADE_POINTS[row.mapped] : null;
  return { credits, points, missing, invalid, needsReview, excluded };
}

export function courseSummary(rows: Course[], incomplete: boolean) {
  const attempts: { credits: number; letter: Grade }[] = [];
  let invalidCount = 0, reviewCount = 0;
  for (const row of rows) {
    const { credits, invalid, needsReview } = assessCourse(row);
    if (row.mapped === 'exclude') continue;
    if (invalid) { invalidCount++; continue; }
    // Uncertain but usable values belong in the estimate, including their credits.
    if (needsReview) reviewCount++;
    if (row.mapped) attempts.push({ credits, letter: row.mapped });
  }
  const totals = weightedTotals(attempts);
  const { totalCredits, gpaCredits, gpa } = totals;
  const gradeAudit = !incomplete && !invalidCount && rows.length ? reconcileGrades(attempts, totals) : null;
  const ready = gradeAudit?.reconciled === true;
  return {
    invalidCount, reviewCount, ready, gradeAudit,
    totalCredits: ready ? totalCredits : null, gpaCredits: ready ? gpaCredits : null,
    gpa: ready ? gpa : null,
  };
}
