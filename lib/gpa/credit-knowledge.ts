import 'server-only';
import { parseGradePoints, type Grade } from '@/lib/crm/gpa';
import { gradeFromText } from './courses';
import { convertCredits } from './evaluate';
import { audit, type Extraction, type Reading } from './review';
import { applyHourKey, reconcileAcademicHours, roundedAcademicCredit } from './workload';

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
  return s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").toLowerCase()
    .replace(/[.,:()\s‐‑–—-]+/g, ' ').trim();
}

// Strip a degree wrapper only at the matching level. Preserve every subject,
// campus and specialization qualifier. Never match by substring or edit distance.
function programKey(name: string, level: Profile['level']) {
  const title = key(name);
  if (level === 'undergraduate') {
    return title.replace(/^(?:undergraduate (?:study|studies|program) in|bachelor(?: of (?:arts|science))? in|licenciatura em) /, '');
  }
  if (level === 'graduate') return title.replace(/^(?:master(?: of science)? in|maestria en) /, '');
  return title;
}

function curriculum(groups: [number, string[]][]) {
  const weights = new Map<string, number>();
  for (const [units, names] of groups) {
    for (const name of names) {
      const title = key(name);
      if (weights.has(title)) throw new Error('Duplicate curriculum entry: ' + name);
      weights.set(title, units);
    }
  }
  return (title: string) => weights.get(key(title));
}

function interval(bands: [number, Grade][], maximum: number) {
  return (mark: string) => {
    const n = parseGradePoints(mark);
    return Number.isInteger(n) && n <= maximum ? bands.find(([min]) => n >= min)?.[1] : undefined;
  };
}

const mexicanGrade = interval([[90,'A'], [80,'B'], [70,'C'], [0,'F']], 100);
const matamoros = {
  school: ['Instituto Tecnológico de Matamoros', 'Matamoros Institute of Technology',
    'Tecnológico Nacional de México Campus Matamoros', 'TecNM Campus Matamoros'],
  country: 'MX', columns: ['credit'] as Policy['columns'], from: 2, to: 1,
  grade: (mark: string): Grade | undefined => mark === 'AC' ? 'P' : mexicanGrade(mark),
  description: '2 local credits = 1 US semester credit. AC earns credit outside GPA. 90–100 A, 80–89 B, 70–79 C, 0–69 F.',
};

// Only names with an established curriculum weight are eligible. Unknown
// courses remain empty even when most courses in the plan have one weight.
const earthScience = curriculum([
  [5, ['Língua Inglesa','Ética I','Geologia Marinha']],
  [6, ['Geomorfologia','Geologia Estratigráfica']],
  [7, ['Matemática I','Física','Introdução às Ciências da Terra','Química Geral com Elementos de Orgânica',
    'Língua Portuguesa','Matemática II e Estatística','Língua Inglesa Técnica',
    'Informática e Análise de Dados Geológicos','Paleontologia','Geografia Física',
    'Hidrogeologia','Ética II','Mineralogia','Sedimentologia','Petrografia','Geofísica','Geologia',
    'Geoquímica','Geologia do Petróleo','Geologia de Petróleo']],
]);

// SEP IMCT-2010-229, pp. 3-4. The specialization total is not a course weight.
const mechatronics = curriculum([
  [3, ['Formulación y Evaluación de Proyectos']],
  [4, ['Administración y Contabilidad','Análisis de Fluidos','Dibujo Asistido por Computadora',
    'Dinámica','Estadística y Control de Calidad','Estática','Fundamentos de Investigación',
    'Fundamentos de Termodinámica','Métodos Numéricos','Metrología y Normalización','Procesos de Fabricación',
    'Química','Taller de Ética','Taller de Investigación I','Taller de Investigación II']],
  [5, ['Álgebra Lineal','Cálculo Diferencial','Cálculo Integral','Cálculo Vectorial',
    'Ciencia e Ingeniería de Materiales','Controladores Lógicos Programables','Desarrollo Sustentable',
    'Dinámica de Sistemas','Diseño de Elementos Mecánicos','Ecuaciones Diferenciales','Electromagnetismo',
    'Electrónica Digital','Instrumentación','Mantenimiento','Manufactura Avanzada','Máquinas Eléctricas',
    'Mecanismos','Microcontroladores','Programación Básica','Robótica','Vibraciones Mecánicas',
    'Actividades Complementarias']],
  [6, ['Análisis de Circuitos Eléctricos','Circuitos Hidráulicos y Neumáticos','Control','Electrónica Analógica',
    'Electrónica de Potencia Aplicada','Mecánica de Materiales','Programación Avanzada']],
  [10, ['Servicio Social','Residencia Profesional']],
]);

const standardMedicine = new Set([
  'introduccion a la medicina general integral', 'filosofia y sociedad i', 'filosofia y salud ii',
  'promocion de salud', 'informatica medica', 'prevencion en salud', 'metodologia de la investigacion y estadistica',
  'tiempo electivo', 'medicina comunitaria', 'genetica medica', 'propedeutica clinica', 'medicina interna',
  'pediatria', 'cirugia', 'ginecologia y obstetricia', 'psiquiatria', 'salud publica', 'medicina general integral',
  'medicina legal y etica medica', 'ortopedia', 'otorrinolaringologia', 'oftalmologia', 'dermatologia', 'urologia',
]);

function havana(title: string) {
  const name = key(title)
    .replace(/^introduccion (?:a )?medicina general integral$/, 'introduccion a la medicina general integral')
    .replace(/^metodologia de la investig y estadistica$/, 'metodologia de la investigacion y estadistica')
    .replace(/^interno vertical /, 'internado vertical ');
  if (name === 'examen estatal') return 0;
  if (/^(internado vertical )?ortopedia y traumatologia$/.test(name)) return 12;
  if (/^(educacion fisica|preparacion para la defensa) (i{1,3}|iv)$/.test(name)) return 1;
  if (/^(morfofisiologia (i{1,3}|iv|v|vi)|farmacologia ii?|anatomia patologica|microbiologia y parasitologia medica)$/.test(name)) return 4;
  if (standardMedicine.has(name) || /^(ingles (i{1,3}|iv|vi{0,3}|ix|x)|historia de cuba i{1,3}|psicologia medica ii?)$/.test(name)) return 3;
}

const policies: Policy[] = [
  {
    id: 'sgu-medicine', country: 'GD', years: [2014,2018],
    school: ["St. George's University School of Medicine", "St. George's University", "Saint George's University School of Medicine"],
    programs: ['Doctor of Medicine', 'MD', 'M.D.', 'Doctor of Medicine (M.D.)'],
    levels: ['professional','graduate'], columns: ['credit','semester'], from: 1, to: 1,
    description: 'Halve doubled core rotation credits. Keep basic sciences, primary care and electives at face value. Pending rotations do not count toward credits or GPA.',
  },
  {
    id: 'ucan-earth-sciences', country: 'AO', years: [2022,2024],
    school: ['Universidade Católica de Angola','Catholic University of Angola','Universidade Católica de Angola (UCAN)'],
    programs: ['Ciências da Terra e Geo-Recursos','Ciência da Terra e Geo-Recursos','Earth Sciences and Georesources'],
    levels: ['undergraduate'], columns: ['credit','none'], from: 40, to: 16, roundTo: '0.25',
    plan: earthScience,
    grade: interval([[19,'A'], [17,'B+'], [14,'B'], [10,'C'], [0,'F']], 20),
    description: 'Earth Sciences and Georesources. IRMAT plan units × 16/40, rounded per course to 0.25. 19–20 A, 17–18 B+, 14–16 B, 10–13 C, 0–9 F.',
  },
  { ...matamoros, id: 'matamoros-mechatronics', years: [2014,2018], levels: ['undergraduate'],
    programs: ['Ingeniería Mecatrónica','Ingeniería en Mecatrónica','Mechatronics Engineering'],
    plan: mechatronics },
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
  if (p.country && r.country !== p.country.toUpperCase()) return false;
  if (!r.levels.includes(p.level) || !r.columns.includes(p.creditColumn)) return false;
  if (r.programs && !r.programs.some(s => programKey(s, p.level) === programKey(p.program ?? '', p.level))) return false;
  if (p.year != null && (p.year < r.years[0] || p.year > r.years[1])) return false;
  if (r.id === 'glasgow-scqf') {
    // The dual column and subdivided Schedule A symbols can identify this
    // system even when the academic year is absent. Always flag for review.
    return p.unit === 'local' && reading.courses.some(c => /^[A-F][1-5]$/i.test(c.grade?.trim() ?? ''));
  }
  if (p.year == null) return false;
  if (r.id === 'sgu-medicine') return p.country?.toUpperCase() === 'GD' &&
    (p.unit === 'local' || p.unit === 'semester') && !!reading.hourKey?.some(text =>
      /\bcredit values? (?:is |are )?doubled for core rotations?\b/i.test(text.replace(/\s+/g, ' ')));
  if (p.creditColumn === 'none') return p.unit === 'unknown' && reading.courses.every(c => !c.credits?.trim());
  return p.unit === (p.creditColumn === 'semester' ? 'semester' : 'local');
}

// Only the discipline hours can be reconciled on this undated annex. The
// separate internship weeks and undimensioned papers/exams have no such key.
function lawHours(reading: Reading, p: Profile): Extraction | null {
  if (p.country?.toUpperCase() !== 'RU' || p.level !== 'undergraduate' || p.year != null ||
    key(p.institution ?? '') !== key('Russian State University of Justice named after V.M. Lebedev') ||
    key(p.program ?? '') !== key("Bachelor's program in Jurisprudence, Civil Law Division") ||
    !reconcileAcademicHours(reading)) return null;
  const grades = new Map<string, Grade>([['отлично','A'], ['хорошо','B'], ['удовлетворительно','C'],
    ['неудовлетворительно','F'], ['зачтено','P']]);
  const rule = 'civil-law-hours';
  const courses = reading.courses.map(row => {
    const hours = row.hours?.[0]?.amount;
    const letter = !row.letter && !row.evidence && !reading.printedKey?.length && grades.get(key(row.grade ?? ''));
    return { ...row, review: true,
      ...(letter ? { letter, evidence: rule, gradeSource: 1 } : {}),
      ...(hours ? { credits: String(roundedAcademicCredit(hours)), originalCredits: hours + ' h',
        creditSource: 1, creditBasis: rule } : {}) };
  });
  return { complete: audit(reading).complete, courses, sources: [{ rule,
    title: 'AET · ' + p.institution,
    finding: 'Provisional comparison of academic hours only. Check the annex, year and separate practical requirements.' }] };
}

export function applyCreditKnowledge(reading: Reading): Extraction | null {
  const p = reading.context;
  if (!p) return null;
  const printed = applyHourKey(reading);
  if (printed || process.env.GPA_KNOWLEDGE_ENABLED === 'false') return printed;
  if (p.unit === 'hours' || p.creditColumn === 'hours') return lawHours(reading, p);
  const candidates = policies.filter(r => matches(p, r, reading));
  if (candidates.length !== 1) return null;
  const rule = candidates[0];
  const source: LocalSource = {
    rule: rule.id, title: 'AET · ' + rule.school[0] + ' (' + rule.years.join('–') + ')',
    finding: rule.description,
  };
  // Reconcile original units before conversion. Never replace a printed value,
  // including zero, or derive a missing weight from a total.
  const projected = reading.courses.map(row => {
    if (row.credits?.trim()) return row;
    const weight = rule.plan?.(row.name ?? '');
    return weight == null ? row : { ...row, credits: String(weight) };
  });
  const checks = audit({ ...reading, courses: projected });
  const courses = reading.courses.map((row, index) => {
    const inferred = row !== projected[index];
    const units = parseGradePoints((checks.creditGap ? row : projected[index]).credits ?? '');
    const medicine = rule.id === 'sgu-medicine';
    const name = key(row.name ?? '');
    const core = medicine && (/\bcore (?:clerkship|rotation)\b/.test(name) ||
      /\b(?:medicine|ob\/gyn|gynecology|surgery|psychiatry|pediatrics) core$/.test(name));
    const unclear = medicine && !core && /\bcore\b/.test(name);
    const credit = unclear ? NaN : convertCredits(units, core ? { from: 2, to: 1 } : rule);
    const mark = row.grade?.trim() ?? '';
    const pending = medicine && /^(?:IP|IN[ -]PROGRESS|NG|NO (?:RECORDED )?GRADE)$/i.test(mark);
    const mapped = !reading.printedKey?.length && !row.letter && !row.evidence && !gradeFromText(mark)
      ? rule.grade?.(mark.toUpperCase()) : undefined;
    const usable = Number.isFinite(credit) && credit <= 9999 && (credit > 0 || units === 0);
    return { ...row, review: true,
      ...(pending && row.name?.trim() && usable ? { excludePending: true } : {}),
      ...(mapped ? { letter: mapped, evidence: rule.id, gradeSource: 1 } : {}),
      ...(usable ? { originalCredits: row.credits, credits: String(credit), creditSource: 1,
        creditBasis: inferred ? rule.id + ':plan' : core ? rule.id + ':core' : rule.id }
        : { credits: null }),
    };
  });
  return { courses, complete: checks.complete, sources: [source] };
}
