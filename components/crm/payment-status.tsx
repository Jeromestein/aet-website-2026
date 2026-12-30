'use client';

import { useEffect, useRef, useState } from 'react';
import { Banknote, CircleCheck, LockKeyhole, Undo2 } from 'lucide-react';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import type { ApplicationRecord } from '@/lib/evaluation-application/workflow';
import { GlassMenuItem } from '@/components/liquid-glass/glass-menu';
import { ZelleReview } from './zelle-review';
import type { ZelleSummary } from '@/lib/customer-status/payment';
import { ConfirmationDialog } from './confirmation-dialog';
import type { LegacyAccess } from '@/lib/crm/application-status';
import { evalueeName, label, type WorkspaceRow } from '@/lib/crm/contracts';
import { dueLabel } from '@/lib/crm/due-amount';
import { formatPaymentTime } from '@/lib/crm/paid-at';
import { legacyPaymentActions, type PaymentResult, type PaymentEvent } from '@/lib/crm/payment-status';
import { StatusComparison, StatusMenu, StatusPill } from './application-status';
import { errorMessage, request, WorkspaceError } from './ui';
import dialog from './application-status.module.css';
import payment from './due-amount.module.css';
import s from './payment-status.module.css';

const endpoint = '/api/staff-workspace/payment-status';
type Action = 'manual' | 'zelle' | 'refund';
type Transfer = ZelleSummary & { receiptId?: string };
type Props = {
  legacy?: WorkspaceRow;
  current?: ApplicationRecord;
  onTransferSaved?: () => Promise<void> | void;
  status: string;
  method?: string;
  access: LegacyAccess;
  editing: boolean;
  onSaved: (result: PaymentResult) => void;
};

export function PaymentStatus({
  legacy,
  current,
  onTransferSaved,
  status,
  method,
  access,
  editing,
  onSaved,
}: Props) {
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);
  const [intent, setIntent] = useState<{ row: WorkspaceRow | ApplicationRecord; action: Action } | null>(
    null,
  );
  const [notes, setNotes] = useState('');
  const [paymentId, setPaymentId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = legacy?.id,
    version = legacy?.updated_at;
  const [legacyTransfer, setTransfer] = useState<Transfer | null>(null);
  const [checked, setChecked] = useState<string>();
  const snapshot = id + ':' + version + ':' + status;
  const [revision, setRevision] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!id || access !== 'enabled') return;
    const controller = new AbortController();
    request<{ zelle: Transfer | null }>(
      endpoint + '?id=' + encodeURIComponent(id) + '&zelle=1',
      undefined,
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setTransfer(result.zelle);
          setFailed(false);
          setChecked(snapshot);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [access, id, snapshot, revision]);
  const transfer: Transfer | undefined = legacy ? (legacyTransfer ?? undefined) : current?.zelle;
  const reported = transfer?.state === 'reported';
  const eligible =
    legacy && access !== 'off' && !editing && !blocked && !failed ? legacyPaymentActions(legacy) : [];
  const checking = access === 'enabled' && checked !== snapshot && eligible.length > 0;
  const currentReady =
    current &&
    onTransferSaved &&
    !editing &&
    !blocked &&
    (current.canRecordPayment ||
      (reported && current.total && !['completed', 'cancelled'].includes(current.status)));
  let action: Action | undefined;
  if (!checking && transfer?.state !== 'stripe') {
    if (eligible.includes('refund')) action = 'refund';
    else if (eligible.includes('manual') || currentReady) action = reported ? 'zelle' : 'manual';
  }
  const row = legacy ?? current;
  const name = legacy?.name ?? (current && evalueeName(current.data.evaluee));
  const office = legacy ? legacy.office : current?.data.client.office;
  const amount = legacy ? legacy.amount : (current?.total ?? null);
  const refund = intent?.action === 'refund';
  const preview = !!legacy && access !== 'enabled';
  const changed = intent && (row !== intent.row || action !== intent.action);
  const invalid = !refund && !notes.trim();
  const title = action === 'refund' ? 'Mark as refunded' : 'Mark as paid';
  async function reviewCurrent(decision: 'confirm' | 'dismiss') {
    if (!current || !onTransferSaved) throw new Error('access_denied');
    const zelle = transfer?.state === 'reported';
    if (decision === 'dismiss' && !zelle) throw new Error('stale_version');
    const details = { version: current.version, expectedAmount: amount, expectedOffice: office };
    await request(
      '/api/evaluation/applications/' + current.id + '/admin/' + (zelle ? 'zelle' : 'manual-payment'),
      {
        ...details,
        ...(zelle && { action: decision, memo: transfer.memo }),
        ...(decision === 'confirm' && { receipt: { notes, paymentId } }),
      },
    );
    try {
      await onTransferSaved();
    } catch {
      setBlocked(true);
      setError('Payment review saved. Refresh the application for the latest details.');
    }
  }
  function close() {
    if (lock.current) return;
    setIntent(null);
    requestAnimationFrame(() => {
      (trigger.current ?? heading.current)?.focus({ preventScroll: true });
    });
  }
  async function save() {
    if (!intent || preview || changed || invalid || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (legacy) {
        const { id, kind, status, payment_status, office, updated_at, paid_at, amount } = legacy;
        const result = await request<PaymentResult>(endpoint, {
          source: 'legacy',
          id,
          kind,
          status,
          payment_status,
          office,
          updated_at,
          paid_at,
          amount,
          action: intent.action,
          ...(!refund && { receipt: { notes, paymentId } }),
        });
        onSaved(result);
      } else {
        await reviewCurrent('confirm');
      }
      setNotice(refund ? 'Refund recorded in CRM.' : 'Payment recorded.');
      lock.current = false;
      close();
    } catch (err) {
      setBlocked(err instanceof WorkspaceError && [401, 403, 409].includes(err.status));
      setError(
        err instanceof WorkspaceError && ['payment_locked', 'payment_changed'].includes(err.code)
          ? 'Payment status changed. Refresh the application.'
          : errorMessage(err),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className={s.section}>
      <div
        className={payment.row}
        ref={(node) => {
          if (node) setContainer(node.closest('dialog'));
        }}
      >
        <h3 ref={heading} tabIndex={-1}>
          Payment Status
        </h3>
        {checking || action ? (
          <StatusMenu
            tinted
            checking={checking}
            key={status}
            trigger={trigger}
            container={container}
            name={'Change payment status, ' + label(status)}
            title="Payment Options"
            status={status}
          >
            {row && action && (
              <GlassMenuItem
                destructive={action === 'refund'}
                onSelect={() => {
                  setNotice('');
                  setError('');
                  setNotes(reported ? 'Zelle' : '');
                  setPaymentId('');
                  setIntent({ action, row });
                }}
              >
                {action === 'refund' ? <Undo2 aria-hidden /> : <Banknote aria-hidden />}
                {title}
              </GlassMenuItem>
            )}
          </StatusMenu>
        ) : (
          <div className={s.locked}>
            {!legacy && (
              <>
                <LockKeyhole size={14} aria-hidden />
                {method}
              </>
            )}
            <StatusPill status={status} />
          </div>
        )}
      </div>
      {failed && (
        <p className={payment.error} role="alert">
          Payment details unavailable.{' '}
          <button
            type="button"
            className={s.retry}
            onClick={() => {
              setFailed(false);
              setRevision((n) => n + 1);
            }}
          >
            Try again
          </button>
        </p>
      )}
      {transfer && transfer.state !== 'ready' && (!legacy || checked === snapshot) && !failed && (
        <ZelleReview
          key={transfer.receiptId ?? transfer.memo}
          transfer={transfer}
          office={office ?? null}
          name={name ?? ''}
          amount={amount}
          test={current?.informationEmail === 'test'}
          legacy={!!legacy}
          disabled={editing || blocked || busy || preview || (!!current && !currentReady)}
          onReview={async () => {
            if (!legacy) return reviewCurrent('dismiss');
            await request(endpoint, {
              action: 'dismiss',
              id: legacy.id,
              memo: transfer.memo,
              receiptId: transfer.receiptId,
            });
            setTransfer(null);
            setChecked(undefined);
            setRevision((n) => n + 1);
            setNotice('Zelle report dismissed. No payment recorded.');
          }}
        />
      )}
      {notice && (
        <p className={payment.success} role="status">
          <CircleCheck size={16} aria-hidden />
          {notice}
        </p>
      )}
      {!intent && blocked && (
        <p role="alert" className={payment.error}>
          {error}
        </p>
      )}
      {intent && (
        <ConfirmationDialog
          container={container}
          title={refund ? 'Mark as refunded?' : 'Mark as paid?'}
          identity={
            <>
              {name} · {office || 'Unassigned'}
            </>
          }
          confirmLabel={refund ? 'Record refund' : 'Mark as paid'}
          confirmState={blocked ? 'hidden' : preview || changed || invalid ? 'disabled' : 'enabled'}
          destructive={refund}
          error={error || (changed ? 'This application changed. Review the latest payment details.' : '')}
          busy={busy}
          onClose={close}
          onConfirm={save}
        >
          <StatusComparison from={intent.row.payment_status} to={refund ? 'refunded' : 'paid'} />
          <dl className={s.details}>
            {transfer?.memo && (intent.action === 'zelle' || (!refund && /zelle/i.test(notes))) && (
              <div>
                <dt>Zelle memo</dt>
                <dd>{transfer.memo}</dd>
              </div>
            )}
            <div>
              <dt>Due Amount</dt>
              <dd>
                {dueLabel(amount, !!legacy)}
                {refund && amount !== null && ' → N/A'}
              </dd>
            </div>
            <div>
              <dt>Paid At</dt>
              <dd>
                {legacy?.paid_at || refund
                  ? formatPaymentTime(legacy?.paid_at ?? null)
                  : `At confirmation (${Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')})`}
              </dd>
            </div>
          </dl>
          {!refund && (
            <div className={s.fields} data-crm-glass-ui="">
              <label>
                Notification notes
                <GlassInput
                  size="lg"
                  className={s.field}
                  value={notes}
                  onValueChange={setNotes}
                  placeholder="e.g. Stripe, Zelle or PayPal"
                  required
                  maxLength={300}
                  autoComplete="off"
                  clearable={false}
                  disabled={busy || !!changed}
                />
              </label>
              <label>
                Payment ID
                <GlassInput
                  size="lg"
                  className={s.field}
                  value={paymentId}
                  onValueChange={setPaymentId}
                  placeholder="Transaction ID, if available"
                  maxLength={128}
                  autoComplete="off"
                  clearable={false}
                  disabled={busy || !!changed}
                />
              </label>
            </div>
          )}
          <p className={dialog.note}>
            {refund ? (
              'Only record a completed refund. This clears the amount due and keeps the payment date. No funds will be returned.'
            ) : (
              <>
                Confirm receipt of funds. Notes and ID are staff-only.
                {current && ' A receipt will be queued.'}
              </>
            )}
          </p>
          {preview && <p className={dialog.note}>Preview only. Saving is disabled for live records here.</p>}
        </ConfirmationDialog>
      )}
    </div>
  );
}

export function PaymentHistory({ id }: { id: string }) {
  const [events, setEvents] = useState<PaymentEvent[]>([]);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request<PaymentEvent[]>(endpoint + '?id=' + encodeURIComponent(id), undefined, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setEvents(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [id, revision]);
  if (failed)
    return (
      <p className={payment.error} role="alert">
        Payment history unavailable.{' '}
        <button
          type="button"
          className={s.retry}
          onClick={() => {
            setFailed(false);
            setRevision((n) => n + 1);
          }}
        >
          Try again
        </button>
      </p>
    );
  if (!events.length) return null;
  return (
    <div className={s.history}>
      <div className={payment.heading}>
        <h3>Manual payment history</h3>
      </div>
      <ol>
        {events.map(({ payment_status, amount, method, receipt, at }) => (
          <li key={at} data-refund={payment_status === 'refunded'}>
            <strong>
              {payment_status === 'refunded'
                ? 'Refund recorded'
                : method && method !== 'manual'
                  ? 'Paid via ' + (method === 'zelle' ? 'Zelle' : 'PayPal')
                  : 'Paid'}
            </strong>
            <span>{dueLabel(amount, true)}</span>
            {receipt && (
              <small>
                {receipt.notes}
                {receipt.paymentId && ' · ID ' + receipt.paymentId}
              </small>
            )}
            <time dateTime={at}>{formatPaymentTime(at)}</time>
          </li>
        ))}
      </ol>
    </div>
  );
}
