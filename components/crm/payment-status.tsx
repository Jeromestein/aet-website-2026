'use client';

import { useEffect, useRef, useState } from 'react';
import { Banknote, CircleCheck, LockKeyhole, Undo2, Wallet } from 'lucide-react';
import { GlassMenuItem } from '@/components/liquid-glass/glass-menu';
import { ZelleReview } from './zelle-review';
import type { ZelleSummary } from '@/lib/customer-status/payment';
import { ConfirmationDialog } from './confirmation-dialog';
import type { LegacyAccess } from '@/lib/crm/application-status';
import { label, type WorkspaceRow } from '@/lib/crm/contracts';
import { dueLabel } from '@/lib/crm/due-amount';
import { formatPaymentTime } from '@/lib/crm/paid-at';
import {
  legacyPaymentActions,
  type PaymentAction,
  type PaymentResult,
  type PaymentEvent,
} from '@/lib/crm/payment-status';
import { StatusComparison, StatusMenu, StatusPill } from './application-status';
import { errorMessage, request, WorkspaceError } from './ui';
import dialog from './application-status.module.css';
import payment from './due-amount.module.css';
import s from './payment-status.module.css';

const endpoint = '/api/staff-workspace/payment-status';
const actions = {
  zelle: { icon: Banknote, title: 'Mark paid via Zelle', method: 'Zelle' },
  paypal: { icon: Wallet, title: 'Mark paid via PayPal', method: 'PayPal' },
  refund: { icon: Undo2, title: 'Mark as refunded' },
};

type Props = {
  legacy?: WorkspaceRow;
  status: string;
  method?: string;
  access: LegacyAccess;
  editing: boolean;
  onSaved: (result: PaymentResult) => void;
};

export function PaymentStatus({ legacy, status, method, access, editing, onSaved }: Props) {
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);
  const [intent, setIntent] = useState<{ row: WorkspaceRow; action: PaymentAction } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  type Transfer = ZelleSummary & { receiptId?: string };
  const id = legacy?.id,
    version = legacy?.updated_at;
  const [transfer, setTransfer] = useState<Transfer | null>(null);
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
  const eligible =
    legacy && access !== 'off' && !editing && !blocked && !failed ? legacyPaymentActions(legacy) : [];
  const checking = access === 'enabled' && checked !== snapshot && eligible.length > 0;
  const options =
    checking || transfer?.state === 'stripe'
      ? []
      : eligible.filter((action) => transfer?.state !== 'reported' || action === 'zelle');
  const refund = intent?.action === 'refund';
  const preview = access !== 'enabled';
  const changed = intent && (legacy !== intent.row || !options.includes(intent.action));
  function close() {
    if (lock.current) return;
    setIntent(null);
    requestAnimationFrame(() => {
      (trigger.current ?? heading.current)?.focus({ preventScroll: true });
    });
  }
  async function save() {
    if (!intent || preview || changed || lock.current) return;
    const { id, kind, status, payment_status, office, updated_at, paid_at, amount } = intent.row;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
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
      });
      onSaved(result);
      setNotice(
        intent.action === 'refund'
          ? 'Refund recorded in CRM.'
          : actions[intent.action].method + ' payment recorded.',
      );
      lock.current = false;
      close();
    } catch (err) {
      setBlocked(err instanceof WorkspaceError && [401, 403, 409].includes(err.status));
      setError(
        err instanceof WorkspaceError && err.code === 'payment_locked'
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
        {legacy && (checking || options.length > 0) ? (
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
            {options.map((action) => {
              const { icon: Icon, title } = actions[action];
              return (
                <GlassMenuItem
                  key={action}
                  destructive={action === 'refund'}
                  onSelect={() => {
                    setNotice('');
                    setError('');
                    setIntent({ action, row: legacy });
                  }}
                >
                  <Icon aria-hidden />
                  {title}
                </GlassMenuItem>
              );
            })}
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
      {failed && <p className={payment.error} role="alert">Payment details unavailable.{' '}
        <button type="button" className={s.retry} onClick={() => {
          setFailed(false);
          setRevision(n => n + 1);
        }}>Try again</button></p>}
      {legacy && transfer && checked===snapshot && !failed && <ZelleReview legacy key={transfer.receiptId??transfer.memo}
        transfer={transfer} office={legacy.office} name={legacy.name} amount={legacy.amount}
        disabled={editing||blocked||busy||preview}
        onConfirmLegacy={options.includes('zelle')?()=>{setNotice('');setError('');setIntent({action:'zelle',row:legacy});}:undefined}
        onReview={async()=>{

          await request(endpoint,{action:'dismiss',id:legacy.id,memo:transfer.memo,receiptId:transfer.receiptId});
          setTransfer(null);
          setRevision(n=>n+1);
          setNotice('Zelle report dismissed. No payment recorded.');
        }}
      />}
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
          title={actions[intent.action].title + '?'}
          identity={<>{intent.row.name} · {intent.row.office || 'Unassigned'}</>}
          confirmLabel={refund ? 'Record refund' : 'Record payment'}
          confirmState={blocked ? 'hidden' : preview || changed ? 'disabled' : 'enabled'}
          destructive={refund}
          error={error || (changed ? 'This application changed. Review the latest payment details.' : '')}
          busy={busy}
          onClose={close}
          onConfirm={save}
        >
          <StatusComparison from={intent.row.payment_status} to={refund ? 'refunded' : 'paid'} />
          <dl className={s.details}>
            {transfer?.memo && intent.action==='zelle' && <div><dt>Zelle memo</dt><dd>{transfer.memo}</dd></div>}
            <div>
              <dt>Due Amount</dt>
              <dd>
                {dueLabel(intent.row.amount, true)}
                {refund && intent.row.amount !== null && ' → N/A'}
              </dd>
            </div>
            <div>
              <dt>Paid At</dt>
              <dd>
                {intent.row.paid_at || refund
                  ? formatPaymentTime(intent.row.paid_at ?? null)
                  : `At confirmation (${Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')})`}
              </dd>
            </div>
          </dl>
          <p className={dialog.note}>
            {refund
              ? 'Only record a completed refund. This clears the amount due and keeps the payment date. No funds will be returned.'
              : 'Only record money already received. This updates the CRM without charging the applicant.'}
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
        {events.map(({ payment_status, amount, method, at }) => (
          <li key={at} data-refund={payment_status === 'refunded'}>
            <strong>
              {payment_status === 'refunded'
                ? 'Refund recorded'
                : method
                  ? 'Paid via ' + actions[method].method
                  : 'Paid'}
            </strong>
            <span>{dueLabel(amount, true)}</span>
            <time dateTime={at}>{formatPaymentTime(at)}</time>
          </li>
        ))}
      </ol>
    </div>
  );
}
