'use client';

import { createContext, useContext, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CircleCheck, Eraser, LockKeyhole, Mail, MailMinus, Pencil } from 'lucide-react';
import { evalueeName, type CaseReference, type WorkspaceRow } from '@/lib/crm/contracts';
import {
  canEditLegacyAmount,
  dueLabel,
  parseAmount,
  type AmountResult,
} from '@/lib/crm/due-amount';
import type { StatusAccess } from '@/lib/crm/application-status';
import { settlementTime, type PaidAtResult } from '@/lib/crm/paid-at';
import { ZelleReview } from './zelle-review';
import { PaymentHistory, PaymentStatus } from './payment-status';
import type { PaymentResult } from '@/lib/crm/payment-status';
import { PaidAt } from './paid-at';
import type { ApplicationRecord } from '@/lib/evaluation-application/workflow';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { ConfirmationDialog } from './confirmation-dialog';
import { errorMessage, request, WorkspaceError } from './ui';
import dialog from './application-status.module.css';
import s from './due-amount.module.css';

export const PaymentContext = createContext<{
  access?: StatusAccess;
  patch: (target: CaseReference, result: AmountResult | PaidAtResult | PaymentResult) => void;
} | null>(null);

type Props = { legacy: WorkspaceRow } | { record: ApplicationRecord; reload: () => Promise<ApplicationRecord>; onTransferSaved: () => Promise<void> | void };
type Intent = { next: number | null; trigger: HTMLElement };
const messages = {
  skipped: 'Amount saved. No email was sent.',
  sent: 'Amount saved. Fee update sent.',
  queued: 'Amount saved. Fee update queued for delivery.',
  failed: 'Amount saved. Email delivery could not be confirmed. Check delivery before contacting the applicant.',
};

export function FormalPaymentSummary(props: Props) {
  const context = useContext(PaymentContext);
  const legacy = 'legacy' in props ? props.legacy : undefined;
  const current = 'record' in props ? props.record : undefined;
  const record = legacy ?? current!;
  const method = current?.zelle && ['paid','reported'].includes(current.zelle.state) ? 'Zelle'
    : current?.payment_status==='unpaid' ? 'Read only' : 'Stripe';
  const amount = legacy ? legacy.amount : current!.total;
  const name = legacy ? legacy.name : evalueeName(current!.data.evaluee);
  const access = context?.access?.legacyAmount ?? 'off';
  const readOnly = !!legacy && access === 'preview';
  const editable = legacy
    ? access !== 'off' && canEditLegacyAmount(legacy)
    : current!.canEditAmount && current!.payment_status === 'unpaid';
  const version = legacy ? legacy.updated_at : current!.version;
  const [editVersion, setEditVersion] = useState<typeof version | null>(null);
  const editing = editVersion !== null;
  const [editingTime, setEditingTime] = useState(false);
  const [draft, setDraft] = useState('');
  const [reason, setReason] = useState('');
  const [intent, setIntent] = useState<Intent | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const field = useId();
  const parsed = parseAmount(draft, legacy ? 0 : 50);
  const valid = parsed !== null && parsed !== amount && (!!legacy || reason.trim().length >= 3);
  const changed = editing && !busy && (editVersion !== version || !editable);
  const willEmail = intent ? (intent.next ?? 0) > 0 : (parsed ?? 0) > 0;
  const display = (value: number | null) => dueLabel(value, !!legacy);

  function edit() {
    setDraft(amount === null ? '' : (amount / 100).toFixed(2));
    setReason('');
    setNotice('');
    setError('');
    setEditVersion(version);
  }
  function back() {
    if (lock.current) return;
    const trigger = intent?.trigger;
    setIntent(null);
    setError('');
    if (blocked || changed) setEditVersion(null);
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  }
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || busy || blocked || changed) return;
    const trigger = (event.nativeEvent as SubmitEvent).submitter ?? event.currentTarget;
    setIntent({ next: parsed, trigger });
  }
  async function save() {
    if (!intent || lock.current || readOnly || !editable || blocked || changed) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      let result: AmountResult;
      if ('legacy' in props) {
        const { id, kind, status, payment_status, office, updated_at } = props.legacy;
        result = await request<AmountResult>('/api/staff-workspace/due-amount', {
          source: 'legacy',
          id,
          kind,
          status,
          payment_status,
          office,
          updated_at,
          previous: amount,
          ...(intent.next === null ? { action: 'clear' } : { action: 'set', amount: intent.next }),
        });
        context?.patch(props.legacy, result);
      } else {
        if (intent.next === null) return;
        await request('/api/evaluation/applications/' + record.id + '/staff', {
          action: 'adjust_amount',
          version: props.record.version,
          total: intent.next,
          explanation: reason.trim(),
        });
        result = { amount: intent.next, updated_at: record.updated_at, notice: 'queued' };
        try {
          const refreshed = await props.reload();
          result.updated_at = refreshed.updated_at;
          result.amount = refreshed.total;
        } catch {
          setBlocked(true);
          setError('Amount saved. Refresh the application to see its latest details.');
        }
        context?.patch({ id: record.id, kind: 'formal' }, result);
      }
      setNotice(messages[result.notice]);
      setEditVersion(null);
      setIntent(null);
      requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));
    } catch (err) {
      setBlocked(err instanceof WorkspaceError && [401, 403, 409].includes(err.status));
      setError(errorMessage(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className={s.summary} data-crm-glass-ui="">
      <PaymentStatus
        legacy={legacy}
        method={method}
        status={record.payment_status}
        access={context?.access?.legacyPayment ?? 'off'}
        editing={editing || editingTime}
        onSaved={result => {
          setNotice('');
          if (legacy) context?.patch(legacy, result);
        }}
      />
      {'record' in props && props.record.zelle && <ZelleReview
        key={props.record.id+':'+props.record.version}
        transfer={props.record.zelle} test={props.record.informationEmail==='test'}
        office={props.record.data.client.office} name={name} amount={amount}
        disabled={editing||busy||blocked||!amount||['completed','cancelled'].includes(props.record.status)}
        onReview={async action=>{
          await request('/api/evaluation/applications/'+props.record.id+'/admin/zelle',{
            action,version:props.record.version,expectedAmount:amount,expectedOffice:props.record.data.client.office,
            memo:props.record.zelle?.memo,
          });
          try {await props.onTransferSaved();}
          catch {setBlocked(true);setError('Payment review saved. Refresh the application for the latest details.');}
        }}
      />}
      <div className={s.row}>
        <div>
          <h3>Due Amount</h3>
          {amount === null ? (
            <div className={s.value}>{display(amount)}</div>
          ) : (
            <strong className={s.amount}>{display(amount)}</strong>
          )}
        </div>
        {editable && !editing && !editingTime && !blocked && (
          <GlassButton
            ref={editButton}
            size="md"
            pull={false}
            className={s.button}
            icon={<Pencil />}
            iconPosition="start"
            onClick={edit}
          >
            Edit amount
          </GlassButton>
        )}
      </div>
      {(!editable || blocked) && (
        <p className={s.hint}>
          <LockKeyhole size={15} aria-hidden />
          {record.payment_status === 'paid'
            ? 'Amount locked after payment.'
            : record.payment_status === 'refunded'
              ? 'Amount locked after refund.'
            : legacy && legacy.status !== 'submitted'
              ? 'Only submitted applications can be edited.'
              : 'This amount is read-only.'}
        </p>
      )}
      {changed && !intent && (
        <p role="alert" className={s.error}>
          This application changed. Cancel and review the latest amount.
        </p>
      )}
      {editing && (
        <form onSubmit={review} className={s.form}>
          <label htmlFor={field}>New amount due</label>
          <GlassInput
            id={field}
            autoFocus
            size="lg"
            inputMode="decimal"
            type="text"
            autoComplete="off"
            className={s.field}
            inputClassName={s.input}
            start={<span>$</span>}
            end={<span className={s.currency}>USD</span>}
            clearable={false}
            value={draft}
            placeholder="0.00"
            onValueChange={setDraft}
            aria-invalid={!!draft && parsed === null}
            aria-describedby={field + '-help'}
          />
          <p id={field + '-help'} className={draft && parsed === null ? s.error : s.help}>
            Enter {legacy ? '$0.00' : '$0.50'} to $9,999.99 with up to two decimal places.
          </p>
          {!legacy && (
            <label className={s.reason}>
              Explanation for the applicant
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={3}
                maxLength={2000}
                rows={2}
              />
            </label>
          )}
          <p className={s.hint}>
            {willEmail ? <Mail size={17} aria-hidden /> : <MailMinus size={17} aria-hidden />}
            {readOnly
              ? 'Preview only. No changes or emails will be sent.'
              : legacy
                ? 'Positive amounts send a fee update. Zero and Clear send no email.'
                : 'The fee update will include your explanation.'}
          </p>
          <div className={s.actions}>
            {legacy && amount !== null && (
              <button
                type="button"
                className={s.clear}
                disabled={busy || changed}
                onClick={(e) => setIntent({ next: null, trigger: e.currentTarget })}
              >
                <Eraser size={16} aria-hidden />
                Clear
              </button>
            )}
            <GlassButton
              type="button"
              className={s.button}
              pull={false}
              onClick={() => {
                setEditVersion(null);
                setError('');
                requestAnimationFrame(() => editButton.current?.focus());
              }}
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="submit"
              className={s.primary}
              material="tinted"
              disabled={!valid || busy || changed}
              pull={false}
            >
              Save
            </GlassButton>
          </div>
        </form>
      )}
      {notice && (
        <p
          className={notice === messages.failed ? s.error : s.success}
          role={notice === messages.failed ? 'alert' : 'status'}
        >
          {notice !== messages.failed && <CircleCheck size={16} aria-hidden />}
          {notice}
        </p>
      )}
      {!intent && error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      {!editing && (
        <PaidAt
          method={method}
          key={record.payment_status}
          legacy={legacy}
          value={legacy ? legacy.paid_at : settlementTime(current?.payments)}
          access={context?.access?.legacyPaidAt ?? 'off'}
          editing={editingTime}
          onEdit={open => {
            setEditingTime(open);
            if (open) setNotice('');
          }}
          onSaved={result => { if (legacy) context?.patch(legacy, result); }}
        />
      )}
      {legacy && context?.access?.legacyPayment === 'enabled' && ['paid', 'refunded'].includes(record.payment_status) && (
        <PaymentHistory key={legacy.id + record.payment_status} id={legacy.id} />
      )}
      {intent && (
        <ConfirmationDialog
          container={intent.trigger.closest('dialog')}
          title={intent.next === null ? 'Clear due amount?' : 'Confirm Due Amount Change'}
          identity={name}
          confirmLabel={intent.next === null ? 'Clear' : willEmail ? 'Save & notify' : 'Save'}
          confirmState={blocked || changed ? 'hidden' : readOnly ? 'disabled' : 'enabled'}
          destructive={intent.next === null}
          error={error}
          busy={busy}
          onClose={back}
          onConfirm={save}
        >
          <div className={s.change}>
            <span>{display(amount)}</span>
            <ArrowRight size={18} aria-label="to" />
            <strong>{display(intent.next)}</strong>
          </div>
          <p className={dialog.note}>
            {readOnly
              ? 'Preview only. Saving and email delivery are disabled for live records here.'
              : willEmail
                ? 'Email the updated fee to the applicant.'
                : intent.next === null
                  ? 'This removes the amount. No email will be sent.'
                  : 'The amount will be set to zero. No email will be sent.'}
          </p>
          {changed && (
            <p role="alert" className={dialog.error}>
              This application changed. Review the latest amount.
            </p>
          )}
        </ConfirmationDialog>
      )}
    </div>
  );
}
