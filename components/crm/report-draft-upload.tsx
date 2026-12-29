'use client';

import { useId, useRef, useState } from 'react';
import { FileText, FolderOpen, Upload, X } from 'lucide-react';
import { CompactAction } from '@/components/ui/compact-action';
import { formatFileSize } from '@/lib/dropbox/shared';
import { MAX_FILE_BYTES } from '@/lib/preeval/domain';
import s from './crm.module.css';

const limit = formatFileSize(MAX_FILE_BYTES);

export function ReportDraftUpload({ disabled, onUpload }: {
  disabled: boolean;
  onUpload: (body: FormData) => Promise<boolean>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const description = useId();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  function select(files: FileList | null) {
    if (disabled || !files?.length) return;
    const next = files[0];
    if (files.length !== 1 || next.type !== 'application/pdf' || !next.size || next.size > MAX_FILE_BYTES) {
      setFile(null);
      setError(`Choose one non-empty PDF up to ${limit}.`);
      return;
    }
    setError('');
    setFile(next);
  }

  return (
    <form
      className={s.reportUpload}
      data-crm-glass-ui=""
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        select(event.dataTransfer.files);
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        if (!file || disabled) return;
        const body = new FormData();
        body.set('file', file);
        if (await onUpload(body)) setFile(null);
      }}
    >
      <input
        hidden ref={input} type="file" accept="application/pdf" aria-label="Final report PDF"
        disabled={disabled}
        onChange={(event) => {
          select(event.currentTarget.files);
          event.currentTarget.value = '';
        }}
      />
      {file && (
        <div className={s.reportSelection}>
          <FileText size={19} aria-hidden />
          <div>
            <strong>{file.name}</strong>
            <small>{formatFileSize(file.size)}</small>
          </div>
          <button
            className={s.iconButton} type="button" aria-label="Remove selected PDF" disabled={disabled}
            onClick={() => {
              setFile(null);
              choose.current?.focus();
            }}
          >
            <X size={17} aria-hidden />
          </button>
        </div>
      )}
      <div className={s.reportActions}>
        <CompactAction
          ref={choose} type="button" icon={<FolderOpen />} disabled={disabled}
          aria-describedby={description} onClick={() => input.current?.click()}
        >
          {file ? 'Change PDF' : 'Choose PDF'}
        </CompactAction>
        <span id={description} role="status" className={file ? s.srOnly : undefined}>
          {file ? `Selected ${file.name}, ${formatFileSize(file.size)}` : `Final report · Up to ${limit}`}
        </span>
        {file && (
          <CompactAction type="submit" material="tinted" className={s.uploadDraft} icon={<Upload />} disabled={disabled}>
            Upload report draft
          </CompactAction>
        )}
      </div>
      {error && <p role="alert" className={s.formError}>{error}</p>}
    </form>
  );
}
