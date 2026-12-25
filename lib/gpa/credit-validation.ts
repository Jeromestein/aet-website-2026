import { parseGradePoints } from '@/lib/crm/gpa';
import type { Extraction, Reading } from './review';

export function targetUnit({ context }: Reading) {
  return context?.level === 'secondary' ? 'carnegie_unit' : 'us_semester_credit';
}

// An ordinary institutional "credit" column alone does not establish US
// equivalence. Conflicting column metadata also requires a documented rule.
export function needsConversion(reading: Reading) {
  const p = reading.context;
  if (!p || ['hours', 'weight', 'credit_with_ects', 'none'].includes(p.creditColumn ?? '')) return true;
  if (p.level === 'secondary') return p.unit !== 'carnegie' || p.creditColumn === 'semester';
  return p.unit !== 'semester' || p.country !== 'US';
}

// Run after the last document repair, including when online research was
// unavailable. Never populate the editable US field with an unverified weight.
export function validateCredits(reading: Reading, result: Extraction): Extraction {
  const unit = targetUnit(reading);
  const requiresRule = needsConversion(reading);
  const courses = result.courses.map((course, i) => {
    // Keep the printed column even when a catalog cannot price this row.
    // A blank US field does not erase evidence of relative workload.
    const printed = reading.courses[i]?.credits;
    const p = reading.context;
    const row = requiresRule && printed?.trim() ? { ...course,
      originalCredits: course.originalCredits ?? printed,
      originalUnit: p?.creditColumn === 'weight' ? 'weight' : p?.unit ?? 'unknown',
    } : course;
    if (!row.credits?.trim() || parseGradePoints(row.credits) === 0) return row;
    const source = row.creditSource && result.sources?.[row.creditSource - 1];
    if (source && row.creditBasis && !('rule' in source && unit === 'carnegie_unit')) return row;
    if (!requiresRule && !row.creditSource) return row;
    return { ...row, credits: null, originalCredits: row.originalCredits ?? row.credits,
      creditBasis: 'unverified', creditSource: undefined, review: true };
  });
  return { ...result, creditUnit: unit, courses };
}
