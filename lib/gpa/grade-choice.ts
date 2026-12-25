import type { Grade } from '@/lib/crm/gpa';
import { gradeFromText, pendingMark, type Course } from './courses';
import { matchGrade, numericGrade, parseGradeKey } from './grade-key';

export type GradeScale = {
  id: string;
  country?: string;
  institution?: string;
  year?: number;
  level: string;
  checkPercent?: boolean;
  title: string;
  url: string;
  finding?: string;
  bands: NonNullable<ReturnType<typeof parseGradeKey>>;
  symbols: { original: string; letter: Grade }[];
};

export function matchScale(scale: GradeScale, grade: string) {
  const raw = grade.normalize('NFKC').trim();
  if (!raw || gradeFromText(raw) || pendingMark.test(raw)) return;
  const fraction = /^([0-9]+(?:[.,][0-9]+)?)\s*\/\s*([1-9][0-9]*)$/.exec(raw);
  if (numericGrade(raw) || fraction) {
    const maximum = fraction ? Number(fraction[2]) : raw.endsWith('%') ? 100 : undefined;
    if (maximum && Math.max(...scale.bands.map(b => b.max)) !== maximum) return;
    const band = matchGrade(scale.bands, fraction?.[1] ?? raw);
    if (band) return { letter: band.letter, basis: band.evidence };
    return;
  }
  const symbol = scale.symbols.find(s => s.original === raw);
  if (symbol) return { letter: symbol.letter, basis: raw + ' → ' + symbol.letter };
}

// Only fill blank equivalents. Direct, printed, catalog, excluded and
// user-selected grades have priority. An undo affects only untouched fills.
export function applyGradeScale(rows: Course[], scale: GradeScale) {
  return rows.map(row => {
    if (row.mapped || row.gradeSource || row.evidence || row.manualGrade) return row;
    const match = matchScale(scale, row.grade);
    return match ? { ...row, mapped: match.letter, scaleBasis: match.basis } : row;
  });
}

export function undoGradeScale(rows: Course[]): Course[] {
  return rows.map(row => row.scaleBasis ? { ...row, mapped: '', scaleBasis: undefined } : row);
}
