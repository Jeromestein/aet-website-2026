'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ApplicationIdField, LookupButton, LookupField } from '@/components/ui/application-lookup';
import { FormInput } from '@/components/ui/form-input';
import { FormSelect } from '@/components/ui/form-select';
import { CHUNK_SIZE, ACCEPTED_FILES, DocumentError, validateFile, type ErrorCode as DocumentErrorCode, type FileEntry, type FilePage } from '@/lib/dropbox/shared';
import styles from './documents.module.css';
import type { CustomerStatus, LocalPreEvaluationStatus } from '@/lib/customer-status/model';
import { copy as preEvaluationCopy } from '@/lib/preeval/copy';
import { documentLimit, validateDocuments } from '@/lib/preeval/upload-limits';
import type { UploadRecovery as Recovery } from '@/lib/preeval/upload-recovery';
import { UploadedFileRow, UploadedFilesPanel, UploadPanel, UploadQueueRow } from './upload-panel';
import { UploadRecovery } from './upload-recovery';
import { contentHash, base64 } from '@/lib/dropbox/upload-client';

type ErrorCode = DocumentErrorCode | 'localFull' | 'invalid_file' | 'file_limit' | 'document_total_size_limit';
type Status = 'pending' | 'hashing' | 'uploading' | 'saving' | 'success' | 'failed' | 'cancelled';
type QueueFile = { id: string; file: File; status: Status; percent: number; error?: ErrorCode; archiveFailed?: boolean };
class RequestError extends Error {
  constructor(public code: ErrorCode, public status: number, public retryAfter = 1) { super(code); }
}
async function request<T>(url: string, init: RequestInit, token?: string): Promise<T> {
  const response = await fetch(url, {
    ...init, cache: 'no-store',
    headers: { ...init.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = url.startsWith('/api/customer-status') &&
      !['invalid','fileType','tooLarge','localFull','invalid_file','file_limit','document_total_size_limit'].includes(data.error)
      ? [401,403,404].includes(response.status) ? 'access' : 'upstream'
      : data.error ?? 'upstream';
    throw new RequestError(code, response.status, Math.min(300, Number(response.headers.get('Retry-After')) || 1));
  }
  return data;
}
function errorCode(error: unknown): ErrorCode {
  return error instanceof RequestError || error instanceof DocumentError ? error.code : 'upstream';
}
function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
}

type LocalStatus = Pick<CustomerStatus, 'id' | 'source' | 'documents' | 'localTest'> | LocalPreEvaluationStatus;
type ManagerProps = {
  office?: string | null;
  embedded?: boolean; uploadPanelId?: string; canUpload?: boolean;
  uploadLater?: ReactNode;
  showPreviewLink?: boolean; onBusyChange?: (busy: boolean) => void;
} & ({ token: string; local?: never } | { local: LocalStatus; token?: never });

function localFiles(record: LocalStatus) {
  const existing = 'kind' in record ? record.readOnlyApplication.files ?? []
    : record.documents?.state === 'indexed' ? record.documents.files : [];
  return [
    ...existing.map(file => ({ ...file, pathDisplay: '' })),
    ...(record.localTest?.files ?? []).map(file => ({ ...file, pathDisplay: '', test: true })),
  ];
}

function changeLocalFiles(record: LocalStatus, file?: File, signal?: AbortSignal) {
  const form = new FormData();
  form.set('applicationId', record.id);
  form.set('source', record.source);
  if ('kind' in record) form.set('service', record.kind);
  form.set('action', file ? 'upload' : 'clear');
  if (file) form.set('file', file);
  return request('/api/customer-status/local', {method:'POST', body:form, signal});
}

/** showPreviewLink is for a trusted staff host, not a customer-controlled URL flag. */
export function FileManager({ token, local, office, canUpload = true, showPreviewLink = false, onBusyChange, embedded = false, uploadPanelId, uploadLater }: ManagerProps) {
  const t = useTranslations('documents');
  const preEvaluation = local && 'kind' in local;
  const p = preEvaluationCopy(useLocale());
  function uploadError(code: ErrorCode) {
    if (code === 'file_limit') return p.uploadLimits;
    if (code === 'invalid_file' || code === 'document_total_size_limit') return p[code];
    return t(`errors.${code}`);
  }
  const [files, setFiles] = useState<(FileEntry & {test?:boolean})[]>(() => local ? localFiles(local) : []);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [listBusy, setListBusy] = useState(false);
  const [listError, setListError] = useState<ErrorCode | null>(null);
  const [queue, setQueue] = useState<QueueFile[]>([]);
  const [selectionError, setSelectionError] = useState<ErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [batchError, setBatchError] = useState<ErrorCode | null>(null);
  const [recoveryRevision, setRecoveryRevision] = useState(0);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryPending, setRecoveryPending] = useState(!local);
  const recovery = useRef<Recovery | null>(null);
  const cancelled = useRef(new Set<string>());
  const active = useRef<AbortController | null>(null);
  const listController = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const completionAudio = useRef<AudioContext | null>(null);

  async function refresh(cursor?: string, sync = false) {
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setListBusy(true); setListError(null);
    try {
      if (local) {
        const record = await request<LocalStatus>('/api/customer-status' + (local.source === 'preview' ? '?source=preview' : ''), {
          method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({applicationId:local.id}), signal:controller.signal,
        });
        if (record.source !== local.source || !record.localTest || ('kind' in record) !== preEvaluation)
          throw new DocumentError('access');
        if (!controller.signal.aborted) setFiles(localFiles(record));
        return;
      }
      const page = await request<FilePage>(`/api/dropbox/viewFilesListFolder${cursor ? `?cursor=${encodeURIComponent(cursor)}` : sync ? '?sync=1' : ''}`, { signal: controller.signal }, token);
      if (controller.signal.aborted) return;
      setFiles(previous => cursor ? Array.from(new Map([...previous, ...page.files].map(file => [file.id, file])).values()) : page.files);
      setNextCursor(page.nextCursor);
    } catch (error) { if (!controller.signal.aborted) setListError(errorCode(error)); }
    finally { if (!controller.signal.aborted) setListBusy(false); }
  }
  useEffect(() => {
    mounted.current = true;
    if (!local) void refresh();
    return () => { mounted.current = false; listController.current?.abort(); active.current?.abort(); void completionAudio.current?.close().catch(() => {}); };
    // A token change remounts this manager through its parent's key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function clearTests() {
    if (!local || busy || listBusy || recoveryBusy) return;
    setRecoveryBusy(true);
    try {
      await changeLocalFiles(local);
      setSelectionError(null);
      setQueue(previous => previous.filter(row => row.status !== 'success'));
      await refresh();
    } catch (error) { setListError(errorCode(error)); }
    finally { setRecoveryBusy(false); }
  }

  function select(selected: FileList | null) {
    if (busy || recoveryBusy || !selected) return;
    try {
      const incoming = Array.from(selected);
      if (preEvaluation) {
        const pending = queue.filter(row => row.status !== 'success').map(row => row.file);
        const limit = documentLimit([...files, ...pending, ...incoming]);
        if (limit) return setSelectionError(limit);
        try { validateDocuments(incoming); } catch { return setSelectionError('invalid_file'); }
      } else {
        incoming.forEach(file => validateFile(file.name, file.size, file.type));
        if (incoming.length + queue.length > 20) throw new DocumentError('invalid');
      }
      setSelectionError(null);
      setQueue(previous => [...previous, ...incoming.map(file => ({ id: crypto.randomUUID(), file, status: 'pending' as const, percent: 0 }))]);
    } catch (error) { setSelectionError(errorCode(error)); }
  }
  function update(id: string, patch: Partial<QueueFile>) {
    setQueue(previous => previous.map(row => row.id === id ? { ...row, ...patch } : row));
  }
  async function upload() {
    if (busy || recoveryBusy || !canUpload) return;
    // Unlock audio during the upload click; sound failure must never block saving.
    try {
      completionAudio.current ??= new AudioContext();
      void completionAudio.current.resume().catch(() => {});
    } catch { /* Audio is optional in browsers that block or do not support it. */ }
    const pending = queue.filter(item => item.status === 'pending' || item.status === 'failed' || item.status === 'cancelled');
    let saved = 0;
    setBatchError(null);
    recovery.current = null;
    setBusy(true); onBusyChange?.(true);
    const batch = (action: string) => local ? Promise.resolve() : request('/api/dropbox/upload-batch', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
    }, token);
    try { if (pending.length) await batch('start'); }
    catch (error) {
      for (const row of pending) update(row.id, { status: 'failed', error: errorCode(error) });
      setRecoveryRevision(value => value + 1);
      setBusy(false); onBusyChange?.(false); return;
    }
    cancelled.current.clear();
    for (const row of pending) {
      if (!mounted.current) break;
      if (cancelled.current.has(row.id)) continue;
      const controller = new AbortController();
      active.current = controller;
      let uploadKey: string | undefined;
      let committing = false;
      const post = <T,>(body: object) => request<T>('/api/dropbox/chunked-upload', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal,
      }, token);
      update(row.id, { status: 'hashing', percent: 0, error: undefined, archiveFailed: false });
      try {
        let result: { archive: string };
        if (local) {
          update(row.id, { status: 'uploading' });
          await changeLocalFiles(local, row.file, controller.signal);
          result = { archive: 'skipped' };
        } else if (row.file.size <= CHUNK_SIZE) {
          controller.signal.throwIfAborted();
          update(row.id, { status: 'saving' });
          committing = true;
          const form = new FormData(); form.append('file', row.file);
          // Commit requests are deliberately not auto-retried: a lost response
          // can still mean the file was saved, especially with autorename.
          result = await request('/api/dropbox/upload', { method: 'POST', body: form, signal: controller.signal }, token);
        } else {
          const hash = await contentHash(row.file, controller.signal);
          const started = await post<{ uploadKey: string }>({
            action: 'start', fileName: row.file.name, fileSize: row.file.size, mime: row.file.type, contentHash: hash,
          });
          uploadKey = started.uploadKey;
          for (let offset = 0; offset < row.file.size; offset += CHUNK_SIZE) {
            controller.signal.throwIfAborted();
            update(row.id, { status: 'uploading' });
            const chunkData = await base64(row.file.slice(offset, offset + CHUNK_SIZE));
            const body = { action: 'append', uploadKey, chunkIndex: Math.floor(offset / CHUNK_SIZE), chunkData };
            let appended: { uploadKey: string; offset: number } | undefined;
            for (let attempt = 0; attempt < 3; attempt++) {
              controller.signal.throwIfAborted();
              try { appended = await post(body); break; }
              catch (error) {
                if (controller.signal.aborted || attempt === 2 || error instanceof RequestError && error.status < 500 && error.status !== 429) throw error;
                await delay((error instanceof RequestError ? error.retryAfter : 1) * 1000 * (attempt + 1), controller.signal);
              }
            }
            if (!appended) throw new Error('append');
            uploadKey = appended.uploadKey;
            update(row.id, { percent: Math.min(99, Math.round(appended.offset / row.file.size * 100)) });
          }
          controller.signal.throwIfAborted();
          update(row.id, { status: 'saving' });
          committing = true;
          result = await post({ action: 'finish', uploadKey });
          uploadKey = undefined;
        }
        update(row.id, { status: 'success', percent: 100, archiveFailed: result.archive === 'failed' });
        saved++;
      } catch (error) {
        update(row.id, {
          status: controller.signal.aborted ? 'cancelled' : 'failed',
          error: controller.signal.aborted ? undefined
            : committing && !(error instanceof RequestError) ? 'uncertain' : errorCode(error),
        });
        if (uploadKey && !committing) {
          await request('/api/dropbox/chunked-upload', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'cancel', uploadKey }), signal: AbortSignal.timeout(10000),
          }, token).catch(() => {});
        }
      }
    }
    if (saved === pending.length) {
      try { await batch('complete'); }
      catch (error) { setBatchError(errorCode(error)); saved = 0; }
    }
    active.current = null;
    if (mounted.current) {
      setBusy(false); onBusyChange?.(false);
      if (saved > 0 && saved === pending.length) {
        const audio = completionAudio.current;
        if (audio?.state === 'running') {
          try {
            const start = audio.currentTime;
            for (const [frequency, volume] of [[1046.5, .12], [1568, .04]]) {
              const tone = audio.createOscillator(), gain = audio.createGain();
              tone.frequency.value = frequency;
              gain.gain.setValueAtTime(0, start);
              gain.gain.linearRampToValueAtTime(volume, start + .012);
              gain.gain.exponentialRampToValueAtTime(.001, start + .65);
              tone.connect(gain); gain.connect(audio.destination);
              tone.start(start); tone.stop(start + .7);
              tone.onended = () => { tone.disconnect(); gain.disconnect(); };
            }
          } catch { /* Keep the visual confirmation when audio is unavailable. */ }
        }
      }
      await refresh();
      setRecoveryRevision(value => value + 1);
    }
  }
  async function remove(row: QueueFile) {
    if (busy || recoveryBusy) return;
    setRecoveryBusy(true); onBusyChange?.(true);
    try {
      if (!local && ['failed', 'cancelled'].includes(row.status)) {
        // Use the rendered attempt snapshot, never a newly discovered retry.
        if (!recovery.current) throw new Error('recovery_unavailable');
        const matches = recovery.current.uploads.filter(upload => upload.source === 'document' && upload.name === row.file.name);
        // A different tab may have retried this name. An active attempt must
        // be explicitly abandoned from the persisted list, not an old queue row.
        if (matches.some(upload => upload.state !== 'failed')) throw new Error('upload_in_progress');
        for (const upload of matches) {
          await request('/api/dropbox/upload-recovery', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(upload) }, token);
        }
      }
      setQueue(previous => previous.filter(item => item.id !== row.id));
    } catch { setBatchError('upstream'); }
    finally { setRecoveryRevision(value => value + 1); setRecoveryBusy(false); onBusyChange?.(false); }
  }
  function cancel(row: QueueFile) {
    cancelled.current.add(row.id);
    if (row.status === 'hashing' || row.status === 'uploading') active.current?.abort();
    update(row.id, { status: 'cancelled' });
  }
  const allSaved = !busy && !recoveryBusy && !recoveryPending && !batchError && queue.length > 0 && queue.every(row => row.status === 'success');
  const savedFiles = <UploadedFilesPanel disabled={listBusy || !!local && (busy || recoveryBusy)} onRefresh={() => { void refresh(undefined, true); setRecoveryRevision(value => value + 1); }}>
      {listBusy && <p role="status">{t('loading')}</p>}
      {listError && <p className={styles.error} role="alert">{t(`errors.${listError}`)}</p>}
      {!listBusy && !listError && !files.length && !(preEvaluation && local.readOnlyApplication.files === null) && <p>{t('empty')}</p>}
      {!!files.length && <ul className={styles.files}>{files.map(file => <UploadedFileRow key={file.id} state={file.test ? t('localTest') : undefined} size={file.size} uploadedAt={file.uploadedAt}
        name={showPreviewLink && file.pathDisplay
          ? <a href={`https://www.dropbox.com/preview${file.pathDisplay.split('/').map(encodeURIComponent).join('/')}`} target="_blank" rel="noopener noreferrer">{file.name}</a>
          : file.name} />)}</ul>}
      {local && files.some(file => file.test) &&
        <button type="button" disabled={busy || recoveryBusy || listBusy} onClick={clearTests}>{t('clearLocal')}</button>}
      {nextCursor && <button type="button" disabled={listBusy} onClick={() => void refresh(nextCursor)}>{t('more')}</button>}
    </UploadedFilesPanel>;
  return <div className={embedded ? `${styles.manager} ${styles.embedded}` : styles.manager} aria-busy={busy}>
    {!uploadLater && savedFiles}
    {canUpload && !local && <UploadRecovery endpoint="/api/dropbox/upload-recovery" completeEndpoint="/api/dropbox/upload-batch" token={token}
      revision={recoveryRevision} disabled={busy || recoveryBusy} onList={value => { recovery.current = value; setRecoveryPending(value.pending); }} onBusyChange={value => { setRecoveryBusy(value); onBusyChange?.(value); }}
      onAbandon={name => setQueue(previous => previous.filter(row => row.file.name !== name || !['failed', 'cancelled'].includes(row.status)))}
      onChange={() => { setBatchError(null); void refresh(); }} />}
    {canUpload ? <UploadPanel id={uploadPanelId} office={office} localTest={!!local} accept={preEvaluation ? '.pdf,.jpg,.jpeg,.png' : ACCEPTED_FILES} disabled={busy || recoveryBusy} onSelect={select}
      uploadLater={!files.length ? uploadLater : undefined}
      rules={preEvaluation
        ? <><span>PDF · JPG · PNG</span><span>{p.uploadLimits}</span><span>{p.document_total_size_limit}</span><span>{t('localFiles')}</span></>
        : <><span>PDF · JPG · PNG · DOC(X)</span><span>{t('limits')}</span><span>{local ? t('localFiles') : t('chunks')}</span></>}
      uploading={busy} completed={allSaved ? queue.length : 0} canSubmit={!!batchError || queue.some(row => row.status !== 'success')} onUpload={upload}>
      {batchError && <p className={styles.error} role="alert">{t(`errors.${batchError}`)}</p>}
      {selectionError && <p className={styles.error} role="alert">{uploadError(selectionError)}</p>}
      {!!queue.length && <ul className={styles.queue}>{queue.map(row => <UploadQueueRow key={row.id} file={row.file} status={row.status} percent={row.percent}
        controls={!busy ? <button type="button" disabled={recoveryBusy} onClick={() => void remove(row)} aria-label={t('removeNamed', { name: row.file.name })}>{t('remove')}</button>
          : ['pending', 'hashing', 'uploading'].includes(row.status) && <button type="button" onClick={() => cancel(row)} aria-label={t('cancelNamed', { name: row.file.name })}>{t('cancel')}</button>}>
        {row.error && <p className={styles.error} role="alert">{uploadError(row.error)}</p>}
        {row.archiveFailed && <p className={styles.warning} role="status">{t('archiveFailed')}</p>}
      </UploadQueueRow>)}</ul>}
    </UploadPanel> : <p className={styles.panel} role="status">{t('errors.readOnly')}</p>}
    {uploadLater && savedFiles}
  </div>;
}

export function DocumentsAccess({ enabled }: { enabled: boolean }) {
  const t = useTranslations('documents');
  const [kind, setKind] = useState('evaluation');
  const [access, setAccess] = useState<{ token: string; office: string; canUpload: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    const form = new FormData(event.currentTarget);
    try {
      setAccess(await request('/api/dropbox/access', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, applicationId: String(form.get('applicationId')).trim(), email: String(form.get('email')).trim() }),
      }));
    } catch (failure) { setError(errorCode(failure)); }
    finally { setBusy(false); }
  }
  if (!enabled) return <p className={styles.panel} role="status">{t('errors.unavailable')}</p>;
  if (access) return <>
    <p className={styles.context}>{t('office', { office: access.office })}</p>
    <FileManager token={access.token} office={kind === 'evaluation' ? access.office : undefined} canUpload={access.canUpload} key={access.token} onBusyChange={setUploading} />
    <button type="button" className={styles.reset} disabled={uploading} onClick={() => { setAccess(null); setKind('evaluation'); setError(null); }}>{t('otherApplication')}</button>
  </>;
  return <form onSubmit={unlock} className={styles.access} data-status-glass="">
    <h2>{t('accessTitle')}</h2><p>{t('intro')}</p>
    <div className={styles.fields}>
      <LookupField id="application-kind" label={t('kind')}>
        <FormSelect id="application-kind" name="kind" value={kind} onChange={setKind} disabled={busy}
          className={styles.kind} aria-label={t('kind')} options={[
            { value: 'evaluation', label: t('evaluation') },
            { value: 'pre-evaluation', label: t('preEvaluation') },
          ]} />
      </LookupField>
      <ApplicationIdField id="application-id" required maxLength={36} disabled={busy}
        pattern="[A-Fa-f0-9]{8}(-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}" />
      <LookupField id="application-email" label={t('email')}>
        <FormInput id="application-email" name="email" type="email" autoComplete="email" required maxLength={254} disabled={busy} />
      </LookupField>
    </div>
    {error && <p className={styles.error} role="alert">{t(`errors.${error}`)}</p>}
    <LookupButton busy={busy} label={t('open')} loadingLabel={t('loading')} />
    <p className={styles.note}>{t('privacy')}</p>
  </form>;
}
