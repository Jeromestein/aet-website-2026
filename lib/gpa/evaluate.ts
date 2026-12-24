import { z } from 'zod';
import { countsForGPA, GRADE_POINTS, SCALE_GRADES, type Grade } from '@/lib/crm/gpa';
import { gradeFromText } from './courses';
import { matchGrade, numericGrade, parseGradeKey } from './grade-key';

const label = z.string().trim().min(1).max(300);
const amount = z.number().nonnegative().max(1_000_000);
const creditRule = z.object({
  id: label,
  unit: label,
  from: amount.positive(),
  to: amount.positive(),
  roundTo: z.enum(['1', '0.5', '0.25', '0.1', '0.01']).optional(),
  source: label,
}).strict();

// One evaluator-reviewed program per invocation. A rule needs an explicit
// source even for a 1:1 conversion. No institution or country defaults.
export const evaluationInput = z.object({
  program: label,
  unit: z.enum(['us_semester_credit', 'carnegie_unit']),
  complete: z.boolean(),
  creditRules: z.array(creditRule).max(250),
  gradeKey: z.object({ source: label, bands: z.array(label).min(1).max(40) }).strict().optional(),
  historicalScale: z.object({
    source: label,
    points: z.partialRecord(z.enum(SCALE_GRADES), z.number().min(0).max(4.35)),
  }).strict().optional(),
  courses: z.array(z.object({
    name: label,
    source: label,
    units: amount.nullable(),
    rule: label.nullable(),
    grade: label.nullable(),
    conversion: z.object({
      letter: z.enum(Object.keys(GRADE_POINTS) as [Grade, ...Grade[]]),
      source: label,
    }).strict().optional(),
    excludeReason: label.optional(),
    repeatGroup: label.optional(),
    review: z.boolean().optional(),
  }).strict()).min(1).max(250),
}).strict();

type Input = z.infer<typeof evaluationInput>;
type Attempt = { row: number; credits: number; letter: Grade; repeatGroup?: string };

function convert(units: number, rule: Input['creditRules'][number]) {
  const value = units * rule.to / rule.from;
  if (!rule.roundTo) return value;
  const steps = value / Number(rule.roundTo);
  // Apply an approved rounding increment per course, including decimal ties.
  return Math.round(steps + Number.EPSILON * steps * 2) * Number(rule.roundTo);
}

export function evaluateProgram(data: unknown) {
  const input = evaluationInput.parse(data);
  const rules = new Map(input.creditRules.map(r => [r.id, r]));
  if (rules.size !== input.creditRules.length) throw new Error('Duplicate credit rule');
  const bands = parseGradeKey(input.gradeKey?.bands ?? []);
  if (!bands) throw new Error('Invalid or overlapping grade bands');
  const overrides = input.historicalScale?.points;
  const scale = { ...GRADE_POINTS, ...overrides, WF: overrides?.F ?? GRADE_POINTS.F };
  const issues: { row: number | null; reason: string }[] = [];
  if (!input.complete) issues.push({ row: null, reason: 'incomplete_program' });
  const attempts: Attempt[] = [];
  const rows = input.courses.map((course, i) => {
    const row = i + 1;
    const original = { row, name: course.name, source: course.source, grade: course.grade, units: course.units };
    const flag = (reason: string) => issues.push({ row, reason });
    if (course.review) flag('needs_review');
    if (course.excludeReason) {
      if (course.repeatGroup || course.conversion) flag('conflicting_exclusion');
      return { ...original, excluded: course.excludeReason };
    }
    const rule = course.rule ? rules.get(course.rule) : undefined;
    const credits = rule && course.units !== null ? convert(course.units, rule) : null;
    if (credits === null || !Number.isFinite(credits) || credits > 9999 ||
      (credits === 0 && course.units !== 0)) flag('check_credit_weight');

    const raw = course.grade ?? '';
    const direct = gradeFromText(raw);
    const band = matchGrade(bands, raw);
    const letter = direct ?? band?.letter ?? course.conversion?.letter;
    if (!raw || !letter) flag('missing_grade_or_mapping');
    if (course.conversion && course.conversion.letter !== letter) flag('conflicting_grade');
    if (input.gradeKey && !band && numericGrade(raw)) flag('outside_grade_key');
    if (letter && credits !== null) attempts.push({ row, credits, letter, repeatGroup: course.repeatGroup });
    return { ...original, credits, letter, rule: rule?.id, creditSource: rule?.source ?? null,
      gradeSource: band ? input.gradeKey?.source : course.conversion?.source ?? course.source,
      band: band?.evidence, countsForGpa: letter ? countsForGPA(letter) : null,
      qualityPoints: letter && countsForGPA(letter) && credits !== null ? credits * scale[letter] : null };
  });

  const points = (t: Attempt) => scale[t.letter];
  function summarize(list: Attempt[]) {
    if (issues.length || !list.length) return null;
    let totalCredits = 0, gpaCredits = 0, qualityPoints = 0;
    for (const t of list) {
      totalCredits += t.credits;
      if (!countsForGPA(t.letter)) continue;
      gpaCredits += t.credits;
      qualityPoints += t.credits * points(t);
    }
    return { totalCredits, gpaCredits, qualityPoints, gpa: gpaCredits > 0 ? qualityPoints / gpaCredits : null };
  }

  const allAttempts = summarize(attempts);
  const groups = new Map<string, Attempt[]>();
  for (const t of attempts) {
    if (t.repeatGroup) {
      const group = groups.get(t.repeatGroup) ?? [];
      group.push(t);
      groups.set(t.repeatGroup, group);
    }
  }
  const omitted = new Set<number>();
  let repeatIssue: string | null = null;
  for (const group of groups.values()) {
    if (group.length < 2 || group.some(t => !countsForGPA(t.letter))) {
      repeatIssue = 'verify_repeat_group';
      break;
    }
    const best = group.reduce((a, b) => points(a) >= points(b) ? a : b);
    if (group.some(t => points(t) === points(best) && t.credits !== best.credits)) {
      repeatIssue = 'tied_grades_different_weights';
      break;
    }
    for (const t of group) if (t !== best) omitted.add(t.row);
  }
  const highestGrade = allAttempts && omitted.size && !repeatIssue
    ? { ...summarize(attempts.filter(t => !omitted.has(t.row))), omittedRows: [...omitted] }
    : null;
  return { program: input.program, unit: input.unit, historicalScale: input.historicalScale,
    creditRules: input.creditRules, issues, rows, allAttempts, highestGrade, repeatIssue };
}
