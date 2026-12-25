import { describe, expect, it } from 'vitest';
import { auditPrediction, summarizeScale } from '@/scripts/gpa/grade-audit.mjs';

const sample = { gpa: 3.5, gpa_credits: 2, credit_unit: 'us_semester_credit' };
const control = { graded_credits_by_grade: { A: 1, B: 1 } };
const result = {
  method: 'original', ready: true, gpa: 3.5, gpaWeight: 2, weightTotal: 3,
  creditUnit: null, gpaCredits: null, totalCredits: null,
  gradeAudit: { reconciled: true, qualityPoints: 7, creditOnly: 1,
    byGrade: { A: { credits: 1, qualityPoints: 4 }, B: { credits: 1, qualityPoints: 3 } } },
};

describe('public GPA benchmark', () => {
  it.each(['equal', 'hours', 'original'])('never awards a US credit match to %s weights', method => {
    const audit = auditPrediction(sample, control, { ...result, method });
    expect(audit.creditMatch).toBe(false);
    expect(audit.current).toMatchObject({ exact: true, both: false, gradesMatch: null, pointDelta: null });
    expect(audit.historical.exact).toBe(true);
    expect(() => auditPrediction(sample, control, { ...result, method, gpaCredits: 2 })).toThrow();
  });

  it('checks both totals and permits an explicitly unknown pass weight', () => {
    expect(() => auditPrediction(sample, control, { ...result, gpaWeight: 3 })).toThrow();
    expect(() => auditPrediction(sample, control, { ...result, weightTotal: 4 })).toThrow();
    const audit = auditPrediction(sample, control, { ...result, unknownTotal: true, weightTotal: null });
    expect(audit.current.exact).toBe(true);
  });

  it('uses inclusive tolerance boundaries and leaves withheld estimates in the denominator', () => {
    const rows = [3.5, 3.4, 3.7, 3.71, null].map(gpa =>
      ({ audit: { current: { gpa, target: 3.5, exact: gpa === 3.5, gradesMatch: null } } }));
    expect(summarizeScale(rows, 'current')).toMatchObject({
      files: 5, returned: 4, exact: 1, withinPointOne: 2, withinPointTwo: 3,
    });
  });
});
