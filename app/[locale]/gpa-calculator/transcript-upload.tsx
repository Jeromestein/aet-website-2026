'use client';

import { useEffect, useRef, useState } from 'react';
import { CircleCheck, FileImage, FileSpreadsheet, FileText, LockKeyhole, Plus, Upload, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import '@/components/ui/glass-utilities.css';
import { formatFileSize } from '@/lib/dropbox/shared';
import { acceptedFiles, MAX_FILES, MAX_MB, selectTranscripts, transcriptTypes } from '@/lib/gpa/transcripts';
import { courseRow, type Course } from '@/lib/gpa/courses';
import type { Extraction } from '@/lib/gpa/extract';
import { CourseEditor } from './course-editor';
import styles from './gpa.module.css';

type Selection = ReturnType<typeof selectTranscripts>;
type Entry = Selection['accepted'][number] & {
  status: 'ready' | 'uploading' | 'uploaded' | 'invalid' | 'failed' | 'busy' | 'unavailable' | 'unreadable' | 'incomplete';
  rows: Course[];
  complete: boolean;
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
  const [entries, setEntries] = useState<Entry[]>([]);
  const [errors, setErrors] = useState<Selection['errors']>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasFiles = entries.length > 0;
  const full = entries.length >= MAX_FILES;
  const pending = entries.filter(entry => ['ready', 'failed', 'busy', 'unavailable'].includes(entry.status));
  const extracted = entries.filter(entry => entry.status === 'uploaded');
  const courseId = useRef(0);
  const showResults = useRef(false);
  const limits = { count: MAX_FILES, size: MAX_MB };

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (busy || !showResults.current) return;
    showResults.current = false;
    if (!extracted.length || extracted.length !== entries.length) return;
    const title = document.getElementById('course-title');
    title?.focus({ preventScroll: true });
    title?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [busy, entries.length, extracted.length]);

  function select(files: FileList) {
    if (busy || !files.length) return;
    const selection = selectTranscripts(entries.map(entry => entry.file), Array.from(files));
    setErrors(selection.errors);
    setEntries([...entries, ...selection.accepted.map(item => ({
      ...item, status: 'ready' as const, rows: [], complete: false,
    }))]);
  }

  function update(file: File, changes: Partial<Pick<Entry, 'status' | 'rows' | 'complete'>>) {
    setEntries(current => current.map(entry => entry.file === file ? { ...entry, ...changes } : entry));
  }

  async function upload() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    showResults.current = true;
    setBusy(true);
    setErrors([]);
    try {
      for (const item of pending) {
        if (controller.signal.aborted) break;
        update(item.file, { status: 'uploading' });
        try {
          const response = await fetch('/api/gpa-calculator/upload', {
            method: 'POST', body: item.file, headers: { 'Content-Type': item.type, 'X-GPA-Action': 'extract' },
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(170_000)]),
          });
          const result = await response.json();
          if (!response.ok) {
            const status = ['busy', 'unavailable', 'unreadable', 'incomplete'].includes(result.error)
              ? result.error : [400, 413, 415, 422].includes(response.status) ? 'invalid' : 'failed';
            update(item.file, { status });
            continue;
          }
          if (result.size !== item.file.size || result.type !== item.type || !result.courses?.length) throw new Error();
          const { courses, complete } = result as Extraction;
          update(item.file, { status: 'uploaded', complete, rows: courses.map(row => courseRow(++courseId.current, row)) });
        } catch {
          if (!controller.signal.aborted) update(item.file, { status: 'failed' });
        }
      }
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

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
    {hasFiles && <ul className={styles.list} aria-live="polite">
      {entries.map(({ file, type, status }) => {
        const Icon = type === transcriptTypes.xlsx ? FileSpreadsheet : type === transcriptTypes.pdf ? FileText : FileImage;
        return <li key={JSON.stringify([file.name, file.size, file.lastModified])} data-state={status}>
          <Icon className={styles.fileIcon} size={23} aria-hidden="true" />
          <div className={styles.details}>
            <strong><bdi>{file.name}</bdi></strong>
            <span>{formatFileSize(file.size, locale)}</span>
          </div>
          <span className={styles.status}>
            {status === 'uploaded' && <CircleCheck size={17} aria-hidden="true" />}
            {t(status)}
          </span>
          <button type="button" className={styles.remove} disabled={busy}
            aria-label={t('remove', { name: file.name })} onClick={() => {
              setEntries(current => current.filter(item => item.file !== file));
              setErrors([]);
            }}><X size={19} aria-hidden="true" /></button>
        </li>;
      })}
    </ul>}
    {(busy || pending.length > 0) && <div className={styles.actions}>
      <p id="upload-scope">{t('scope')}</p>
      <GlassButton size="lg" pull={false} material="tinted" className={styles.primary}
        icon={<Upload />} iconPosition="start" disabled={busy} onClick={upload} aria-describedby="upload-scope transcript-privacy">
        {t(busy ? 'uploading' : pending.some(item => item.status === 'ready') ? 'upload' : 'retry')}
      </GlassButton>
    </div>}
    <p className={styles.privacy} id="transcript-privacy">
      <LockKeyhole size={15} aria-hidden="true" />{t('privacy')}
    </p>
    {extracted.length > 0 && <CourseEditor files={extracted} pending={extracted.length !== entries.length}
      onChange={(file, rows) => update(file, { rows })}
      onAdd={entry => update(entry.file, { rows: [...entry.rows, courseRow(++courseId.current)] })}
      onConfirm={file => update(file, { complete: true })} />}
  </section>;
}
