import 'server-only';
import { parseGradePoints, type Grade } from '@/lib/crm/gpa';
import { courseRow } from './courses';
import { matchScale, type GradeScale } from './grade-choice';
import { parseGradeKey } from './grade-key';
import type { Reading } from './review';

type Profile = NonNullable<Reading['context']>;
type Table = Pick<GradeScale, 'title' | 'url'> & {
  finding?: string;
  bands: string[];
  symbols?: GradeScale['symbols'];
};

function scholaro(country: string, name: string, bands: string[], symbols?: Record<string, Grade>): Table {
  return { title: 'Scholaro · ' + name, url: 'https://www.scholaro.com/db/Countries/' + country + '/Grading-System',
    bands, symbols: Object.entries(symbols ?? {}).map(([original, letter]) => ({ original, letter })) };
}

// Published comparisons only. See docs/gpa-credit-knowledge.md for scope.
// These are suggestions, never school credit policies or automatic overrides.
const catalog = {
  china: scholaro('China', 'China · Five-Scale', ['90-100 A','80-89.99 B','70-79.99 C','60-69.99 D','0-59.99 F'],
    { 优秀: 'A', 优: 'A', 良好: 'B', 良: 'B', 中等: 'C', 中: 'C', 及格: 'D', Excellent: 'A', Good: 'B', Satisfactory: 'C' }),
  italy: scholaro('Italy', 'Italy · University', ['27-30 A','21-26.99 B','18-20.99 C','0-17.99 F'],
    { '30L': 'A+', '30 e lode': 'A+', '30/30 e lode': 'A+' }),
  france: scholaro('France', 'France · Francophone', ['18-20 A+','16-17.99 A','14-15.99 A-','12-13.99 B','10-11.99 C','0-9.99 F']),
  germany: scholaro('Germany', 'Germany · Hochschule', ['1-1.5 A','1.51-2.5 A','2.51-3.5 B','3.51-4 C','4.01-5 F']),
  japan: scholaro('Japan', 'Japan · Most Common', ['90-100 A+','80-89.99 A','70-79.99 B','60-69.99 C','0-59.99 F'],
    { 秀: 'A+', 優: 'A', 良: 'B', 可: 'C', 不可: 'F' }),
  mcgill: scholaro('Canada-Quebec', 'McGill University',
    ['85-100 A','80-84 A-','75-79 B+','70-74 B','65-69 B-','60-64 C+','55-59 C','50-54 D','0-49 F']),
  cegep: scholaro('Canada-Quebec', 'Québec · College/CEGEP',
    ['90-100 A+','85-89 A','80-84 A-','75-79 B+','70-74 B','65-69 B-','60-64 C','0-59 F'], { R: 'P' }),
  quebec: {
    title: 'NCAA · Québec · Secondary 3–5',
    url: 'https://www.csus.edu/compliance/_internal/_documents/international_guide-3.pdf#page=166',
    bands: ['80-100 A','70-79 B','60-69 C','0-59 F'],
  },
};

function key(s: string | null | undefined) {
  return s?.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() ?? '';
}

// Never infer a scale from the highest mark. A known education system and
// multiple compatible marks can justify asking about a missing denominator.
// Other fractions, incompatible marks and single observations cannot.
function plausiblePercent(reading: Reading) {
  const values = new Set<number>();
  for (const row of reading.courses) {
    const raw = row.grade?.normalize('NFKC').trim() ?? '';
    if (!/\d/.test(raw)) continue;
    const n = parseGradePoints(raw.replace(/(?:%|\s*\/\s*100)$/, ''));
    if (!Number.isFinite(n) || n > 100) return false;
    if (n > 30) values.add(n);
  }
  return values.size >= 2;
}

function localId(p: Profile, checkPercent: boolean): keyof typeof catalog | undefined {
  const school = key(p.institution);
  const program = key(p.program);
  const college = ['undergraduate','graduate','professional'].includes(p.level);
  const percent = p.scale === '100' || checkPercent;
  if (p.country === 'CA' && percent) {
    if (p.region && !['qc', 'ca qc', 'quebec'].includes(key(p.region))) return;
    if (['mcgill university','universite mcgill'].includes(school)) {
      if (p.level === 'undergraduate' && !['law','medicine'].includes(p.discipline)) return 'mcgill';
      return;
    }
    if (['vanier college','college vanier'].includes(school) || /\bcegep\b/.test(school + ' ' + program)) {
      if (p.level === 'undergraduate' || p.level === 'unknown') return 'cegep';
      return;
    }
    if (p.level === 'secondary' && (p.region || /\bquebec\b/.test(school + ' ' + program))) return 'quebec';
  }
  if (!college) return;
  if (p.country === 'CN' && (percent || p.scale === 'descriptive')) return 'china';
  if (p.country === 'IT' && p.scale === '30') return 'italy';
  if (p.country === 'FR' && p.scale === '20') return 'france';
  if (p.country === 'DE' && p.scale === '5') return 'germany';
  if (p.country === 'JP' && (percent || p.scale === 'descriptive')) return 'japan';
}

// Only offer one consistent table. Reject overlapping bands, contradictory
// mappings and tables that disagree with a printed equivalent on this file.
export function recommendGradeScale(reading: Reading, web: Table[] = []): GradeScale | undefined {
  const p = reading.context;
  if (!p || reading.printedKey?.length) return;
  const checkPercent = p.scale === 'unknown' && plausiblePercent(reading);
  const id = process.env.GPA_KNOWLEDGE_ENABLED === 'false' ? undefined : localId(p, checkPercent);
  const tables: Table[] = id ? [catalog[id]] : web;
  const rows = reading.courses.map((r, i) => courseRow(i, r));
  const candidates: GradeScale[] = [];
  for (const table of tables) {
    const bands = parseGradeKey(table.bands);
    const symbols = table.symbols ?? [];
    if (!bands || new Set(symbols.map(s => s.original)).size !== symbols.length) continue;
    if (/^\d+$/.test(p.scale) && bands.some(b => b.max > Number(p.scale))) continue;
    const candidate: GradeScale = {
      id: id ?? 'web', level: p.level,
      checkPercent: p.scale === 'unknown' && bands.some(b => b.max === 100),
      country: p.country && /^[A-Z]{2}$/.test(p.country) ? p.country : undefined,
      institution: p.institution && !/[@<>]|https?:|\d{5}/i.test(p.institution) ? p.institution.trim() : undefined,
      year: p.year && p.year >= 1900 && p.year <= new Date().getFullYear() ? p.year : undefined,
      title: table.title, url: table.url, finding: table.finding, bands, symbols,
    };
    if (rows.some(row => {
      const match = matchScale(candidate, row.grade);
      return match && row.mapped && row.mapped !== match.letter;
    })) continue;
    candidates.push(candidate);
  }
  const counts = candidates.map(() => 0);
  for (const row of rows) {
    if (row.mapped) continue;
    const letters = candidates.map(c => matchScale(c, row.grade)?.letter);
    if (new Set(letters.filter(Boolean)).size > 1) return;
    letters.forEach((letter, i) => { if (letter) counts[i]++; });
  }
  const most = Math.max(0, ...counts);
  return most ? candidates[counts.indexOf(most)] : undefined;
}
