'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { dropboxPreviewUrl, formatFileSize, type FileEntry } from '@/lib/dropbox/shared';
import type { WorkspaceRow } from '@/lib/crm/contracts';
import { SupportingDocumentRow, usePreviewReturn } from './supporting-document-row';
import { request, WorkspaceError } from './ui';
import s from './crm.module.css';

type DocumentEntry = FileEntry | (Omit<FileEntry, 'pathDisplay'> & { preview: string });
type Page = { files: DocumentEntry[]; nextCursor: string | null };
type Props = {
  kind: string;
  id: string;
  history?: Pick<WorkspaceRow, 'office' | 'updated_at'>;
  source?: 'live' | 'preview';
  active?: boolean;
  onBlocked?: (error: WorkspaceError) => void;
};

function failureMessage(error: unknown) {
  if (error instanceof WorkspaceError) {
    if (error.status === 401) return 'Please sign in again to view documents.';
    if (error.status === 403) return 'You do not have access to these documents.';
    if (error.code === 'office_required') return 'An assigned office is needed to locate these files.';
    if (error.code === 'history_unavailable')
      return 'Historical documents are unavailable in this workspace.';
    if (error.code === 'refresh_documents') return 'This file list has expired. Refresh to load it again.';
  }
  return 'Documents could not be loaded. Please try again.';
}

export function CaseDocuments({ kind, id, source = 'live', history, active = true, onBlocked }: Props) {
  const [page, setPage] = useState<Page | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const supported = kind === 'formal' || kind === 'preeval';
  const formal = kind === 'formal' && source !== 'preview';
  const query = new URLSearchParams(
    history
      ? { source: 'history', office: history.office || '', updated_at: history.updated_at || '' }
      : { source },
  );
  const endpoint = `/api/staff-records/${kind}/${encodeURIComponent(id)}/documents?${query}`;

  async function load(next?: string) {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError('');
    try {
      const result = await request<Page>(
        endpoint + (next ? '&cursor=' + encodeURIComponent(next) : ''),
        undefined,
        current.signal,
      );
      if (current.signal.aborted) return;
      setPage((previous) => {
        const items = next && previous ? [...previous.files, ...result.files] : result.files;
        return { ...result, files: Array.from(new Map(items.map((file) => [file.id, file])).values()) };
      });
    } catch (failure) {
      if (current.signal.aborted) return;
      if (failure instanceof WorkspaceError && [401, 403, 404, 409].includes(failure.status)) {
        setPage(null);
        onBlocked?.(failure);
      }
      setError(failureMessage(failure));
    } finally {
      if (!current.signal.aborted) setBusy(false);
    }
  }

  const markPreview = usePreviewReturn(endpoint, formal && active, () => void load());
  const open = useEffectEvent(() => {
    if (!page) void load();
    else setBusy(false);
  });
  // The parent keys this panel by record version. Keep completed pages across tab switches.
  useEffect(() => {
    if (!active || !supported) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) open();
    });
    return () => {
      cancelled = true;
      controller.current?.abort();
    };
  }, [active, supported, endpoint]);

  if (!active) return null;
  const files = page?.files ?? [];
  const cursor = page?.nextCursor;
  if (formal)
    return (
      <section aria-busy={busy} className={s.formalDocuments}>
        <div className={s.filesTitle} data-crm-glass-ui="">
          <h3>
            Uploaded Files{' '}
            {page && (
              <span className={s.sectionCount}>
                {files.length}
                {cursor ? '+' : ''}
              </span>
            )}
          </h3>
          <GlassButton
            size="sm"
            icon={<RotateCcw aria-hidden="true" />}
            iconPosition="start"
            pull={false}
            disabled={busy}
            onClick={() => void load()}
          >
            Refresh
          </GlassButton>
        </div>
        <p className={s.helperText}>Open files in Dropbox using your office account.</p>
        {error && (
          <p className={s.formError} role="alert">
            {error}
          </p>
        )}
        {busy && (
          <p className={s.helperText} role="status">
            {page ? 'Updating files…' : 'Loading documents…'}
          </p>
        )}
        {!busy && !error && !files.length && !cursor && <p>No files found in this application’s folder.</p>}
        {files.map(
          (file) =>
            'preview' in file && (
              <SupportingDocumentRow
                key={file.id}
                file={{
                  id: file.id,
                  name: file.name,
                  kind: 'document',
                  bytes: file.size,
                  created_at: file.uploadedAt,
                }}
                endpoint={endpoint + '&preview=' + encodeURIComponent(file.preview)}
                onPreview={markPreview}
              />
            ),
        )}
        {cursor && (
          <GlassButton disabled={busy} size="sm" pull={false} onClick={() => void load(cursor)}>
            Load more files
          </GlassButton>
        )}
      </section>
    );
  return (
    <section className={s.detailContent}>
      <div className={s.documentHeading}>
        <h3>Uploaded Files</h3>
        {supported && (
          <button type="button" disabled={busy} onClick={() => void load()}>
            <RotateCcw size={14} />
            Refresh
          </button>
        )}
      </div>
      {!supported ? (
        <p className={s.helperText}>Document lookup is not available for imported orders.</p>
      ) : (
        <>
          <p className={s.helperText}>Open files in Dropbox using your office account.</p>
          {error && (
            <p className={s.formError} role="alert">
              {error}
            </p>
          )}
          {busy && <p role="status">Loading documents…</p>}
          {!busy && !error && !files.length && <p>No files found in this application's folder.</p>}
          {!!files.length && (
            <div className={s.documentTableWrap}>
              <table className={s.documentTable}>
                <thead>
                  <tr>
                    <th scope="col">File Name</th>
                    <th scope="col">Size</th>
                    <th scope="col">Uploaded Time</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map(
                    (file) =>
                      'pathDisplay' in file && (
                        <tr key={file.id}>
                          <td>
                            <a
                              title={file.name}
                              href={dropboxPreviewUrl(file.pathDisplay)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {file.name}
                            </a>
                          </td>
                          <td>{formatFileSize(file.size)}</td>
                          <td>
                            <time dateTime={file.uploadedAt}>
                              {new Date(file.uploadedAt).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </time>
                          </td>
                        </tr>
                      ),
                  )}
                </tbody>
              </table>
            </div>
          )}
          {cursor && (
            <button
              type="button"
              className={s.secondaryButton}
              disabled={busy}
              onClick={() => void load(cursor)}
            >
              Load more files
            </button>
          )}
        </>
      )}
    </section>
  );
}
