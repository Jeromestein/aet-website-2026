import { z } from 'zod';
import { GRADE_POINTS, parseGradePoints } from '@/lib/crm/gpa';
import { assessCourse, courseRow, pendingMark } from './courses';
import { matchGrade, numericGrade, parseGradeKey } from './grade-key';

const maxRows = 250;
const course = z.object({
  name: z.string().max(300).nullable(),
  credits: z.string().max(24).nullable(),
  grade: z.string().max(48).nullable(),
  letter: z.enum(Object.keys(GRADE_POINTS) as [string, ...string[]]).nullable(),
  evidence: z.string().max(120).nullable(),
  review: z.boolean(),
}).strict();

// Keep workload attached to a row across insertions. A repair can restore a
// printed credit, but cannot provide or change the basis for an hour ratio.
export const readingCourse = course.extend({
  hours: z.array(z.object({
    kind: z.enum(['academic','clock','theory','clinical']),
    amount: z.number().positive().max(10000),
  }).strict()).max(4).optional(),
});

export const publicContext = z.object({
  country: z.string().max(2).nullable(),
  region: z.string().max(64).nullable().optional(),
  institution: z.string().max(120).nullable(),
  program: z.string().max(140).nullable().optional(),
  creditColumn: z.enum(['credit_with_ects','weight','credit','semester','hours','none','unknown']).optional(),
  year: z.number().int().nullable(),
  level: z.enum(['secondary','undergraduate','graduate','professional','unknown']),
  discipline: z.enum(['business','education','sciences','health','medicine','engineering','law','arts','humanities','other']),
  scale: z.enum(['100','30','20','10','7','5','4','letters','descriptive','unknown']),
  unit: z.enum(['semester','carnegie','ects','local','hours','unknown']),
}).strict();

export const transcript = z.object({
  context: publicContext.optional(),
  complete: z.boolean(),
  courses: z.array(readingCourse).max(maxRows),
  hourKey: z.array(z.string().trim().min(1).max(180)).max(8).optional(),
  academicHoursTotal: z.number().positive().nullable().optional(),
  printedAttempts: z.number().int().positive().nullable().optional(),
  printedCredits: z.string().max(24).nullable().optional(),
  printedKey: z.array(z.string().min(1).max(120)).max(40).optional(),
}).strict();

// The model can only propose individual edits. Row numbers refer to the list
// before this round. Multiple inserts at the same position keep source order.
const change = z.object({ course, source: z.string().trim().min(1).max(240) }).strict();
export const corrections = z.object({
  complete: z.boolean(),
  repairs: z.array(change.extend({ row: z.number().int().positive() })).max(maxRows),
  additions: z.array(change.extend({ afterRow: z.number().int().nonnegative() })).max(maxRows),
}).strict();

export type Reading = z.infer<typeof transcript>;
type Row = Reading['courses'][number];
export type Extraction = {
  complete: boolean;
  creditUnit?: 'carnegie_unit' | 'us_semester_credit';
  recommendation?: import('./grade-choice').GradeScale;
  sources?: (import('./research').Source | import('./credit-knowledge').LocalSource)[];
  courses: (Row & { gradeSource?: number; creditSource?: number; originalCredits?: string | null; creditBasis?: string;
    originalUnit?: string; excludePending?: boolean })[];
};

const transferLabel = /^(?:ungraded )?(?:transfer credit(?:s)?(?:\s*[-–—:]\s*equivalent)?|advanced standing|credit transfer)$/i;

function documentStatus(row: Row): Row {
  const mark = row.grade?.trim() ?? '';
  if (pendingMark.test(mark)) {
    return row.letter || row.evidence ? { ...row, letter: null, evidence: null, review: true } : row;
  }
  // A continuation line can carry the transfer notation below a blank mark.
  // A course title, blank cell or a grade-bearing transfer is never sufficient.
  if (!row.letter && (!mark || transferLabel.test(mark)) && parseGradePoints(row.credits ?? '') > 0 &&
    transferLabel.test(row.evidence?.trim() || mark)) {
    return { ...row, grade: 'T', evidence: row.evidence || mark, review: true };
  }
  return row;
}

// A proposed missing mark needs a row excerpt. A board total, a scale or
// another course cannot stand in for a reading of the blank grade cell.
function supportsMark(proposed: Row, source: string) {
  const mark = proposed.grade?.trim().toUpperCase();
  if (!mark) return true;
  if (mark === 'T' && /\b(?:transfer credit|advanced standing)\b/i.test(source)) return true;
  if (/\b(?:board (?:exam|result)|aggregate|class average|overall|total marks)\b/i.test(source)) return false;
  return source.toUpperCase().split(/[^\p{L}\p{N}+.,%−-]+/u).some(token => token.replace(/[.,]$/, '') === mark);
}

// A key applies to one uploaded document only. A contradictory row needs
// review even if the model supplied a letter and a plausible-looking excerpt.
export function applyPrintedKey(reading: Reading, previous?: Reading): Reading {
  const bands = reading.printedKey?.length ? parseGradeKey(reading.printedKey) : undefined;
  const unchanged = new Set(previous?.courses);
  const courses = reading.courses.map(input => {
    if (unchanged.has(input)) return input;
    const hourOnly = reading.context?.unit === 'hours' || reading.context?.creditColumn === 'hours';
    const row = documentStatus(hourOnly && input.credits !== null ? { ...input, credits: null } : input);
    if (!row.grade || !numericGrade(row.grade)) return row;
    // With no file-wide legend, validate a row-specific numeric excerpt
    // when possible. A direct printed equivalent can have other formats.
    const local = row.evidence ? parseGradeKey([row.evidence]) : null;
    if (bands === undefined && !local) return row;
    const band = matchGrade(bands === undefined ? local : bands, row.grade);
    const conflicting = local && matchGrade(local, row.grade)?.letter !== band?.letter;
    if (!band || conflicting || (row.letter && row.letter !== band.letter)) {
      return { ...row, letter: null, evidence: null, review: true };
    }
    return { ...row, letter: band.letter, evidence: band.evidence };
  });
  if (previous && previous.complete === reading.complete && courses.length === previous.courses.length &&
    courses.every((row, i) => row === previous.courses[i] ||
      Object.keys(row).every(k => row[k as keyof Row] === previous.courses[i][k as keyof Row]))) return previous;
  return { ...reading, courses };
}

function check(row: Row) {
  const { missing, needsReview, credits } = assessCourse(courseRow(0, row));
  const fields = Object.entries(missing).filter(([, absent]) => absent).map(([field]) => field);
  return { fields, needsReview, credits: missing.credits ? NaN : credits };
}

export function audit(reading: Reading) {
  const rows = reading.courses.map(check);
  const issues = rows.flatMap(({ fields, needsReview }, i) =>
    fields.length || needsReview ? [{ row: i + 1, fields, needsReview }] : []);
  // Compare all attempted units only when every row has a readable weight.
  // Earned credits and GPA credits can both legitimately differ from this sum.
  const credits = rows.reduce((sum, row) => sum + row.credits, 0);
  const printed = parseGradePoints(reading.printedCredits ?? '');
  const creditGap = Number.isFinite(credits) && Number.isFinite(printed)
    ? Math.round((printed - credits) * 1e6) / 1e6 : null;
  const countGap = reading.printedAttempts == null ? null : reading.printedAttempts - rows.length;
  const complete = reading.complete && !countGap && !creditGap;
  return { issues, countGap, creditGap, complete };
}

// Review only gaps left after deterministic conversion. Compare document
// totals in original units and keep the reader's uncertainty flags separate
// from the UI review flags on every catalog-based estimate.
export function reviewAudit(reading: Reading, local: Extraction | null) {
  const raw = audit(reading);
  if (!local) return raw;
  const flagged = new Set(raw.issues.filter(issue => issue.needsReview).map(issue => issue.row));
  const issues = local.courses.flatMap((course, i) => {
    const { fields } = check(course);
    const needsReview = flagged.has(i + 1);
    return fields.length || needsReview ? [{ row: i + 1, fields, needsReview }] : [];
  });
  return { ...raw, complete: raw.complete && local.complete, issues };
}

function repair(original: Row, proposal: Row) {
  const before = check(original);
  if (!before.needsReview && !before.fields.length) return original;
  if (pendingMark.test(original.grade?.trim() ?? '') && proposal.grade !== original.grade) return original;
  // Preserve known values on a row targeted solely for a missing field.
  // An absent conversion never authorizes replacing the printed numeric grade.
  if (original.name?.trim() && proposal.name !== original.name &&
    (proposal.credits !== original.credits || proposal.grade !== original.grade)) return original;
  if (original.grade?.trim() && proposal.grade !== original.grade &&
    (!before.needsReview || before.fields.includes('mapped'))) return original;
  const next = { ...original, review: proposal.review };
  if (before.needsReview || before.fields.includes('name')) next.name = proposal.name;
  if (before.needsReview || before.fields.includes('credits')) next.credits = proposal.credits;
  if (before.needsReview || before.fields.includes('grade') || before.fields.includes('mapped')) {
    next.grade = proposal.grade;
    next.letter = proposal.letter;
    next.evidence = proposal.evidence;
  }
  const after = check(next);
  if (after.fields.some(field => !before.fields.includes(field))) return original;
  if (after.fields.length < before.fields.length || (before.needsReview && !after.needsReview)) return next;
  return original;
}

export function applyReview(reading: Reading, edits: z.infer<typeof corrections>, inserted = new Set<string>()) {
  const before = audit(reading);
  const rows = [...reading.courses];
  const touched = new Set<number>();
  // A document-only repair may not manufacture a column. Verified weights
  // are applied separately and always keep a citation.
  const noColumn = reading.context?.creditColumn === 'hours' || reading.context?.unit === 'hours' ||
    (reading.context?.creditColumn === 'none' && reading.courses.every(c => !c.credits?.trim()));
  for (const { row, course, source } of edits.repairs) {
    if (row > rows.length || touched.has(row)) return reading;
    touched.add(row);
    const original = rows[row - 1];
    const proposed = noColumn || original.hours?.length ? { ...course, credits: original.credits } : course;
    const candidate = documentStatus(proposed);
    if (!original.grade?.trim() && !supportsMark(candidate, source)) continue;
    rows[row - 1] = repair(original, candidate);
  }

  const additions = edits.additions;
  const sources = new Set<string>();
  if (additions.length) {
    const limit = Math.min(maxRows, reading.printedAttempts ?? maxRows);
    const possibleOmission = !reading.complete || (before.countGap ?? 0) > 0 || (before.creditGap ?? 0) > 0;
    if (!possibleOmission || rows.length + additions.length > limit) return reading;
    for (const { afterRow, course, source } of additions) {
      if (afterRow > reading.courses.length || !course.name?.trim() || sources.has(source) || inserted.has(source)) return reading;
      sources.add(source);
    }
    // Insert backwards so anchors never move, including repeated attempts.
    for (const { afterRow, course } of [...additions].reverse().sort((a, b) => b.afterRow - a.afterRow)) {
      rows.splice(afterRow, 0, noColumn ? { ...course, credits: null } : course);
    }
  }
  const changed = rows.some((row, i) => row !== reading.courses[i]);
  // A second reading can resolve a coverage flag without inserting a fake
  // row only when both independent printed controls reconcile exactly.
  const reconciled = !reading.complete && edits.complete && before.countGap === 0 &&
    before.creditGap === 0 && !before.issues.length;
  if (!changed && !reconciled) return reading;
  const next = {
    ...reading, courses: rows,
    complete: edits.complete && (reading.complete || additions.length > 0 || reconciled),
  };
  const after = audit(next);
  if (before.creditGap !== null && (after.creditGap === null ||
    Math.abs(after.creditGap) > Math.abs(before.creditGap))) return reading;
  for (const source of sources) inserted.add(source);
  return next;
}
