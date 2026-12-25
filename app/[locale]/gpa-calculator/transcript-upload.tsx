'use client';

import { startTransition, useEffect, useRef, useState } from 'react';
import { CircleCheck, FileImage, FileSpreadsheet, FileText, LockKeyhole, Plus, Upload, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import '@/components/ui/glass-utilities.css';
import { formatFileSize } from '@/lib/dropbox/shared';
import { acceptedFiles, MAX_FILES, MAX_MB, selectTranscripts, transcriptTypes } from '@/lib/gpa/transcripts';
import { courseRow, type Course } from '@/lib/gpa/courses';
import { analyzeTranscript, type Progress } from '@/lib/gpa/upload-client';
import { applyGradeScale, undoGradeScale } from '@/lib/gpa/grade-choice';
import { estimate, type Method } from '@/lib/gpa/estimate';
import type { Extraction } from '@/lib/gpa/extract';
import { CourseEditor } from './course-editor';
import { AnalysisProgress, FileActivity } from './analysis-progress';
import styles from './gpa.module.css';

type Selection = ReturnType<typeof selectTranscripts>;
type Entry = Selection['accepted'][number] & {
  status: 'ready' | 'uploading' | 'uploaded' | 'invalid' | 'failed' | 'busy' | 'unavailable' | 'unreadable' | 'incomplete';
  rows: Course[];
  complete: boolean;
  creditUnit?: Extraction['creditUnit'];
  sources?: Extraction['sources'];
  recommendation?: Extraction['recommendation'];
  scaleConfirmed?: boolean;
};

function TranscriptIcon() {
  return <span aria-hidden="true" className={styles.folder}>
    <span className={styles.sheet}><b>A+</b></span>
    <span className={styles.glass}><Upload size={26} strokeWidth={2.1} /></span>
  </span>;
}

export function TranscriptUpload() {
  const t = useTranslations('gpa');
  const locale = useLocale();
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [method, setMethod] = useState<Method | 'auto'>('auto');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [errors, setErrors] = useState<Selection['errors']>([]);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const busy = progress !== null;
  const hasFiles = entries.length > 0;
  const full = entries.length >= MAX_FILES;
  const pending = entries.filter(entry => ['ready', 'failed', 'busy', 'unavailable'].includes(entry.status));
  const extracted = entries.filter(entry => entry.status === 'uploaded');
  const allRead = hasFiles && extracted.length === entries.length;
  const mixedUnits = new Set(extracted.map(entry => entry.creditUnit).filter(Boolean)).size > 1;
  const summary = estimate(extracted.flatMap(entry => entry.rows),
    mixedUnits || !allRead || extracted.some(entry => !entry.complete), method);
  const reviewCount = summary.invalidCount + summary.reviewCount;
  const courseId = useRef(0);
  const showResults = useRef(false);
  const limits = { count: MAX_FILES, size: MAX_MB };

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (busy || !showResults.current) return;
    showResults.current = false;
    if (!extracted.length || extracted.length !== entries.length) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const focusResults = () => {
      const title = document.getElementById('course-title');
      title?.focus({ preventScroll: true });
      title?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth' });
    };
    if (reducedMotion) return focusResults();
    // Let the bar finish filling before scrolling the result into view.
    const timer = window.setTimeout(focusResults, 500);
    return () => window.clearTimeout(timer);
  }, [busy, entries.length, extracted.length]);

  function select(files: FileList) {
    if (busy || !files.length) return;
    const selection = selectTranscripts(entries.map(entry => entry.file), Array.from(files));
    if (selection.accepted.length) setMethod('auto');
    setErrors(selection.errors);
    setEntries([...entries, ...selection.accepted.map(item => ({
      ...item, status: 'ready' as const, rows: [], complete: false,
    }))]);
  }

  function update(file: File, changes: Partial<Pick<Entry, 'status' | 'rows' | 'complete' | 'sources' | 'creditUnit' | 'recommendation'>>) {
    setEntries(current => current.map(entry => entry.file === file ? { ...entry, ...changes } : entry));
  }

  function confirmScale(files: File[], confirmed: boolean) {
    setEntries(current => current.map(entry => {
      if (!entry.recommendation || !files.includes(entry.file)) return entry;
      const rows = confirmed ? applyGradeScale(entry.rows, entry.recommendation) : undoGradeScale(entry.rows);
      return { ...entry, rows, scaleConfirmed: confirmed };
    }));
  }

  async function upload() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    showResults.current = true;
    setErrors([]);
    try {
      for (const [index, item] of pending.entries()) {
        if (controller.signal.aborted) break;
        const current = { index: index + 1, count: pending.length };
        setProgress({ ...current, phase: 'sending' });
        update(item.file, { status: 'uploading' });
        try {
          const analysis = await analyzeTranscript(item.file, item.type, controller.signal,
            transfer => setProgress({ ...current, ...transfer }));
          if (controller.signal.aborted) break;
          if (analysis.status !== 'uploaded') {
            update(item.file, { status: analysis.status });
            continue;
          }
          const { courses, complete, sources, creditUnit, recommendation } = analysis.result;
          const rows = courses.map(row => courseRow(++courseId.current, row));
          if (current.index === current.count) {
            // Keep feedback responsive while React checks the rows and renders a long table.
            setProgress({ ...current, phase: 'checking' });
            startTransition(() => update(item.file, { status: 'uploaded', complete, rows, sources, creditUnit, recommendation }));
          } else {
            update(item.file, { status: 'uploaded', complete, rows, sources, creditUnit, recommendation });
          }
        } catch {
          if (!controller.signal.aborted) update(item.file, { status: 'failed' });
        }
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) startTransition(() => setProgress(null));
    }
  }

  const fileList = hasFiles && <ul className={styles.list} aria-live="polite">
    {entries.map(({ file, type, status }) => {
      const Icon = type === transcriptTypes.xlsx ? FileSpreadsheet : type === transcriptTypes.pdf ? FileText : FileImage;
      return <li key={JSON.stringify([file.name, file.size, file.lastModified])} data-state={status}>
        <Icon className={styles.fileIcon} size={23} aria-hidden="true" />
        <div className={styles.details}>
          <strong><bdi>{file.name}</bdi></strong>
          {(!busy || entries.length > 1) && <span>{formatFileSize(file.size, locale)}</span>}
        </div>
        <span className={styles.status}>
          {status === 'uploaded' && <CircleCheck size={17} aria-hidden="true" />}
          {status === 'uploading' && progress ? <FileActivity progress={progress} /> : t(status)}
        </span>
        {!busy && <button type="button" className={styles.remove}
          aria-label={t('remove', { name: file.name })} onClick={() => {
            setMethod('auto');
            setEntries(current => current.filter(item => item.file !== file));
            setErrors([]);
          }}><X size={19} aria-hidden="true" /></button>}
      </li>;
    })}
  </ul>;

  return <section className={styles.upload} data-status-glass="" aria-labelledby="transcript-title">
    <input ref={picker} hidden type="file" multiple accept={acceptedFiles} disabled={busy || full}
      aria-label={t('choose')} onChange={event => {
        if (event.target.files) select(event.target.files);
        event.target.value = '';
      }} />
    <div className={styles.drop} data-compact={hasFiles} data-dragging={dragging}
      onDragOver={event => {
        event.preventDefault();
        if (!busy && !full && event.dataTransfer.types.includes('Files')) setDragging(true);
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        select(event.dataTransfer.files);
      }}>
      <TranscriptIcon />
      <div className={styles.instructions}>
        <h2 id="transcript-title">{t(dragging ? 'release' : hasFiles ? 'files' : 'drop')}</h2>
        <p id="transcript-limits">{t('formats', limits)}</p>
      </div>
      {!full && <GlassButton size="lg" pull={false} disabled={busy} className={hasFiles ? styles.add : styles.primary}
        material={hasFiles ? 'clear' : 'tinted'} icon={hasFiles ? <Plus /> : <Upload />} iconPosition="start"
        aria-describedby="transcript-limits transcript-privacy" onClick={() => picker.current?.click()}>
        {t(hasFiles ? 'add' : 'choose')}
      </GlassButton>}
    </div>

    {errors.length > 0 && <ul className={styles.errors} role="alert">
      {errors.map(({ name, reason }, i) => <li key={i}><bdi>{name}</bdi> — {t(reason, limits)}</li>)}
    </ul>}
    {busy || allRead ? <AnalysisProgress progress={progress} reviewCount={reviewCount}
      needsReview={summary.gpa === null || reviewCount > 0}>{fileList}</AnalysisProgress> : fileList}
    {!busy && pending.length > 0 && <div className={styles.actions}>
      <p id="upload-scope">{t('scope')}</p>
      <GlassButton size="lg" pull={false} material="tinted" className={styles.primary} tempo="quick"
        icon={<Upload aria-hidden="true" />} iconPosition="start" onClick={upload}
        aria-describedby="upload-scope transcript-privacy">
        {t(pending.some(item => item.status === 'ready') ? 'upload' : 'retry')}
      </GlassButton>
    </div>}
    <p className={styles.privacy} id="transcript-privacy">
      <LockKeyhole size={15} aria-hidden="true" />{t('privacy')}
    </p>
    {extracted.length > 0 && <CourseEditor files={extracted} pending={!allRead} mixedUnits={mixedUnits} summary={summary} onMethod={setMethod}
      onScale={confirmScale}
      onChange={(file, rows) => update(file, { rows })}
      onAdd={entry => update(entry.file, { rows: [...entry.rows, courseRow(++courseId.current)] })}
      onConfirm={file => update(file, { complete: true })} />}
  </section>;
}
