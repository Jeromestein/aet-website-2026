'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, CircleCheck, Copy } from 'lucide-react';
import s from './status.module.css';

export function UploadReceipt({id}: {id: string}) {
  const t = useTranslations('documents');
  const lookup = useTranslations('applicationLookup');
  const [feedback, setFeedback] = useState<'copied' | 'copyFailed'>();
  async function copyId() {
    try {
      await navigator.clipboard.writeText(id);
      setFeedback('copied');
    } catch {
      setFeedback('copyFailed');
    }
  }
  return <div className={s.uploadReceipt}>
    <strong><CircleCheck size={18} aria-hidden="true"/>{t('applicationSaved')}</strong>
    <span>{lookup('id')}</span>
    <div>
      <span className={s.receiptId}>{id}</span>
      <button type="button" onClick={copyId} aria-label={t('copyId')} title={t('copyId')}>
        {feedback === 'copied' ? <Check size={17}/> : <Copy size={17}/>}
      </button>
    </div>
    <span role="status">{feedback && t(feedback)}</span>
  </div>;
}

export function UploadLater() {
  const t = useTranslations('documents');
  return <div className={s.uploadLater}>
    <a href="#status-summary-heading">{t('uploadLater')}</a>
    <p>{t('resumeUpload')}</p>
  </div>;
}
