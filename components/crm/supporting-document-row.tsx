'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Download, FileImage, FileText } from 'lucide-react';
import { caseApi, fileUrl, type CaseReference, type WorkspaceFile } from '@/lib/crm/contracts';
import { formatFileSize } from '@/lib/dropbox/shared';
import { NewWindowIcon } from './new-window-icon';
import { request } from './ui';
import s from './crm.module.css';

const uploadTime = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

type DocumentsProps = {
  application: CaseReference;
  files: WorkspaceFile[];
  paused?: boolean;
  reload: (signal: AbortSignal) => Promise<unknown>;
};

export function SupportingDocuments({ application, files, paused = false, reload }: DocumentsProps) {
  const [failedFiles, setFailedFiles] = useState<WorkspaceFile[] | null>(null);
  const documents = files.filter((file) => file.kind === 'document');
  const endpoint = caseApi(application) + '/admin/documents';
  const markPreview = usePreviewReturn(endpoint, !paused && application.kind === 'formal', async (signal) => {
    try {
      const { changed } = await request<{ changed: boolean }>(endpoint, {}, signal);
      if (changed && !signal.aborted) await reload(signal);
      if (!signal.aborted) setFailedFiles(null);
    } catch {
      if (!signal.aborted) setFailedFiles(files);
    }
  });
  return (
    <section className={application.kind === 'preeval' ? s.formalDocuments : undefined}>
      <h3>Supporting Documents <span className={s.sectionCount}>{documents.length}</span></h3>
      {paused && <p className={s.helperText}>File transfers are paused in this preview.</p>}
      {failedFiles === files && (
        <p role="alert" className={s.formError}>
          Unable to sync Dropbox. Refresh to try again.
        </p>
      )}
      {documents.map((file) => (
        <SupportingDocumentRow
          key={file.id}
          file={file}
          endpoint={endpoint + '/' + file.id + '?open=1'}
          download={fileUrl(application, file)}
          showIcon={application.kind === 'preeval'}
          paused={paused}
          onPreview={markPreview}
        />
      ))}
      {!documents.length && <p className={s.helperText}>No supporting documents uploaded.</p>}
    </section>
  );
}

// Only resolve changes once after returning from a clicked preview.
export function usePreviewReturn(
  endpoint: string,
  enabled: boolean,
  onReturn: (signal: AbortSignal) => void,
) {
  const pending = useRef(false);
  const refresh = useEffectEvent(onReturn);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    pending.current = false;
    function onVisibilityChange() {
      if (!pending.current || document.visibilityState !== 'visible') return;
      pending.current = false;
      refresh(controller.signal);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controller.abort();
    };
  }, [endpoint, enabled]);
  return () => {
    pending.current = true;
  };
}

export function SupportingDocumentRow({
  endpoint,
  download,
  file,
  paused,
  onPreview,
  timestampLabel = 'Modified',
  showIcon = !download,
}: {
  showIcon?: boolean;
  timestampLabel?: 'Modified' | 'Uploaded';
  endpoint?: string;
  download?: string;
  file: WorkspaceFile;
  paused?: boolean;
  onPreview?: () => void;
}) {
  const Icon = /\.(png|jpe?g|tiff?|heic|webp)$/i.test(file.name) ? FileImage : FileText;
  const uploaded = file.created_at && new Date(file.created_at);

  const time = uploaded && Number.isFinite(uploaded.getTime()) && (
    <time dateTime={file.created_at}>{uploadTime.format(uploaded)}</time>
  );
  return (
    <div className={s.detailDocument}>
      {showIcon && (
        <span className={s.documentIcon}>
          <Icon size={19} aria-hidden="true" />
        </span>
      )}
      <div>
        <strong>
          {!paused && endpoint ? (
            <a
              className={s.documentNameLink}
              href={endpoint}
              onClick={onPreview}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${file.name} (opens in Dropbox in a new tab)`}
            >
              {download && !showIcon && <NewWindowIcon />}
              <span>{file.name}</span>
              {download && showIcon && <NewWindowIcon />}
            </a>
          ) : (
            file.name
          )}
        </strong>
        <small>
          {file.bytes != null && formatFileSize(file.bytes)}
          {!download && time && <>{file.bytes != null && ' · '}{timestampLabel} {time}</>}
        </small>
        {download && time && <small>Uploaded {time}</small>}
      </div>
      {!download ? (
        endpoint && <NewWindowIcon />
      ) : paused ? (
        <span className={s.helperText}>Transfer paused</span>
      ) : (
        <a
          className={s.documentDownload}
          href={download}
          aria-label={`Download ${file.name}`}
          title={`Download ${file.name}`}
        >
          <Download size={19} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
