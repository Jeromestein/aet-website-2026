'use client';

import { useEffect, useRef, useState } from 'react';
import { Eraser, Globe2 } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassDateReel } from '@/components/liquid-glass/glass-date-reel';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { confirmationGlass } from '@/components/ui/glass-presets';
import type { WorkspaceRow } from '@/lib/crm/contracts';
import { label } from '@/lib/crm/contracts';
import type { PaidAtResult } from '@/lib/crm/paid-at';
import { localMinute, paymentInstants } from '@/lib/crm/paid-at-time';
import { errorMessage, request, WorkspaceError } from './ui';
import dialog from './application-status.module.css';
import payment from './due-amount.module.css';
import s from './paid-at.module.css';

export default function PaidAtEditor({
  row,
  previous,
  zone,
  format,
  preview,
  onCancel,
  onBlocked,
  onSaved,
}: {
  row: WorkspaceRow;
  previous: string | null;
  zone: string;
  format: (instant: string | null) => string;
  preview: boolean;
  onCancel: () => void;
  onBlocked: () => void;
  onSaved: (result: PaidAtResult) => void;
}) {
  const [original] = useState(row);
  const [initial] = useState(() => localMinute(previous ?? new Date().toISOString(), zone));
  const [intent, setIntent] = useState<{ next: string | null; trigger: HTMLElement } | null>(null);
  const [fold, setFold] = useState<ReturnType<typeof paymentInstants>>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const lock = useRef(false);
  const read = useRef<() => string | null>(null);
  const picker = useRef<HTMLDivElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const stale =
    !busy &&
    (row.updated_at !== original.updated_at ||
      previous !== original.paid_at ||
      row.status !== original.status ||
      row.payment_status !== original.payment_status ||
      row.office !== original.office);
  const disabled = stale || blocked;

  useEffect(() => {
    picker.current?.querySelector<HTMLElement>('[role="spinbutton"]')?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!intent) picker.current?.scrollIntoView({ block: 'nearest' });
  }, [fold.length, error, intent]);

  function review(next: string | null, trigger: HTMLElement) {
    if (disabled || lock.current) return;
    if (previous && next && Math.floor(Date.parse(previous) / 60000) === Date.parse(next) / 60000) {
      setError('Choose a different date or time.');
      return;
    }
    setError('');
    setFold([]);
    setIntent({ next, trigger });
  }
  function choose(trigger: HTMLElement) {
    const selection = read.current?.();
    if (!selection) return setError('Choose a valid date and time.');
    const choices = paymentInstants(selection, zone);
    if (!choices.length)
      return setError('This local time does not exist because the clocks move forward. Choose another time.');
    if (choices.length > 1) {
      setError('');
      setFold(choices);
      return;
    }
    review(choices[0].instant, trigger);
  }
  function back() {
    if (lock.current) return;
    if (disabled) return onBlocked();
    const trigger = intent?.trigger;
    setIntent(null);
    setError('');
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  }
  async function save() {
    if (!intent || disabled || preview || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const { id, kind, office, status, payment_status, updated_at } = original;
      const result = await request<PaidAtResult>('/api/staff-workspace/paid-at', {
        source: 'legacy',
        id,
        kind,
        office,
        status,
        payment_status,
        updated_at,
        previous,
        ...(intent.next ? { action: 'set', paid_at: intent.next } : { action: 'clear' }),
      });
      onSaved(result);
    } catch (err) {
      setBlocked(err instanceof WorkspaceError && [401, 403, 409].includes(err.status));
      setError(
        err instanceof WorkspaceError && err.message === 'paid_at_locked'
          ? 'This payment no longer allows date changes. Refresh the workspace.'
          : errorMessage(err),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const warning = stale ? 'This record changed. Refresh the workspace before editing.' : error;
  return (
    <div
      className={s.editor}
      ref={picker}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !intent) {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <div className={s.panel}>
        <div className={s.zone}>
          <Globe2 size={15} aria-hidden />
          Local time · {zone.split('/').at(-1)?.replaceAll('_', ' ')} · 24h
        </div>
        <div className={s.viewport}>
          <GlassDateReel
            mode="datetime"
            aria-label="Payment date and time"
            locale="en-US"
            hourCycle={24}
            readSelection={read}
            defaultValue={initial}
            intro={false}
            className={s.reel}
            onValueChange={() => {
              if (!intent) {
                setError('');
                setFold([]);
              }
            }}
          />
        </div>
      </div>
      {fold.length > 0 && (
        <div className={s.fold} aria-live="polite">
          <p>This time occurs twice. Choose the UTC offset.</p>
          {fold.map((choice) => (
            <button key={choice.instant} type="button" onClick={() => review(choice.instant, saveButton.current!)}>
              UTC{choice.offset}
            </button>
          ))}
        </div>
      )}
      <p className={payment.hint}>
        {preview
          ? 'Preview only. Changes cannot be saved here.'
          : 'Payment status will remain ' + label(original.payment_status) + '.'}
      </p>
      {!intent && warning && (
        <p role="alert" className={payment.error}>
          {warning}
        </p>
      )}
      <div className={payment.actions + ' ' + s.actions}>
        {previous && (
          <button
            type="button"
            className={payment.clear}
            disabled={disabled || busy}
            onClick={(e) => review(null, e.currentTarget)}
          >
            <Eraser size={16} aria-hidden />
            Clear
          </button>
        )}
        <GlassButton type="button" className={payment.button} pull={false} onClick={onCancel}>
          Cancel
        </GlassButton>
        <GlassButton
          type="button"
          ref={saveButton}
          className={payment.primary}
          material="tinted"
          pull={false}
          disabled={disabled || busy}
          onClick={(e) => choose(e.currentTarget)}
        >
          Save
        </GlassButton>
      </div>
      {intent && (
        <GlassDialog
          alert
          open
          container={intent.trigger.closest('dialog')}
          onOpenChange={(open) => {
            if (!open) back();
          }}
        >
          <GlassDialogContent className={dialog.confirm} {...confirmationGlass}>
            <GlassDialogTitle>{intent.next ? 'Confirm payment date' : 'Clear payment date?'}</GlassDialogTitle>
            <GlassDialogDescription className={dialog.identity}>{row.name}</GlassDialogDescription>
            <div className={s.comparison}>
              <div>
                <span>From</span>
                {format(original.paid_at ?? null)}
              </div>
              <div>
                <span>To</span>
                <strong>{format(intent.next)}</strong>
              </div>
            </div>
            <p className={dialog.note}>
              {preview
                ? 'Preview only. Saving is disabled for live records here.'
                : 'Payment status will remain ' + label(original.payment_status) + '. No email will be sent.'}
            </p>
            {warning && (
              <p role="alert" className={dialog.error}>
                {warning}
              </p>
            )}
            <GlassDialogFooter>
              <GlassDialogClose disabled={busy} className={dialog.back}>
                {disabled || preview ? 'Close' : 'Back'}
              </GlassDialogClose>
              {!disabled && (
                <button
                  type="button"
                  className={dialog.save}
                  data-cancel={!intent.next}
                  disabled={busy || preview}
                  onClick={save}
                >
                  {busy ? 'Saving…' : intent.next ? 'Save date' : 'Clear date'}
                </button>
              )}
            </GlassDialogFooter>
          </GlassDialogContent>
        </GlassDialog>
      )}
    </div>
  );
}
