'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Banknote, CircleCheck, LockKeyhole, Undo2, Wallet } from 'lucide-react';
import { GlassMenuItem } from '@/components/liquid-glass/glass-menu';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { confirmationGlass } from '@/components/ui/glass-presets';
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
import { StatusMenu, StatusPill } from './application-status';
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
  access: LegacyAccess;
  editing: boolean;
  onSaved: (result: PaymentResult) => void;
};

export function PaymentStatus({ legacy, status, access, editing, onSaved }: Props) {
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);
  const [intent, setIntent] = useState<{ row: WorkspaceRow; action: PaymentAction } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = legacy && access !== 'off' && !editing && !blocked ? legacyPaymentActions(legacy) : [];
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
        {options.length && legacy ? (
          <StatusMenu
            tinted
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
                Stripe
              </>
            )}
            <StatusPill status={status} />
          </div>
        )}
      </div>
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
        <GlassDialog
          alert
          open
          container={container}
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <GlassDialogContent className={dialog.confirm} {...confirmationGlass}>
            <GlassDialogTitle>{actions[intent.action].title}?</GlassDialogTitle>
            <GlassDialogDescription className={dialog.identity}>
              {intent.row.name} · {intent.row.office || 'Unassigned'}
            </GlassDialogDescription>
            <div className={dialog.change}>
              <StatusPill status={intent.row.payment_status} />
              <ArrowRight size={17} aria-label="to" />
              <StatusPill status={refund ? 'refunded' : 'paid'} />
            </div>
            <dl className={s.details}>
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
            {(error || changed) && (
              <p role="alert" className={dialog.error}>
                {error || 'This application changed. Review the latest payment details.'}
              </p>
            )}
            <GlassDialogFooter>
              <GlassDialogClose disabled={busy} className={dialog.back}>
                {blocked || preview || changed ? 'Close' : 'Back'}
              </GlassDialogClose>
              {!blocked && (
                <button
                  type="button"
                  className={dialog.save}
                  data-cancel={refund}
                  disabled={busy || preview || !!changed}
                  onClick={save}
                >
                  {busy ? 'Saving…' : refund ? 'Record refund' : 'Record payment'}
                </button>
              )}
            </GlassDialogFooter>
          </GlassDialogContent>
        </GlassDialog>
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
