'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2 } from 'lucide-react';
import s from './crm.module.css';

export function CopyApplicationId({ id, statusHref }: { id: string; statusHref?: string }) {
  const [feedback, setFeedback] = useState<'idle' | 'copied' | 'linked' | 'failed'>('idle');
  useEffect(() => { setFeedback('idle'); }, [id]);
  useEffect(() => {
    if (feedback !== 'copied' && feedback !== 'linked') return;
    const timer = setTimeout(() => setFeedback('idle'), 2000);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copy(link?: string) {
    try {
      await navigator.clipboard.writeText(link ? new URL(link, location.origin).href : id);
      setFeedback(link ? 'linked' : 'copied');
    } catch {
      setFeedback('failed');
    }
  }

  return <div className={s.caseId} data-copy-link={statusHref ? true : undefined}>
    <span>{id}</span>
    <button type="button" onClick={() => copy()} aria-label="Copy application ID" title="Copy application ID">
      {feedback === 'copied' ? <Check size={15} /> : <Copy size={15} />}
    </button>
    {statusHref && <button type="button" onClick={() => copy(statusHref)} aria-label="Copy Status link" title="Copy Status link">
      {feedback === 'linked' ? <Check size={15} /> : <Link2 size={16} />}
    </button>}
    <span className={s.srOnly} role="status">
      {feedback === 'copied' && 'Application ID copied.'}
      {feedback === 'linked' && 'Status link copied.'}
    </span>
    {feedback === 'failed' && <small role="alert">Copy unavailable. Select the ID or copy the link manually.</small>}
  </div>;
}
