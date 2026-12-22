'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { UploadedFileRow, UploadedFilesPanel } from '@/components/documents/upload-panel';
import styles from '@/components/documents/documents.module.css';
import type { Locale } from '@/i18n/routing';
import type { StatusFile } from '@/lib/customer-status/model';
import { copy } from '@/lib/preeval/copy';

const fileMessage = {
  en: 'Some older files may be unavailable here. Contact AET with your application ID if you need a copy.',
  zh: '部分历史文件可能无法在此查看。如需副本，请提供申请编号并联系 AET。',
  es: 'Es posible que algunos archivos antiguos no estén disponibles aquí. Para pedir una copia, contacte a AET con su número de solicitud.',
};
type Page = { files: StatusFile[]; nextCursor: string | null; idOnly: boolean };

export function LegacyFiles({
  locale,
  applicationId,
  token,
}: {
  locale: Locale;
  applicationId: string;
  token?: string | null;
}) {
  const t = useTranslations('documents');
  const [page, setPage] = useState<Page>();
  const [request, setRequest] = useState<{ cursor?: string | null }>({});
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setBusy(true);
    setFailed(false);
    fetch('/api/customer-status/legacy-files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ applicationId, token, cursor: request.cursor }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data: Page = await response.json();
        if (controller.signal.aborted) return;
        setPage((prev) => (request.cursor && prev ? { ...data, files: [...prev.files, ...data.files] } : data));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [token, applicationId, request]);

  async function download(file: StatusFile) {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch('/api/customer-status/legacy-files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, token, fileId: file.id }),
      });
      if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!token) return <p>{fileMessage[locale]}</p>;
  return (
    <UploadedFilesPanel onRefresh={() => setRequest({})} disabled={busy}>
      {busy && <p role="status">{copy(locale).loading}</p>}
      {(failed || page?.idOnly) && <p role="status">{fileMessage[locale]}</p>}
      {page && page.files.length > 0 && (
        <ul className={styles.files}>
          {page.files.map((file) => (
            <UploadedFileRow
              key={file.id}
              size={file.size}
              uploadedAt={file.uploadedAt}
              name={
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void download(file)}
                  aria-label={copy(locale).download + ' ' + file.name}
                >
                  {file.name}
                </button>
              }
            />
          ))}
        </ul>
      )}
      {page?.nextCursor && (
        <button type="button" disabled={busy} onClick={() => setRequest({ cursor: page.nextCursor })}>
          {t('more')}
        </button>
      )}
      {!busy && !failed && page && !page.files.length && !page.nextCursor && !page.idOnly && <p>{t('empty')}</p>}
    </UploadedFilesPanel>
  );
}
