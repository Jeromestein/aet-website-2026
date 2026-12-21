'use client';

import { lazy, Suspense, useRef, useState } from 'react';
import { CalendarClock, CircleCheck, LockKeyhole } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import type { LegacyAccess } from '@/lib/crm/application-status';
import type { WorkspaceRow } from '@/lib/crm/contracts';
import { canEditLegacyPaidAt, type PaidAtResult } from '@/lib/crm/paid-at';
import s from './paid-at.module.css';
import payment from './due-amount.module.css';

const Editor = lazy(() => import('./paid-at-editor'));

export function PaidAt({
  legacy,
  value,
  access,
  editing,
  onEdit,
  onSaved,
}: {
  legacy?: WorkspaceRow;
  value: string | null | undefined;
  access: LegacyAccess;
  editing: boolean;
  onEdit: (editing: boolean) => void;
  onSaved: (result: PaidAtResult) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [notice, setNotice] = useState('');
  const [blocked, setBlocked] = useState(false);
  const editable =
    legacy &&
    value !== undefined &&
    (value === null || Number.isFinite(Date.parse(value))) &&
    access !== 'off' &&
    canEditLegacyPaidAt(legacy) &&
    !blocked;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  function format(instant: string | null) {
    if (!instant) return 'N/A';
    const date = new Date(instant);
    if (!Number.isFinite(date.getTime())) return 'Unavailable';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: date.getSeconds() ? '2-digit' : undefined,
      hourCycle: 'h23',
      timeZone: zone,
      timeZoneName: 'short',
    }).format(date);
  }
  function close() {
    onEdit(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  return (
    <div className={s.section}>
      <div className={s.row}>
        <div>
          <div className={payment.heading}>
            <h3>Paid At</h3>
          </div>
          <div className={s.value}>{value === undefined ? 'Unavailable' : format(value)}</div>
        </div>
        {editable && !editing && (
          <GlassButton
            type="button"
            ref={trigger}
            size="md"
            pull={false}
            icon={<CalendarClock />}
            iconPosition="start"
            className={payment.button}
            onClick={() => {
              setNotice('');
              onEdit(true);
            }}
          >
            {value ? 'Edit date' : 'Set date'}
          </GlassButton>
        )}
        {!editable && (
          <span className={s.lock}>
            <LockKeyhole aria-hidden size={14} />
            {legacy ? 'Read only' : 'Stripe'}
          </span>
        )}
      </div>
      {editing && legacy && value !== undefined && (
        <Suspense
          fallback={
            <p role="status" className={payment.hint}>
              Loading date picker…
            </p>
          }
        >
          <Editor
            row={legacy}
            previous={value}
            zone={zone}
            format={format}
            preview={access === 'preview'}
            onCancel={close}
            onBlocked={() => {
              setBlocked(true);
              close();
            }}
            onSaved={(result) => {
              onSaved(result);
              setNotice(result.paid_at ? 'Payment date saved.' : 'Payment date cleared.');
              close();
            }}
          />
        </Suspense>
      )}
      {blocked && (
        <p role="alert" className={payment.error}>
          Refresh the workspace to see the latest payment details.
        </p>
      )}
      {notice && (
        <p role="status" className={payment.success}>
          <CircleCheck size={16} aria-hidden />
          {notice}
        </p>
      )}
    </div>
  );
}
