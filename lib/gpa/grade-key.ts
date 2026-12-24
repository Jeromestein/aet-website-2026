import { normalizeGrade, parseGradePoints, type Grade } from '@/lib/crm/gpa';

type Band = { min: number; max: number; letter: Grade; evidence: string };

// Accept only self-contained inclusive bands. Do not interpolate gaps, round a
// score into a band, extrapolate the top grade or interpret a passing threshold.
const range = /^(\d+(?:[.,]\d+)?)%?\s*[-–—−]\s*(\d+(?:[.,]\d+)?)%?$/;
const letterFirst = /^([A-F][+-]?|WF|CR|P|T)(?:\s*[:=]\s*|\s+)(.+)$/i;
const letterLast = /^(.+?)(?:\s*[:=]\s*|\s+)([A-F][+-]?|WF|CR|P|T)$/i;

export function parseGradeKey(lines: readonly string[]): Band[] | null {
  const bands: Band[] = [];
  for (const evidence of lines) {
    const line = evidence.normalize('NFKC').trim().replace(/−/g, '-');
    const first = letterFirst.exec(line);
    const last = letterLast.exec(line);
    const letter = normalizeGrade(first?.[1] ?? last?.[2] ?? '');
    const match = range.exec(first?.[2] ?? last?.[1] ?? '');
    if (!letter || !match) return null;
    const min = parseGradePoints(match[1]);
    const max = parseGradePoints(match[2]);
    if (!Number.isFinite(max) || min > max || bands.some(b => min <= b.max && max >= b.min)) return null;
    bands.push({ min, max, letter, evidence });
  }
  return bands;
}

export function numericGrade(grade: string) {
  return /^[\d.,]+%?$/.test(grade.normalize('NFKC').trim());
}

export function matchGrade(bands: Band[] | null, grade: string) {
  const value = parseGradePoints(grade.normalize('NFKC').trim().replace(/%$/, ''));
  return bands?.find(b => value >= b.min && value <= b.max);
}
