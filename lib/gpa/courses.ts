import { countsForGPA, GRADE_POINTS, normalizeGrade, parseGradePoints, type Grade } from '@/lib/crm/gpa';
import type { Extraction } from './extract';

export type Course = {
  id: number;
  name: string;
  credits: string;
  grade: string;
  mapped: Grade | 'exclude' | '';
  evidence: string;
  review: boolean;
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
  const mapped = grade && evidence && input?.letter ? normalizeGrade(input.letter) : null;
  return {
    id, name: input?.name?.trim() ?? '', credits: input?.credits?.trim() ?? '', grade,
    mapped: direct ?? mapped ?? '', evidence: !direct && mapped ? evidence : '',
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
  let totalCredits = 0, gpaCredits = 0, weighted = 0, invalidCount = 0, reviewCount = 0;
  for (const row of rows) {
    const { credits, points, invalid, needsReview, excluded } = assessCourse(row);
    if (excluded) continue;
    if (invalid) { invalidCount++; continue; }
    // Uncertain but usable values belong in the estimate, including their credits.
    if (needsReview) reviewCount++;
    totalCredits += credits;
    if (points !== null) {
      weighted += credits * points;
      gpaCredits += credits;
    }
  }
  const ready = !incomplete && !invalidCount && rows.length > 0;
  return {
    invalidCount, reviewCount, ready,
    totalCredits: ready ? totalCredits : null, gpaCredits: ready ? gpaCredits : null,
    gpa: ready && gpaCredits > 0 ? weighted / gpaCredits : null,
  };
}
