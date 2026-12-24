'use client';

import { useRef } from 'react';
import { Check, Plus, Table2, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { DEFAULT_SCALE, GRADE_POINTS, SCALE_GRADES } from '@/lib/crm/gpa';
import { assessCourse, gradeFromText, type courseSummary, type Course } from '@/lib/gpa/courses';
import type { Extraction } from '@/lib/gpa/extract';
import {
  GlassAccordion, GlassAccordionContent, GlassAccordionItem, GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import styles from './course-editor.module.css';

type CourseFile = { file: File; rows: Course[]; complete: boolean; sources?: Extraction['sources']; creditUnit?: Extraction['creditUnit'] };
type Props = {
  files: CourseFile[];
  summary: ReturnType<typeof courseSummary>;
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

export function CourseEditor({ files, summary, pending, mixedUnits, onChange, onAdd, onConfirm }: Props) {
  const editor = useRef<HTMLElement>(null);
  const t = useTranslations('gpa');
  const locale = useLocale();
  const courseCount = files.reduce((count, file) => count + file.rows.length, 0);
  const incompleteFiles = files.filter(entry => !entry.complete);
  const audit = summary.gradeAudit;
  const unverified = files.some(entry => entry.rows.some(row => row.creditBasis === 'unverified' && row.mapped !== 'exclude'));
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
    {/* The summary and course rows move with the accordion, so omit them from its glass backdrop. */}
    <div role="status" data-glass-skip="" className={styles.summary}>
      <dl>
        <div><dt>{t('estimate')}</dt><dd>{format(summary.gpa, 2)} <small>/ {format(DEFAULT_SCALE['A+'], 2)}</small></dd></div>
        <div><dt>{t('courseCount')}</dt><dd>{courseCount}</dd></div>
        <div><dt>{t('totalCredits')}</dt><dd>{format(summary.totalCredits)}</dd></div>
        <div><dt>{t('gpaCredits')}</dt><dd>{format(summary.gpaCredits)}</dd></div>
      </dl>
      {pending ? <p data-warning="true">{t('pendingFiles')}</p>
        : mixedUnits ? <p data-warning="true">{t('mixedUnits')}</p>
        : audit && !audit.reconciled ? <p data-warning="true">{t('auditFailed')}</p>
        : !incompleteFiles.length && (
        hasIssues ? <div className={styles.notice}>
          <p data-warning="true">{unverified
            ? t(files.some(file => file.creditUnit === 'carnegie_unit') ? 'needCarnegie' : 'needSemester')
            : summary.invalidCount
            ? t('toReview', { count: summary.invalidCount })
            : t('includedForReview', { count: summary.reviewCount })}</p>
          <button type="button" className={styles.jump} onClick={goToIssue}>
            {t(summary.invalidCount ? 'findField' : 'findCourse')}
          </button>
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
      <summary>{t('gradeAudit')}</summary>
      <p>{t('auditFormula')}</p>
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
      {audit.creditOnly > 0 && <p>{t('outsideGpa', { credits: format(audit.creditOnly) })}</p>}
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
            {fields.map(key => <th scope="col" key={key}>{t(key)}</th>)}
            <th scope="col" aria-label={t('actions')} />
          </tr></thead>
          <tbody>
            {rows.map((row, index) => <CourseLine key={row.id} row={row} number={index + 1} sources={entry.sources} sourceId={sourceId}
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

function CourseLine({ row, number, sources, sourceId, change, remove }: {
  sources?: Extraction['sources'];
  sourceId: string;
  row: Course; number: number; change: (changes: Partial<Course>) => void; remove: () => void;
}) {
  const t = useTranslations('gpa');
  const { points, missing, excluded, needsReview, invalid } = assessCourse(row);
  const locale = useLocale();
  const fieldLabel = (key: typeof fields[number]) => t('rowLabel', { number, field: t(key) });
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
      {row.evidence && !row.gradeSource && <small>{t('legend', { text: row.evidence })}</small>}
      {row.creditBasis === 'unverified' && row.originalCredits && <small id={sourceId + 'weight-' + number}>
        {t('originalWeight', { value: row.originalCredits })}
      </small>}
      {(row.gradeSource || row.creditSource) && <small className={styles.conversion}>
        {row.gradeSource && <span>{t('grade')} {row.grade} → {row.mapped} {citation(row.gradeSource)}</span>}
        {row.creditSource && <span>{t('credits')} {row.originalCredits && <>{row.originalCredits} → </>}
          {row.credits} {citation(row.creditSource)}</span>}
      </small>}
      {needsReview && !invalid && <button type="button" className={styles.confirm}
        onClick={() => change({ review: false })}><Check size={16} aria-hidden="true" />{t('confirmRow')}</button>}
    </td>
    <td><label><span>{t('credits')}</span>
      <input aria-label={fieldLabel('credits')} aria-invalid={missing.credits} value={row.credits}
        aria-describedby={row.creditBasis === 'unverified' ? sourceId + 'weight-' + number : undefined}
        inputMode="decimal" maxLength={24} onChange={event => change({ credits: event.target.value,
          creditSource: undefined, creditBasis: undefined, originalCredits: undefined })} />
    </label></td>
    <td><label><span>{t('grade')}</span>
      <input aria-label={fieldLabel('grade')} aria-invalid={missing.grade} value={row.grade} maxLength={48}
        onChange={event => change({ grade: event.target.value, mapped: gradeFromText(event.target.value) ?? '', evidence: '', gradeSource: undefined })} />
    </label></td>
    <td><label><span>{t('mapped')}</span>
      <select aria-label={fieldLabel('mapped')} aria-invalid={missing.mapped} value={row.mapped}
        onChange={event => change({ mapped: event.target.value as Course['mapped'], evidence: '', gradeSource: undefined })}>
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
