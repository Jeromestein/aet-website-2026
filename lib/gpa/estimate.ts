import { countsForGPA, parseGradePoints } from '@/lib/crm/gpa';
import { courseSummary, type Course } from './courses';

export const methods = ['converted', 'original', 'hours', 'equal'] as const;
export type Method = typeof methods[number];

function creditOnly(row: Course) {
  return row.mapped && row.mapped !== 'exclude' && !countsForGPA(row.mapped);
}

// Project one consistent weight column for the entire program. Never fill
// isolated gaps with another unit or with a synthetic one-credit course.
export function weight(row: Course, method: Method) {
  switch (method) {
    case 'converted': return row.credits;
    case 'original': return row.localWeight ?? '';
    case 'hours': return row.hourWeight ?? '';
    case 'equal':
      if (row.mapped === 'exclude' || creditOnly(row)) return '0';
      return parseGradePoints(row.credits) === 0 || parseGradePoints(row.localWeight ?? '') === 0 ? '0' : '1';
  }
}

export function weightedRow(row: Course, method: Method) {
  const value = weight(row, method);
  // A pass with unknown credits cannot change the GPA. Withhold its total.
  return { ...row, credits: !value && creditOnly(row) ? '0' : value };
}

function incompatible(rows: Course[], method: Method) {
  if (method === 'hours') {
    const kinds = new Set(rows.map(row => row.hourKind).filter(Boolean));
    return kinds.has('mixed') || kinds.size > 1;
  }
  if (method === 'original') {
    const units = new Set(rows.filter(r => r.localWeight).map(r => r.originalUnit).filter(Boolean));
    return units.size > 1;
  }
  return false;
}

function recommend(rows: Course[]): Method {
  const graded = rows.filter(r => !creditOnly(r));
  const usable = (method: Method) => !incompatible(rows, method) &&
    graded.every(row => {
      const n = parseGradePoints(weight(row, method));
      return Number.isFinite(n) && n <= 9999;
    }) && graded.some(row => parseGradePoints(weight(row, method)) > 0);
  if (usable('converted')) return 'converted';
  if (usable('original')) return 'original';
  if (usable('hours')) return 'hours';
  // Display the most useful incomplete column for manual correction.
  if (rows.some(r => r.creditSource)) return 'converted';
  if (rows.some(r => r.hourKind) && !rows.some(r => r.localWeight)) return 'hours';
  return 'original';
}

export function estimate(rows: Course[], incomplete: boolean, choice: Method | 'auto' = 'auto') {
  const active = rows.filter(row => row.mapped !== 'exclude');
  const method = choice === 'auto' ? recommend(active) : choice;
  const mixed = incompatible(active, method);
  const summary = courseSummary(rows.map(row => weightedRow(row, method)), incomplete || mixed);
  const unknownTotal = active.some(row => creditOnly(row) && !weight(row, method));
  return { ...summary, method, mixed, unknownTotal,
    totalCredits: unknownTotal ? null : summary.totalCredits };
}
