'use client';
import { useState } from 'react';
import { FileText } from 'lucide-react';
import type { ApplicationRecord } from '@/lib/evaluation-application/workflow';
import { CompactAction } from '@/components/ui/compact-action';
import { label } from '@/lib/crm/contracts';
import { ActivityHistory, PaymentActivity } from './record-details';
import { FeeBreakdown } from './service-details';
import { FormalReviewForms } from './review-forms';
import { ConfirmQuoteForm } from './confirm-quote-form';
import { FormalPaymentSummary } from './formal-payment-summary';
import { Badge, errorMessage, request } from './ui';
import s from './crm.module.css';

export type FormalRecord = ApplicationRecord & {
  notification_state?: Record<
    string,
    { id: string; kind: string; state: string; recipient: string; attempts: number }
  >;
};
export function FormalOperations({
  record,
  tab,
  onSaved,
  reloadAmount,
}: {
  record: FormalRecord;
  tab: string;
  onSaved: () => Promise<void>;
  reloadAmount: () => Promise<FormalRecord>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const base = `/api/evaluation/applications/${record.id}`;
  async function run(endpoint: string, body: Record<string, unknown> | FormData, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(base + '/' + endpoint, body);
      await onSaved();
      setNotice(message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const locked = ['completed', 'cancelled'].includes(record.status);
  return (
    <div className={s.detailContent}>
      {error && (
        <p role="alert" className={s.formError}>
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <fieldset
        className={
          tab === 'service' || tab === 'payment' ? s.liveFieldset + ' ' + s.detailContent : s.liveFieldset
        }
        disabled={busy}
      >
        {tab === 'service' && (
          <FormalReviewForms
            record={record}
            onSave={(action) => void run('staff', { ...action, version: record.version }, 'Application saved.')}
          />
        )}
        {tab === 'documents' && (
          <section>
            <h3>Report Delivery</h3>
            <form
              className={s.form}
              onSubmit={(e) => {
                e.preventDefault();
                void run('reports', new FormData(e.currentTarget), 'Report draft uploaded.');
              }}
            >
              <label>
                Final report PDF
                <input type="file" name="file" accept="application/pdf" required disabled={locked} />
              </label>
              <div data-crm-glass-ui="">
                <CompactAction type="submit" disabled={locked}>
                  Upload report draft
                </CompactAction>
              </div>
            </form>
            <p className={s.helperText}>
              Drafts are private. Release requires confirmed payment, supporting documents and a report matching
              the current materials.
            </p>
            {record.files
              .filter((f) => f.kind === 'report')
              .map((f) => (
                <div className={s.detailDocument} key={f.id}>
                  <FileText size={22} />
                  <div>
                    <strong>{f.name}</strong>
                    <Badge tone={record.released_file_id === f.id ? 'green' : 'neutral'}>
                      {record.released_file_id === f.id
                        ? 'Released'
                        : f.input_version !== record.input_version
                          ? 'Outdated draft'
                          : 'Draft'}
                    </Badge>
                    <a href={base + '/files/' + f.id}>Download PDF</a>
                  </div>
                  {record.released_file_id !== f.id && (
                    <button
                      className={s.smallButton}
                      disabled={
                        record.status !== 'processing' ||
                        record.payment_status !== 'paid' ||
                        f.input_version !== record.input_version
                      }
                      onClick={() =>
                        void run(
                          'staff',
                          { action: 'release', fileId: f.id, version: record.version },
                          'Report published. Customer notification queued.',
                        )
                      }
                    >
                      Release report
                    </button>
                  )}
                </div>
              ))}
          </section>
        )}
        {tab === 'payment' && (
          <>
            <FormalPaymentSummary
              key={record.id}
              record={record}
              reload={reloadAmount}
              onTransferSaved={onSaved}
            />
            <FeeBreakdown record={record} />
            <ConfirmQuoteForm
              key={record.version}
              record={record}
              onConfirm={(body) => void run('staff', body, 'Application saved.')}
            />
            <PaymentActivity
              payments={record.payments}
              disabled={['reported', 'paid'].includes(record.zelle?.state || '')}
              onVerify={() => void run('reconcile', {}, 'Stripe payment status checked.')}
            >
              <p className={s.helperText}>
                Verification checks existing Stripe payments without creating a charge.
              </p>
            </PaymentActivity>
          </>
        )}
        {tab === 'overview' && (
          <ActivityHistory events={record.audit}>
            <section>
              <h3>Email Delivery</h3>
              {Object.values(record.notification_state || {}).map((n) => (
                <div className={s.detailPayment} key={n.id}>
                  <div>
                    <strong>{label(n.kind)}</strong>
                    <small>{n.recipient}</small>
                  </div>
                  <span>
                    {label(n.state)} · {n.attempts || 0} attempts
                  </span>
                </div>
              ))}
              <p className={s.helperText}>
                Current notification receipts are retained for each event type. Preview messages use the controlled
                test recipient.
              </p>
            </section>
          </ActivityHistory>
        )}
      </fieldset>
    </div>
  );
}
