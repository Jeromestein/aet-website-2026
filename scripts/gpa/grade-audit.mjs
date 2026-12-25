// Offline only. Reprice the frozen prediction and the reference independently.
import assert from 'node:assert/strict';
import reportScale from '../../benchmarks/gpa/expected/report-scale.json' with { type: 'json' };

const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-6;
// Remove floating point summation noise at exact half cents.
const display = value => value == null ? null : Math.round(Number((value * 100).toFixed(10))) / 100;
const delta = (value, expected) => Number((value - expected).toFixed(9));

function price(credits, scale) {
  let units = 0, points = 0;
  const byGrade = {};
  for (const [grade, weight] of Object.entries(credits)) {
    assert(Object.hasOwn(scale, grade) && Number.isFinite(scale[grade]) && scale[grade] >= 0);
    assert(Number.isFinite(weight) && weight >= 0);
    const qualityPoints = weight * scale[grade];
    byGrade[grade] = { credits: weight, qualityPoints };
    units += weight;
    points += qualityPoints;
  }
  return { byGrade, units, points, gpa: units > 0 ? points / units : null };
}

function readPrediction(result, scale) {
  const audit = result.gradeAudit;
  if (!audit) {
    assert(result.gpa == null || !Object.hasOwn(result, 'gradeAudit'), 'Missing grade audit for a returned GPA');
    return null;
  }
  assert(audit.reconciled && result.ready && audit.creditOnly >= 0);
  const credits = {};
  for (const [mark, row] of Object.entries(audit.byGrade)) {
    const grade = mark === 'WF' ? 'F' : mark;
    assert(Object.hasOwn(scale, grade) && Number.isFinite(row.credits) && row.credits >= 0);
    assert(near(row.qualityPoints, row.credits * scale[grade]), 'Incorrect quality points for ' + mark);
    credits[grade] = (credits[grade] ?? 0) + row.credits;
  }
  const totals = price(credits, scale);
  const total = result.weightTotal ?? result.totalCredits;
  assert(near(totals.units, result.gpaWeight ?? result.gpaCredits));
  assert(result.unknownTotal ? total == null : near(totals.units + audit.creditOnly, total));
  assert(near(totals.points, audit.qualityPoints), 'Incorrect sum of quality points');
  assert(totals.gpa === result.gpa || near(totals.gpa, result.gpa), 'Inconsistent saved GPA');
  return credits;
}

export function auditPrediction(sample, control, result, runScale = reportScale) {
  // Pre-audit runs used the original AET defaults. A missing distribution
  // cannot be reconstructed from a rounded GPA, even if credits agree.
  const credits = readPrediction(result, runScale);
  // Relative weights support GPA comparisons but are never US credit claims.
  const relative = result.method && result.method !== 'converted';
  if (relative) assert(result.creditUnit == null && result.gpaCredits == null && result.totalCredits == null);
  const unitMatch = relative ? false : result.creditUnit == null ? null : result.creditUnit === sample.credit_unit;
  const creditMatch = near(result.gpaCredits, sample.gpa_credits) && unitMatch !== false;

  function compare(scale) {
    const reference = price(control.graded_credits_by_grade, scale);
    assert(near(reference.units, sample.gpa_credits));
    const predicted = credits && price(credits, scale);
    const sameScale = Object.keys(scale).every(grade => scale[grade] === runScale[grade]);
    const scorable = !!predicted || result.gpa == null || sameScale;
    const gpa = display(predicted ? predicted.gpa : sameScale ? result.gpa : null);
    const target = display(reference.gpa);
    const exact = scorable ? gpa === target : null;
    const comparable = !!predicted && unitMatch !== false;
    const differences = comparable ? {} : null;
    if (comparable) {
      for (const grade of Object.keys(scale)) {
        const actual = predicted.byGrade[grade], expected = reference.byGrade[grade];
        const creditDelta = delta(actual?.credits ?? 0, expected?.credits ?? 0);
        const pointDelta = delta(actual?.qualityPoints ?? 0, expected?.qualityPoints ?? 0);
        if (!near(creditDelta, 0) || !near(pointDelta, 0)) {
          differences[grade] = { credits: creditDelta, qualityPoints: pointDelta };
        }
      }
    }
    const points = comparable ? predicted.points : null;
    const gradesMatch = comparable ? !Object.keys(differences).length && near(points, reference.points) : null;
    return { target, gpa, exact, both: exact && creditMatch, gradesMatch,
      strict: gradesMatch && exact && creditMatch && unitMatch === true,
      referencePoints: reference.points, points, pointDelta: comparable ? delta(points, reference.points) : null,
      differences };
  }
  const historical = compare({ ...reportScale, ...control.grade_point_overrides });
  assert.equal(historical.target, sample.gpa, 'Report control mismatch for ' + sample.sample_id);
  return { unitMatch, creditMatch, historical, current: compare(runScale) };
}

export function summarizeScale(rows, key) {
  const scores = rows.map(row => row.audit[key]);
  const count = predicate => scores.filter(predicate).length;
  const audited = count(s => s.gradesMatch !== null);
  return {
    files: rows.length, unscorable: count(s => s.exact === null), returned: count(s => s.gpa !== null),
    exact: count(s => s.exact), both: count(s => s.both), audited,
    withinPointOne: count(s => s.gpa !== null && Math.abs(s.gpa - s.target) <= 0.1000001),
    withinPointTwo: count(s => s.gpa !== null && Math.abs(s.gpa - s.target) <= 0.2000001),
    gradeMatches: audited ? count(s => s.gradesMatch) : null, strict: audited ? count(s => s.strict) : null,
  };
}
