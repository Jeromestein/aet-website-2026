'use client';

import { useRef } from 'react';
import { Check, ExternalLink, Plus, Table2, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { DEFAULT_SCALE, GRADE_POINTS, SCALE_GRADES } from '@/lib/crm/gpa';
import { assessCourse, gradeFromText, type Course } from '@/lib/gpa/courses';
import { applyGradeScale, matchScale, type GradeScale } from '@/lib/gpa/grade-choice';
import { estimate, methods, weight, weightedRow, type Method } from '@/lib/gpa/estimate';
import type { Extraction } from '@/lib/gpa/extract';
import {
  GlassAccordion, GlassAccordionContent, GlassAccordionItem, GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import styles from './course-editor.module.css';

type CourseFile = {
  file: File;
  rows: Course[];
  complete: boolean;
  sources?: Extraction['sources'];
  creditUnit?: Extraction['creditUnit'];
  recommendation?: GradeScale;
  scaleConfirmed?: boolean;
};
type Props = {
  files: CourseFile[];
  summary: ReturnType<typeof estimate>;
  onMethod: (method: Method) => void;
  onScale: (files: File[], confirmed: boolean) => void;
  pending: boolean;
  mixedUnits: boolean;
  onChange: (file: File, rows: Course[]) => void;
  onAdd: (entry: CourseFile) => void;
  onConfirm: (file: File) => void;
};

const fields = ['name', 'credits', 'grade', 'mapped', 'points'] as const;
const scaleOptics = { borderAlpha: 0 };
const gradeGroups = ['A', 'B', 'C', 'D'].map(letter =>
  SCALE_GRADES.filter(grade => grade.startsWith(letter)));

function GradingScale({ format }: { format: (value: number, digits: number) => string }) {
  const t = useTranslations('gpa');
  return <GlassAccordion variant="tiles" tempo="quick" bounce={false} optics={scaleOptics} className={styles.scale}>
    <GlassAccordionItem value="scale" className={styles.scaleTile}>
      <GlassAccordionTrigger className={styles.scaleTrigger}>
        <span><Table2 size={18} aria-hidden="true" />{t('scale')}</span>
      </GlassAccordionTrigger>
      <GlassAccordionContent className={styles.scaleBody}>
        <div className={styles.gradeGrid}>
          {gradeGroups.map(grades => <div key={grades[0]} className={styles.gradeGroup}>
            <div className={styles.gradeLabels} aria-hidden="true">
              <span>{t('scaleGrade')}</span><span>{t('points')}</span>
            </div>
            <dl>
              {grades.map(grade => <div key={grade}>
                <dt>{grade}</dt><dd>{format(DEFAULT_SCALE[grade], 2)}</dd>
              </div>)}
            </dl>
          </div>)}
        </div>
        <dl className={styles.gradeRules}>
          <div><dt>F / WF</dt><dd>{t('zeroGrade', { points: format(DEFAULT_SCALE.F, 2) })}</dd></div>
          <div><dt>P / CR / T</dt><dd>{t('creditOnly')}</dd></div>
          <div><dt>{t('exclude')}</dt><dd>{t('excludedCredits')}</dd></div>
        </dl>
      </GlassAccordionContent>
    </GlassAccordionItem>
  </GlassAccordion>;
}

function ScaleChoices({ files, onScale }: Pick<Props, 'files' | 'onScale'>) {
  const t = useTranslations('gpa');
  const locale = useLocale();
  // Split unrelated schools, years and levels. One click can cover several
  // pages only when they share the same named school and the same table.
  const groups = new Map<string, { scale: GradeScale; confirmed: boolean; entries: CourseFile[] }>();
  for (const [index, entry] of files.entries()) {
    const scale = entry.recommendation;
    if (!scale) continue;
    const confirmed = !!entry.scaleConfirmed;
    const key = JSON.stringify([scale, confirmed, scale.institution ? null : index]);
    const group = groups.get(key) ?? { scale, confirmed, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  if (!groups.size) return null;
  const regions = new Intl.DisplayNames(locale, { type: 'region', fallback: 'none' });
  return Array.from(groups, ([key, { scale, confirmed, entries }]) => {
    const rows = entries.flatMap(e => e.rows);
    const preview = confirmed ? rows : applyGradeScale(rows, scale);
    const count = preview.filter(r => r.scaleBasis).length;
    if (!count && !confirmed) return null;
    const remaining = preview.filter(r => !r.mapped).length;
    const region = scale.country && regions.of(scale.country);
    const label = [scale.institution, region, scale.year].filter(Boolean).join(' · ');
    return <section key={key} className={styles.suggestion} data-applied={confirmed} data-glass-skip="">
      {files.length > 1 && <small>{entries.map(e => e.file.name).join(' · ')}</small>}
      <div className={styles.suggestionHead}>
        <div>
          <h3>{confirmed && <Check size={18} aria-hidden="true" />}
            {t(confirmed ? 'scaleApplied' : 'scaleSuggested', { count })}</h3>
          {label && <p><bdi>{label}</bdi></p>}
        </div>
        {confirmed ? <button type="button" className={styles.jump}
          onClick={() => onScale(entries.map(e => e.file), false)}>{t('undoScale')}</button>
          : <GlassButton material="tinted" pull={false} className={styles.checkFile}
            icon={<Check aria-hidden="true" />} iconPosition="start"
            onClick={() => onScale(entries.map(e => e.file), true)}>{t(scale.checkPercent ? 'confirmPercent' : 'applyScale')}</GlassButton>}
      </div>
      <div className={styles.scaleLinks}>
        <a href={scale.url} target="_blank" rel="noreferrer noopener">
          <bdi>{scale.title}</bdi> <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
      {!confirmed && <p className={scale.checkPercent ? styles.unmatched : undefined}>
        {t(scale.checkPercent ? 'percentHint' : 'suggestionHint')}
      </p>}
      {remaining > 0 && <p className={styles.unmatched}>{t('unmatched', { count: remaining })}</p>}
      <details>
        <summary>{t('previewScale')}</summary>
        <dl>
          {scale.bands.map(band => <div key={band.evidence}>
            <dt>{band.min.toLocaleString(locale)}–{band.max.toLocaleString(locale)}</dt>
            <dd>{band.letter}</dd>
          </div>)}
          {scale.symbols.map(item => <div key={item.original}>
            <dt><bdi>{item.original}</bdi></dt><dd>{item.letter}</dd>
          </div>)}
        </dl>
        {scale.finding && <p>{scale.finding}</p>}
      </details>
    </section>;
  });
}

export function CourseEditor({ files, summary, pending, mixedUnits, onMethod, onScale, onChange, onAdd, onConfirm }: Props) {
  const editor = useRef<HTMLElement>(null);
  const t = useTranslations('gpa');
  const locale = useLocale();
  const courseCount = files.reduce((count, file) => count + file.rows.length, 0);
  const incompleteFiles = files.filter(entry => !entry.complete);
  const audit = summary.gradeAudit;
  const { method } = summary;
  const carnegie = files.some(file => file.creditUnit === 'carnegie_unit');
  const labels = {
    converted: t(carnegie ? 'carnegie' : 'semester'), original: t('original'),
    hours: t('hours'), equal: t('equal'),
  };
  const column = method === 'equal' ? 'weight' : method === 'hours' ? 'hourColumn' : 'credits';
  const unverified = method === 'converted' && summary.invalidCount > 0 && files.some(entry =>
    entry.rows.some(row => row.creditBasis === 'unverified' && assessCourse(weightedRow(row, method)).missing.credits));
  const offerEqual = method !== 'equal' && summary.gpa === null && !pending && !mixedUnits &&
    !incompleteFiles.length && estimate(files.flatMap(entry => entry.rows), false, 'equal').gpa !== null;
  const hasIssues = summary.invalidCount > 0 || (summary.gpa !== null && summary.reviewCount > 0);
  const format = (value: number | null, digits = 0) => value === null ? '—' :
    value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits || 3 });

  function goToIssue() {
    const target = editor.current?.querySelector<HTMLElement>(
      summary.invalidCount ? '[aria-invalid="true"]' : '[data-review="true"] button',
    );
    target?.focus({ preventScroll: true });
    target?.closest('tr')?.scrollIntoView({ block: 'center' });
  }

  return <section ref={editor} className={styles.editor} aria-labelledby="course-title">
    <div className={styles.heading}>
      <h2 id="course-title" tabIndex={-1}>{t('courseTitle')}</h2>
      <GradingScale format={format} />
    </div>
    {!mixedUnits && !pending && <ScaleChoices files={files} onScale={onScale} />}
    {/* The summary and course rows move with the accordion, so omit them from its glass backdrop. */}
    <div role="status" data-glass-skip="" className={styles.summary}>
      <div className={styles.weighting}>
        <label htmlFor="gpa-weight">{t('weighting')}</label>
        <select id="gpa-weight" value={method} aria-describedby="weight-hint"
          onChange={event => onMethod(event.target.value as Method)}>
          {methods.map(key => <option key={key} value={key}>{labels[key]}</option>)}
        </select>
        <p id="weight-hint">{t(`weightHints.${method}`)}</p>
      </div>
      <dl data-equal={method === 'equal'}>
        <div><dt>{t('estimate')}</dt><dd>{format(summary.gpa, 2)} <small>/ {format(DEFAULT_SCALE['A+'], 2)}</small></dd></div>
        <div><dt>{t('courseCount')}</dt><dd>{courseCount}</dd></div>
        {method !== 'equal' && <div><dt>{t(method === 'hours' ? 'totalHours' : method === 'original' ? 'originalTotal' : 'totalCredits')}</dt>
          <dd>{format(summary.totalCredits)}</dd></div>}
        <div><dt>{t(method === 'hours' ? 'gpaHours' : method === 'equal' ? 'gradedCount' : 'gpaCredits')}</dt>
          <dd>{format(summary.gpaCredits)}</dd></div>
      </dl>
      {pending ? <p data-warning="true">{t('pendingFiles')}</p>
        : mixedUnits ? <p data-warning="true">{t('mixedUnits')}</p>
        : audit && !audit.reconciled ? <p data-warning="true">{t('auditFailed')}</p>
        : !incompleteFiles.length && (
        hasIssues || summary.mixed || offerEqual ? <div className={styles.notice}>
          <p data-warning="true">{summary.mixed ? t('mixedWeights')
            : offerEqual ? t('missingWeight')
            : unverified
            ? t(carnegie ? 'needCarnegie' : 'needSemester')
            : summary.invalidCount
            ? t('toReview', { count: summary.invalidCount })
            : t('includedForReview', { count: summary.reviewCount })}</p>
          <div className={styles.issueActions}>
            {hasIssues && <button type="button" className={styles.jump} onClick={goToIssue}>
              {t(summary.invalidCount ? 'findField' : 'findCourse')}
            </button>}
            {offerEqual && <button type="button" className={styles.jump} onClick={() => onMethod('equal')}>
              {t('useEqual')}
            </button>}
          </div>
        </div> : <p data-warning={!summary.ready}>
          {!courseCount ? t('emptyTable') : summary.gpa === null ? t('noGraded') : t('reviewHint')}
        </p>
      )}
      {incompleteFiles.map(({ file, rows }, index) => (
        <div className={styles.notice} key={JSON.stringify([file.name, file.size, file.lastModified])}>
          <p id={`course-warning-${index}`} data-warning="true">
            {files.length > 1 && <bdi>{file.name}</bdi>}
            {t('partial')}
          </p>
          {rows.length > 0 && <GlassButton material="tinted" pull={false} className={styles.checkFile}
            icon={<Check aria-hidden="true" />} iconPosition="start" aria-describedby={`course-warning-${index}`}
            onClick={() => onConfirm(file)}>{t('checkedFile')}</GlassButton>}
        </div>
      ))}
    </div>
    {audit?.reconciled && summary.gpa !== null && <details className={styles.references} data-glass-skip="">
      <summary>{t(method === 'converted' ? 'gradeAudit' : 'weightAudit')}</summary>
      <p>{t(method === 'converted' ? 'auditFormula' : 'weightFormula')}</p>
      <dl className={styles.audit}>
        {([...SCALE_GRADES, 'WF'] as const).map(grade => {
          const group = audit.byGrade[grade];
          return group && <div key={grade}>
            <dt>{grade}</dt>
            <dd>{format(group.credits)} × {format(GRADE_POINTS[grade], 2)} = {format(group.qualityPoints)}</dd>
          </div>;
        })}
        <div><dt>{t('estimate')}</dt>
          <dd>{format(audit.qualityPoints)} ÷ {format(summary.gpaCredits)} = {format(summary.gpa, 2)}</dd>
        </div>
      </dl>
      {method === 'converted' && !summary.unknownTotal && audit.creditOnly > 0 && <p>{t('outsideGpa', { credits: format(audit.creditOnly) })}</p>}
    </details>}
    {files.map((entry, index) => {
      const { file, rows } = entry;
      const sourceId = 'gpa-source-' + index + '-';
      return <div key={JSON.stringify([file.name, file.size, file.lastModified])} data-glass-skip="" className={styles.group}>
        {files.length > 1 && <h3><bdi>{file.name}</bdi></h3>}
        {!!entry.sources?.length && <details className={styles.references}>
          <summary>{t('sources', { count: entry.sources.length })}</summary>
          <p>{t('sourceHint')}</p>
          <ol>{entry.sources.map((source, i) => <li key={i} id={sourceId + (i + 1)}>
            {source.url ? <a href={source.url} target="_blank" rel="noreferrer noopener">{source.title}</a>
              : <strong>{source.title}</strong>}
            <p>{'rule' in source && t.has(`rules.${source.rule}`) ? t(`rules.${source.rule}`) : source.finding}</p>
          </li>)}</ol>
        </details>}
        <table aria-label={t('table', { name: file.name })}>
          <thead><tr>
            {fields.map(key => <th scope="col" key={key}>{t(key === 'credits' ? column : key)}</th>)}
            <th scope="col" aria-label={t('actions')} />
          </tr></thead>
          <tbody>
            {rows.map((row, index) => <CourseLine key={row.id} row={row} number={index + 1} sources={entry.sources} sourceId={sourceId}
              method={method} column={column} onMethod={onMethod}
              scale={entry.scaleConfirmed ? entry.recommendation : undefined}
              change={changes => onChange(file, rows.map(r => r.id === row.id ? { ...r, ...changes } : r))}
              remove={() => onChange(file, rows.filter(r => r.id !== row.id))} />)}
          </tbody>
        </table>
        <div className={styles.controls}>
          <GlassButton pull={false} className={styles.add} icon={<Plus />} iconPosition="start"
            onClick={() => onAdd(entry)}>{t('addCourse')}</GlassButton>
        </div>
      </div>;
    })}
  </section>;
}

function CourseLine({ row, number, sources, sourceId, method, column, onMethod, scale, change, remove }: {
  scale?: GradeScale;
  method: Method;
  column: 'credits' | 'hourColumn' | 'weight';
  onMethod: Props['onMethod'];
  sources?: Extraction['sources'];
  sourceId: string;
  row: Course; number: number; change: (changes: Partial<Course>) => void; remove: () => void;
}) {
  const t = useTranslations('gpa');
  const { points, missing, excluded, needsReview, invalid } = assessCourse(weightedRow(row, method));
  const locale = useLocale();
  const fieldLabel = (key: typeof fields[number]) => t('rowLabel', { number, field: t(key === 'credits' ? column : key) });
  function citation(id: number) {
    const source = sources?.[id - 1];
    if (source && !source.url) {
      return <a href={'#' + sourceId + id} className={styles.cite} aria-label={source.title} title={source.title}
        onClick={() => {
          const details = document.getElementById(sourceId + id)?.closest('details');
          if (details) details.open = true;
        }}>[{id}]</a>;
    }
    return source && <a href={source.url} title={source.title} className={styles.cite}
      target="_blank" rel="noreferrer noopener" aria-label={source.title}>[{id}]</a>;
  }
  return <tr data-excluded={excluded} data-review={needsReview && !invalid}>
    <td>
      <label><span>{t('name')}</span>
        <textarea rows={1} aria-label={fieldLabel('name')} aria-invalid={missing.name} value={row.name} maxLength={300}
          onChange={event => change({ name: event.target.value })} />
      </label>
      {row.scaleBasis && <small>{t('appliedRule', { rule: row.scaleBasis })}</small>}
      {row.evidence && !row.gradeSource && <small>{t('legend', { text: row.evidence })}</small>}
      {method === 'converted' && row.creditBasis === 'unverified' && row.originalCredits && <small id={sourceId + 'weight-' + number}>
        {t('originalWeight', { value: row.originalCredits })}
      </small>}
      {(row.gradeSource || (method === 'converted' && row.creditSource)) && <small className={styles.conversion}>
        {row.gradeSource && <span>{t('grade')} {row.grade} → {row.mapped} {citation(row.gradeSource)}</span>}
        {method === 'converted' && row.creditSource && <span>{t('credits')} {row.originalCredits && <>{row.originalCredits} → </>}
          {row.credits} {citation(row.creditSource)}</span>}
      </small>}
      {needsReview && !invalid && <button type="button" className={styles.confirm}
        onClick={() => change({ review: false })}><Check size={16} aria-hidden="true" />{t('confirmRow')}</button>}
    </td>
    <td><label><span>{t(column)}</span>
      <input aria-label={fieldLabel('credits')} aria-invalid={missing.credits} value={weight(row, method)}
        readOnly={method === 'equal'}
        aria-describedby={method === 'converted' && row.creditBasis === 'unverified' && row.originalCredits
          ? sourceId + 'weight-' + number : undefined}
        inputMode="decimal" maxLength={24} onChange={event => {
          const value = event.target.value;
          onMethod(method);
          if (method === 'original') change({ localWeight: value });
          if (method === 'hours') change({ hourWeight: value });
          if (method === 'converted') change({ credits: value, creditSource: undefined, creditBasis: undefined });
        }} />
    </label></td>
    <td><label><span>{t('grade')}</span>
      <input aria-label={fieldLabel('grade')} aria-invalid={missing.grade} value={row.grade} maxLength={48}
        onChange={event => {
          const grade = event.target.value;
          const match = scale && matchScale(scale, grade);
          change({ grade, mapped: gradeFromText(grade) ?? match?.letter ?? '', evidence: '',
            gradeSource: undefined, scaleBasis: match?.basis, manualGrade: false });
        }} />
    </label></td>
    <td><label><span>{t('mapped')}</span>
      <select aria-label={fieldLabel('mapped')} aria-invalid={missing.mapped} value={row.mapped}
        onChange={event => change({ mapped: event.target.value as Course['mapped'], evidence: '',
          gradeSource: undefined, scaleBasis: undefined, manualGrade: true })}>
        <option value="">{t('selectGrade')}</option>
        {Object.keys(GRADE_POINTS).map(grade => <option key={grade}>{grade}</option>)}
        <option value="exclude">{t('exclude')}</option>
      </select>
    </label></td>
    <td className={styles.points}><span>{t('points')}</span>
      {points === null ? '—' : points.toLocaleString(locale, { minimumFractionDigits: 2 })}</td>
    <td><button type="button" className={styles.remove} aria-label={t('removeCourse', { number })}
      onClick={remove}><X size={18} aria-hidden="true" /></button></td>
  </tr>;
}
