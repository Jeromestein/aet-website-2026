import { useState, type ReactNode } from 'react';
import { ArrowRight, ChevronDown, Pencil } from 'lucide-react';
import { PaymentTotals } from '@/components/application/payment-totals';
import { ReviewFields, ReviewSection } from '@/components/application/review-parts';
import { AssessmentResult } from '@/components/preeval/assessment-result';
import { CompactAction } from '@/components/ui/compact-action';
import { label, money } from '@/lib/crm/contracts';
import type { PreEvaluationDetails } from '@/lib/crm/history-section';
import { formatPaymentTime } from '@/lib/crm/paid-at';
import { copy } from '@/lib/preeval/copy';
import { ApplicantNotes } from './record-details';
import s from './crm.module.css';

const text = copy('en');

function assessmentState(record: PreEvaluationDetails) {
  if (record.status === 'cancelled') return 'Application cancelled';
  if (record.uploads_pending) return 'Waiting for the applicant to confirm document uploads.';
  if (record.requires_review)
    return 'Staff review required. Request documents or enter a verified equivalency.';
  if (record.status === 'needs_information') return 'Waiting for information from the applicant.';
  if (
    record.ai_status === 'completed' &&
    ['unpaid', 'pending', 'expired', 'failed'].includes(record.payment_status)
  )
    return 'Assessment complete · Awaiting payment';
  if (record.ai_status === 'running') return 'Assessment in progress';
  if (record.ai_status && record.ai_status !== 'completed') return label(record.ai_status);
  return 'No preliminary result recorded.';
}

export function PreEvaluationAssessment({
  record,
  onView,
  editor,
}: {
  record: PreEvaluationDetails;
  onView?: () => void;
  editor?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const current =
    record.requires_review || record.uploads_pending
      ? []
      : (record.results ?? (record.result ? [record.result] : []));
  const previous =
    !current.length && record.payment_status === 'paid' && record.status !== 'cancelled'
      ? record.previous_result
      : null;
  const results = previous ? [previous] : current;
  const pending =
    (!current.length && !previous) ||
    record.requires_review ||
    record.uploads_pending ||
    record.status === 'cancelled' ||
    record.status === 'needs_information' ||
    record.ai_status === 'running';
  return (
    <>
      <ReviewSection
        title={previous ? text.previousHeading : 'Preliminary Result'}
        action={
          onView ? (
            <button type="button" className={s.assessmentLink} onClick={onView}>
              View service <ArrowRight size={15} aria-hidden />
            </button>
          ) : (
            editor &&
            record.status !== 'cancelled' && (
              <div data-crm-glass-ui="">
                <CompactAction
                  icon={editing ? undefined : <Pencil />}
                  onClick={() => setEditing(!editing)}
                  aria-expanded={editing}
                >
                  {editing ? 'Cancel' : 'Edit result'}
                </CompactAction>
              </div>
            )
          )
        }
      >
        {pending && <p className={s.helperText}>{assessmentState(record)}</p>}
        {!record.requires_review && record.ai_error && <p className={s.formError}>{record.ai_error}</p>}
        {editing
          ? editor
          : results.map((result, index) => (
              <div className={s.assessmentResult} key={index}>
                {results.length > 1 && <p className={s.helperText}>{result.school}</p>}
                <AssessmentResult result={result} basisLabel={onView ? undefined : text.reasoning} />
              </div>
            ))}
      </ReviewSection>
      {!onView && (
        <>
          {record.customer_notes?.trim() && <ApplicantNotes notes={record.customer_notes} />}
          {record.customer_message && (
            <ReviewSection title="Current request to applicant">
              <p className={s.noteText}>{record.customer_message}</p>
            </ReviewSection>
          )}
        </>
      )}
    </>
  );
}

type Attempt = {
  id?: string;
  status: string;
  amount_cents: number | null;
  created_at?: string;
  paid_at?: string | null;
  payment_id?: string | null;
  provider?: string;
};

export function PreEvaluationPayment({
  status,
  base,
  total,
  payments,
  zelle,
  children,
}: {
  status: string;
  base?: number | null;
  total: number | null;
  payments?: Attempt[];
  zelle?: boolean;
  children?: ReactNode;
}) {
  const itemized = base != null && total != null && total > base && !zelle;
  return (
    <>
      <ReviewSection title="Recorded Payment">
        <ReviewFields
          fields={[
            ['Payment status', label(status)],
            ...(zelle ? [['Payment method', 'Zelle'] as const] : []),
            ...(!itemized ? [['Amount', total == null ? 'Not recorded' : money(total)] as const] : []),
          ]}
        />
        {itemized && <PaymentTotals locale="en" label="Pre-Evaluation" base={base} total={total} />}
        {children}
      </ReviewSection>
      {!!payments?.length && (
        <details className={s.disclosure}>
          <summary>
            <span>
              Payment Records <span className={s.sectionCount}>{payments.length}</span>
            </span>
            <ChevronDown size={17} aria-hidden />
          </summary>
          <div className={s.paymentRecords}>
            {payments.map((payment, index) => (
              <article key={payment.id || index}>
                <ReviewFields
                  fields={[
                    ['Status', (payment.provider === 'zelle' ? 'Zelle · ' : '') + label(payment.status)],
                    ['Amount', payment.amount_cents == null ? 'Not recorded' : money(payment.amount_cents)],
                    ...(payment.paid_at
                      ? [['Paid at', formatPaymentTime(payment.paid_at)] as const]
                      : payment.created_at
                        ? [['Created at', formatPaymentTime(payment.created_at)] as const]
                        : []),
                    ...(payment.payment_id ? [['Payment ID / Notes', payment.payment_id] as const] : []),
                  ]}
                />
              </article>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
