'use client';

import { useRef } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { DEFAULT_SCALE, GRADE_POINTS } from '@/lib/crm/gpa';
import { assessCourse, courseSummary, gradeFromText, type Course } from '@/lib/gpa/courses';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import styles from './course-editor.module.css';

type CourseFile = { file: File; rows: Course[]; complete: boolean };
type Props = {
  files: CourseFile[];
  pending: boolean;
  onChange: (file: File, rows: Course[]) => void;
  onAdd: (entry: CourseFile) => void;
  onConfirm: (file: File) => void;
};

const fields = ['name', 'credits', 'grade', 'mapped', 'points'] as const;

export function CourseEditor({ files, pending, onChange, onAdd, onConfirm }: Props) {
  const editor = useRef<HTMLElement>(null);
  const t = useTranslations('gpa');
  const locale = useLocale();
  const rows = files.flatMap(entry => entry.rows);
  const incompleteFiles = files.filter(entry => !entry.complete);
  const summary = courseSummary(rows, pending || incompleteFiles.length > 0);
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
      <details className={styles.scale}>
        <summary>{t('scale')}</summary>
        <p>{t('formula')}</p>
        <p>{Object.entries(DEFAULT_SCALE).map(([grade, points]) => <span key={grade}>{grade} {format(points, 2)}</span>)}</p>
      </details>
    </div>
    <div role="status" className={styles.summary}>
      <dl>
        <div><dt>{t('estimate')}</dt><dd>{format(summary.gpa, 2)} <small>/ {format(DEFAULT_SCALE['A+'], 2)}</small></dd></div>
        <div><dt>{t('courseCount')}</dt><dd>{rows.length}</dd></div>
        <div><dt>{t('totalCredits')}</dt><dd>{format(summary.totalCredits)}</dd></div>
        <div><dt>{t('gpaCredits')}</dt><dd>{format(summary.gpaCredits)}</dd></div>
      </dl>
      {pending ? <p data-warning="true">{t('pendingFiles')}</p> : !incompleteFiles.length && (
        hasIssues ? <div className={styles.notice}>
          <p data-warning="true">{summary.invalidCount
            ? t('toReview', { count: summary.invalidCount })
            : t('includedForReview', { count: summary.reviewCount })}</p>
          <button type="button" className={styles.jump} onClick={goToIssue}>
            {t(summary.invalidCount ? 'findField' : 'findCourse')}
          </button>
        </div> : <p data-warning={!summary.ready}>
          {!rows.length ? t('emptyTable') : summary.gpa === null ? t('noGraded') : t('reviewHint')}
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
    {files.map(entry => {
      const { file, rows } = entry;
      return <div key={JSON.stringify([file.name, file.size, file.lastModified])} className={styles.group}>
        {files.length > 1 && <h3><bdi>{file.name}</bdi></h3>}
        <table aria-label={t('table', { name: file.name })}>
          <thead><tr>
            {fields.map(key => <th scope="col" key={key}>{t(key)}</th>)}
            <th scope="col" aria-label={t('actions')} />
          </tr></thead>
          <tbody>
            {rows.map((row, index) => <CourseLine key={row.id} row={row} number={index + 1}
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

function CourseLine({ row, number, change, remove }: {
  row: Course; number: number; change: (changes: Partial<Course>) => void; remove: () => void;
}) {
  const t = useTranslations('gpa');
  const { points, missing, excluded, needsReview, invalid } = assessCourse(row);
  const locale = useLocale();
  const fieldLabel = (key: typeof fields[number]) => t('rowLabel', { number, field: t(key) });
  return <tr data-excluded={excluded} data-review={needsReview && !invalid}>
    <td>
      <label><span>{t('name')}</span>
        <textarea rows={1} aria-label={fieldLabel('name')} aria-invalid={missing.name} value={row.name} maxLength={300}
          onChange={event => change({ name: event.target.value })} />
      </label>
      {row.evidence && <small>{t('legend', { text: row.evidence })}</small>}
      {needsReview && !invalid && <button type="button" className={styles.confirm}
        onClick={() => change({ review: false })}><Check size={16} aria-hidden="true" />{t('confirmRow')}</button>}
    </td>
    <td><label><span>{t('credits')}</span>
      <input aria-label={fieldLabel('credits')} aria-invalid={missing.credits} value={row.credits}
        inputMode="decimal" maxLength={24} onChange={event => change({ credits: event.target.value })} />
    </label></td>
    <td><label><span>{t('grade')}</span>
      <input aria-label={fieldLabel('grade')} aria-invalid={missing.grade} value={row.grade} maxLength={48}
        onChange={event => change({ grade: event.target.value, mapped: gradeFromText(event.target.value) ?? '', evidence: '' })} />
    </label></td>
    <td><label><span>{t('mapped')}</span>
      <select aria-label={fieldLabel('mapped')} aria-invalid={missing.mapped} value={row.mapped}
        onChange={event => change({ mapped: event.target.value as Course['mapped'], evidence: '' })}>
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
