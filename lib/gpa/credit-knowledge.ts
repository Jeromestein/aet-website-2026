import 'server-only';
import { parseGradePoints, type Grade } from '@/lib/crm/gpa';
import { gradeFromText } from './courses';
import { convertCredits } from './evaluate';
import { audit, type Extraction, type Reading } from './review';

// AET comparisons for particular curricula. See docs/gpa-credit-knowledge.md
// for decision history, report sections, exceptions and withheld rules.
export type LocalSource = { rule: string; title: string; finding: string; url?: never };
type Profile = NonNullable<Reading['context']>;
type Policy = {
  id: string;
  school: string[];
  country: string;
  years: [number, number];
  programs?: string[];
  levels: Profile['level'][];
  columns: Profile['creditColumn'][];
  from: number;
  to: number;
  roundTo?: '0.25';
  description: string;
  plan?: (title: string) => number | undefined;
  grade?: (mark: string) => Grade | undefined;
};

function key(s: string) {
  return s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[.,:()\s–—-]+/g, ' ').trim();
}

function interval(bands: [number, Grade][], maximum: number) {
  return (mark: string) => {
    const n = parseGradePoints(mark);
    return Number.isInteger(n) && n <= maximum ? bands.find(([min]) => n >= min)?.[1] : undefined;
  };
}

const mexicanGrade = interval([[90,'A'], [80,'B'], [70,'C'], [0,'F']], 100);
const matamoros = {
  school: ['Instituto Tecnológico de Matamoros', 'Matamoros Institute of Technology'],
  country: 'MX', columns: ['credit'] as Policy['columns'], from: 2, to: 1,
  grade: (mark: string): Grade | undefined => mark === 'AC' ? 'P' : mexicanGrade(mark),
  description: '2 local credits = 1 US semester credit. AC earns credit outside GPA. 90–100 A, 80–89 B, 70–79 C, 0–69 F.',
};

// Only names with an established curriculum weight are eligible. Unknown
// courses remain empty even when most courses in the plan have one weight.
const earthScience = new Map<number, string[]>([
  [5, ['Língua Inglesa','Ética I','Geologia Marinha']],
  [6, ['Geomorfologia']],
  [7, ['Matemática I','Física','Introdução às Ciências da Terra','Química Geral com Elementos de Orgânica',
    'Língua Portuguesa','Matemática II e Estatística','Língua Inglesa Técnica',
    'Informática e Análise de Dados Geológicos','Paleontologia','Geografia Física',
    'Sedimentologia','Petrografia','Geofísica','Geologia','Estratigrafia','Geoquímica','Geologia do Petróleo']],
]);

const standardMedicine = new Set([
  'introduccion a la medicina general integral', 'filosofia y sociedad i', 'filosofia y salud ii',
  'promocion de salud', 'informatica medica', 'prevencion en salud', 'metodologia de la investigacion y estadistica',
  'tiempo electivo', 'medicina comunitaria', 'genetica medica', 'propedeutica clinica', 'medicina interna',
  'pediatria', 'cirugia', 'ginecologia y obstetricia', 'psiquiatria', 'salud publica', 'medicina general integral',
  'medicina legal y etica medica', 'ortopedia', 'otorrinolaringologia', 'oftalmologia', 'dermatologia', 'urologia',
]);

function havana(title: string) {
  const name = key(title);
  if (name === 'examen estatal') return 0;
  if (/^(internado vertical )?ortopedia y traumatologia$/.test(name)) return 12;
  if (/^(educacion fisica|preparacion para la defensa) (i{1,3}|iv)$/.test(name)) return 1;
  if (/^(morfofisiologia (i{1,3}|iv|v|vi)|farmacologia ii?|anatomia patologica|microbiologia y parasitologia medica)$/.test(name)) return 4;
  if (standardMedicine.has(name) || /^(ingles (i{1,3}|iv|vi{0,3}|ix|x)|historia de cuba i{1,3}|psicologia medica ii?)$/.test(name)) return 3;
}

const policies: Policy[] = [
  {
    id: 'ucan-earth-sciences', country: 'AO', years: [2022,2024],
    school: ['Universidade Católica de Angola','Catholic University of Angola'],
    programs: ['Ciências da Terra e Geo-Recursos','Earth Sciences and Georesources'],
    levels: ['undergraduate'], columns: ['credit','none'], from: 40, to: 16, roundTo: '0.25',
    plan: name => [...earthScience].find(([,list]) => list.some(x => key(x) === key(name)))?.[0],
    grade: interval([[19,'A'], [17,'B+'], [14,'B'], [10,'C'], [0,'F']], 20),
    description: 'Earth Sciences and Georesources. IRMAT plan units × 16/40, rounded per course to 0.25. 19–20 A, 17–18 B+, 14–16 B, 10–13 C, 0–9 F.',
  },
  { ...matamoros, id: 'matamoros-mechatronics', years: [2014,2018], levels: ['undergraduate'],
    programs: ['Ingeniería Mecatrónica','Mechatronics Engineering'] },
  { ...matamoros, id: 'matamoros-industrial', years: [2019,2021], levels: ['graduate'],
    programs: ['Maestría en Administración Industrial','Administración Industrial','Industrial Management'] },
  {
    id: 'havana-medicine', country: 'CU', years: [2015,2021], levels: ['professional','undergraduate'],
    school: ['Universidad de Ciencias Médicas de La Habana','University of Medical Sciences of Havana'],
    programs: ['Medicina','Doctor en Medicina','Doctor of Medicine'], columns: ['none'], from: 1, to: 1,
    plan: havana,
    grade: mark => new Map<string, Grade>([['EXCELENTE','A'],['BIEN','B'],['REGULAR','C'],['MAL','F'],
      ['5','A'],['4','B'],['3','C'],['2','F']]).get(mark),
    description: 'Medicine. Recognized academic courses 3, selected biomedical courses 4, PE and defense 1, vertical internship 12, state exam 0. Excelente A, Bien B, Regular C, Mal F.',
  },
  {
    id: 'glasgow-scqf', country: 'GB', years: [2012,2016], levels: ['undergraduate','unknown'],
    school: ['University of Glasgow','The University of Glasgow'], columns: ['credit_with_ects'],
    from: 4, to: 1,
    grade(mark) {
      if (/^A[1-5]$/.test(mark)) return 'A';
      if (/^B[1-3]$/.test(mark)) return 'B+';
      if (/^C[1-3]$/.test(mark)) return 'B';
      if (/^D[1-3]$/.test(mark)) return 'C';
      if (/^E[1-3]$/.test(mark)) return 'D';
      if (/^(F[1-3]|G[12]|H)$/.test(mark)) return 'F';
    },
    description: 'SCQF. 4 local credits = 1 US semester credit. Use the local column once. Schedule A comparison A1–5 → A, B1–3 → B+, C1–3 → B, D1–3 → C, E1–3 → D, F through H → F.',
  },
  {
    id: 'toronto-weight', country: 'CA', years: [2011,2014], levels: ['undergraduate'],
    school: ['University of Toronto','University of Toronto Scarborough'], columns: ['weight'],
    from: 1, to: 6,
    description: '1.00 course weight = 6 US semester credits. Retain printed letters. Ungraded transfer and advanced standing count toward credit only.',
  },
  {
    id: 'yangon-political-science', country: 'MM', years: [2017,2019], levels: ['undergraduate'],
    school: ['University of Yangon','Yangon University'], programs: ['Political Science'],
    columns: ['credit'], from: 4, to: 3,
    grade: mark => (/^[1-5]$/.test(mark) ? (['F','F','C','B','A'] as const)[Number(mark) - 1] : undefined),
    description: 'Political Science. 4 institutional units = 3 US semester credits. 5 → A, 4 → B, 3 → C, 1–2 → F.',
  },
  {
    id: 'spicer-semester', country: 'IN', years: [1988,1994], levels: ['undergraduate'],
    school: ['Spicer Memorial College'], columns: ['semester'], from: 1, to: 1,
    description: 'One Spicer semester hour = one US semester credit. Count every graded attempt.',
  },
];

function matches(p: Profile, r: Policy, reading: Reading) {
  if (!p.institution || !r.school.some(s => key(s) === key(p.institution!))) return false;
  if (p.country && r.country !== p.country) return false;
  if (!r.levels.includes(p.level) || !r.columns.includes(p.creditColumn)) return false;
  if (r.programs && !r.programs.some(s => key(s) === key(p.program ?? ''))) return false;
  if (p.year != null && (p.year < r.years[0] || p.year > r.years[1])) return false;
  if (r.id === 'glasgow-scqf') {
    // The dual column and subdivided Schedule A symbols can identify this
    // system even when the academic year is absent. Always flag for review.
    return p.unit === 'local' && reading.courses.some(c => /^[A-F][1-5]$/i.test(c.grade?.trim() ?? ''));
  }
  if (p.year == null) return false;
  if (p.creditColumn === 'none') return p.unit === 'unknown' && reading.courses.every(c => !c.credits?.trim());
  return p.unit === (p.creditColumn === 'semester' ? 'semester' : 'local');
}

export function applyCreditKnowledge(reading: Reading): Extraction | null {
  const p = reading.context;
  if (!p || process.env.GPA_KNOWLEDGE_ENABLED === 'false') return null;
  const candidates = policies.filter(r => matches(p, r, reading));
  if (candidates.length !== 1) return null;
  const rule = candidates[0];
  const source: LocalSource = {
    rule: rule.id, title: 'AET · ' + rule.school[0] + ' (' + rule.years.join('–') + ')',
    finding: rule.description,
  };
  const courses = reading.courses.map(row => {
    const raw = parseGradePoints(row.credits ?? '');
    const units = p.creditColumn === 'none' && !row.credits?.trim() ? rule.plan?.(row.name ?? '') : raw;
    const credit = units === undefined ? NaN : convertCredits(units, rule);
    const mark = row.grade?.trim() ?? '';
    const mapped = !reading.printedKey?.length && !row.letter && !row.evidence && !gradeFromText(mark)
      ? rule.grade?.(mark.toUpperCase()) : undefined;
    const usable = Number.isFinite(credit) && credit <= 9999 && (credit > 0 || units === 0);
    return { ...row, review: true,
      ...(mapped ? { letter: mapped, evidence: rule.id, gradeSource: 1 } : {}),
      ...(usable ? { originalCredits: row.credits, credits: String(credit), creditSource: 1, creditBasis: rule.id }
        : { credits: null }),
    };
  });
  return { courses, complete: audit(reading).complete, sources: [source] };
}
