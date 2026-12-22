'use client';

import { useRef, useState } from 'react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import type { ZelleSummary } from '@/lib/customer-status/payment';
import { dueLabel } from '@/lib/crm/due-amount';
import { ConfirmationDialog } from './confirmation-dialog';
import { errorMessage, WorkspaceError } from './ui';
import dialog from './application-status.module.css';
import s from './due-amount.module.css';

type Decision = 'confirm' | 'dismiss';
type Props = {
  transfer: ZelleSummary;
  office: string | null;
  amount: number | null;
  name: string;
  disabled: boolean;
  onReview: (decision: Decision) => Promise<void>;
  legacy?: boolean;
  onConfirmLegacy?: () => void;
  test?: boolean;
  preEvaluation?: boolean;
};

export function ZelleReview({
  transfer,
  office,
  amount,
  name,
  disabled,
  onReview,
  legacy,
  test,
  preEvaluation,
  onConfirmLegacy,
}: Props) {
  const [intent, setIntent] = useState<{ decision: Decision; trigger: HTMLElement } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  if (transfer.state === 'stripe')
    return <p className={s.hint}>Stripe manages this payment. Manual confirmation is locked.</p>;
  const reported = transfer.state === 'reported';
  const dismiss = intent?.decision === 'dismiss';
  function close() {
    if (lock.current) return;
    setIntent(null);
    setError('');
    intent?.trigger.focus({ preventScroll: true });
  }
  async function review() {
    if (!intent || lock.current || disabled) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await onReview(intent.decision);
      setIntent(null);
    } catch (err) {
      setError(
        err instanceof WorkspaceError && err.status === 409
          ? 'Payment details changed. Refresh the application before continuing.'
          : errorMessage(err),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className={s.transfer} data-reported={reported}>
      <strong>
        {reported
          ? 'Zelle transfer reported'
          : transfer.state === 'paid'
            ? 'Zelle payment received'
            : 'Zelle'}
      </strong>
      <p>
        Payment memo · <strong>{transfer.memo}</strong>
      </p>
      {test && <p>Test only. No money will be transferred.</p>}
      {transfer.state !== 'paid' && (
        <>
          {reported && (
            <p>Verify the deposit in the {office} account before marking this application paid.</p>
          )}
          <div className={s.actions}>
            {(!legacy || (reported && onConfirmLegacy)) && (
              <GlassButton
                className={s.primary}
                material="tinted"
                pull={false}
                disabled={disabled}
                onClick={(e) =>
                  legacy ? onConfirmLegacy?.() : setIntent({ decision: 'confirm', trigger: e.currentTarget })
                }
              >
                Mark paid via Zelle
              </GlassButton>
            )}
            {reported && (
              <GlassButton
                className={s.button}
                pull={false}
                disabled={disabled}
                onClick={(e) => setIntent({ decision: 'dismiss', trigger: e.currentTarget })}
              >
                Dismiss report
              </GlassButton>
            )}
          </div>
        </>
      )}
      {intent && (
        <ConfirmationDialog
          container={intent.trigger.closest('dialog')}
          title={dismiss ? 'Dismiss this Zelle report?' : 'Mark paid via Zelle?'}
          identity={name + ' · ' + office}
          confirmLabel={dismiss ? 'Dismiss report' : 'Record payment'}
          confirmState={disabled ? 'disabled' : 'enabled'}
          destructive={dismiss}
          error={error}
          busy={busy}
          onClose={close}
          onConfirm={review}
        >
          <p>
            <strong>
              {dueLabel(amount, !!legacy)} · {transfer.memo}
            </strong>
          </p>
          <p className={dialog.note}>
            {dismiss
              ? 'Only dismiss an incorrect report. This allows another payment if the application is still eligible. No funds will be returned.'
              : preEvaluation
                ? 'Confirm the deposit amount and memo in the office bank account. This records payment and releases the pre-evaluation result once the assessment is ready.'
                : 'Confirm that the bank received this exact amount for this application. This records the payment and queues a receipt. It does not charge the applicant.'}
          </p>
        </ConfirmationDialog>
      )}
    </div>
  );
}
