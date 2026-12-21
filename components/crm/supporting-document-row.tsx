'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { caseApi, fileUrl, type CaseReference, type WorkspaceFile } from '@/lib/crm/contracts';
import { formatFileSize } from '@/lib/dropbox/shared';
import { NewWindowIcon } from './new-window-icon';
import { request } from './ui';
import s from './crm.module.css';

const uploadTime = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
});

type DocumentsProps = {
  application: CaseReference;
  files: WorkspaceFile[];
  paused?: boolean;
  reload: (signal: AbortSignal) => Promise<unknown>;
};

export function SupportingDocuments({ application, files, paused = false, reload }: DocumentsProps) {
  const pending = useRef(false);
  const [failedFiles, setFailedFiles] = useState<WorkspaceFile[] | null>(null);
  const documents = files.filter(file => file.kind === 'document');
  const endpoint = caseApi(application) + '/admin/documents';
  const handleSync = useEffectEvent(async (signal: AbortSignal) => {
    try {
      const { changed } = await request<{ changed: boolean }>(endpoint, {}, signal);
      if (changed && !signal.aborted) await reload(signal);
      if (!signal.aborted) setFailedFiles(null);
    } catch {
      if (!signal.aborted) setFailedFiles(files);
    }
  });
  // One reconciliation when staff return from a preview. Ordinary tab switches
  // and opening a case never trigger a Dropbox scan.
  useEffect(() => {
    if (paused || application.kind !== 'formal') return;
    const controller = new AbortController();
    pending.current = false;
    function onVisibilityChange() {
      if (!pending.current || document.visibilityState !== 'visible') return;
      pending.current = false;
      void handleSync(controller.signal);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controller.abort();
    };
  }, [endpoint, application.kind, paused]);
  return <section><h3>Supporting Documents</h3>
    {paused && <p className={s.helperText}>File transfers are paused in this preview.</p>}
    {failedFiles === files && <p role="alert" className={s.formError}>Unable to sync Dropbox. Refresh to try again.</p>}
    {documents.map(file => <SupportingDocumentRow key={file.id} application={application} file={file}
      paused={paused} onPreview={() => { pending.current = true; }}/>)}
    {!documents.length && <p className={s.helperText}>No supporting documents uploaded.</p>}
  </section>;
}

function SupportingDocumentRow({ application, file, paused, onPreview }: {
  application: CaseReference; file: WorkspaceFile; paused: boolean; onPreview: () => void;
}) {
  const endpoint = `${caseApi(application)}/admin/documents/${file.id}?open=1`;
  const uploaded = file.created_at && new Date(file.created_at);

  return <div className={s.detailDocument}>
    <div>
      <strong>{!paused
        ? <a className={s.documentNameLink} href={endpoint} onClick={onPreview} target="_blank" rel="noopener noreferrer"
            aria-label={`${file.name} (opens in Dropbox in a new tab)`}>
            <NewWindowIcon /><span>{file.name}</span>
          </a>
        : file.name}</strong>
      <small>{formatFileSize(file.bytes)}</small>
      {uploaded && Number.isFinite(uploaded.getTime()) && <small>Uploaded <time dateTime={file.created_at}>{uploadTime.format(uploaded)}</time></small>}
    </div>
    {paused ? <span className={s.helperText}>Transfer paused</span> : <a className={s.documentDownload} href={fileUrl(application, file)} aria-label={`Download ${file.name}`} title={`Download ${file.name}`}>
      <Download size={19} aria-hidden="true"/>
    </a>}
  </div>;
}
