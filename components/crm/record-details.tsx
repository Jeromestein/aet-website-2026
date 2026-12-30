import type { ReactNode } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import {
  ReviewEducation,
  ReviewFields,
  ReviewSection,
  type ReviewField,
} from '@/components/application/review-parts';
import { FeeTotal } from '@/components/application/review-fees';
import review from '@/components/application/application.module.css';
import { CompactAction } from '@/components/ui/compact-action';
import type { ApplicationRecord } from '@/lib/evaluation-application/workflow';
import { date, label, money, type Education } from '@/lib/crm/contracts';
import { countryName, type educationDetails, type serviceDetails } from '@/lib/crm/detail-presentation';
import { formatPaymentTime } from '@/lib/crm/paid-at';
import { showStripeVerification } from '@/lib/crm/stripe-verification';
import s from './crm.module.css';

export function RefreshAction({ busy, onRefresh }: { busy: boolean; onRefresh: () => void }) {
  return (
    <button
      type="button"
      className={s.panelButton}
      title="Refresh application"
      aria-label="Refresh application"
      disabled={busy}
      onClick={onRefresh}
    >
      <RotateCcw size={17} aria-hidden />
    </button>
  );
}

type OverviewProps = {
  client?: string | null;
  name: string;
  email?: string;
  phone?: string;
  fax?: string | null;
  country?: string;
  address?: string;
  office: string | null;
  submitted?: string | null;
  created?: string;
  updated: string;
  extra?: ReviewField[];
};

export function CaseOverview({
  client,
  name,
  email,
  phone,
  fax,
  country,
  address,
  office,
  submitted,
  created,
  updated,
  extra,
}: OverviewProps) {
  const contact: ReviewField[] = [];
  if (client !== undefined) contact.push(['Client or organization', client]);
  contact.push(['Evaluee name', name], ['Email', email]);
  if (phone !== undefined) contact.push(['Phone', phone]);
  if (fax) contact.push(['Fax', fax]);
  if (country) contact.push(['Country', countryName(country)]);
  if (address) contact.push(['Address', address, true]);
  const order: ReviewField[] = [['Office', office || 'Unassigned']];
  if (submitted !== undefined) order.push(['Submitted at', submitted && formatPaymentTime(submitted)]);
  if (created) order.push(['Created at', date(created)]);
  order.push(['Updated at', date(updated)]);
  return (
    <>
      <ReviewSection title="Client Information">
        <ReviewFields fields={contact} empty="Not recorded" />
      </ReviewSection>
      <ReviewSection title="Order Information">
        <ReviewFields fields={[...order, ...(extra ?? [])]} empty="Not recorded" />
      </ReviewSection>
    </>
  );
}

type Audit = { action: string; actor: string; created_at: string };

export function ActivityHistory({ events, children }: { events?: Audit[]; children?: ReactNode }) {
  return (
    <details className={s.disclosure}>
      <summary>
        Activity History
        <ChevronDown aria-hidden size={17} />
      </summary>
      {events?.length ? (
        <div className={s.activity}>
          {events.map((event, index) => (
            <div key={index}>
              <span className={s.activityDot} />
              <strong>{label(event.action.replaceAll('.', ' '))}</strong>
              <small>
                {event.actor} · {formatPaymentTime(event.created_at)}
              </small>
            </div>
          ))}
        </div>
      ) : (
        !children && <p className={s.helperText}>No activity recorded.</p>
      )}
      {children}
    </details>
  );
}

export function PaymentActivity({
  record,
  onVerify,
  busy,
}: {
  record: ApplicationRecord & { payment_verification_enabled?: boolean };
  onVerify?: () => void;
  busy: boolean;
}) {
  const { payments } = record;
  if (!payments?.length) return null;
  return (
    <ReviewSection title="Payment Activity">
      {payments.map((payment, index) => (
        <div className={s.detailPayment} key={payment.id || payment.session_id || index}>
          <div>
            <strong>
              {payment.provider === 'zelle' && 'Zelle · '}
              {payment.provider === 'manual' && 'Manual · '}
              {label(payment.status)}
            </strong>
            {payment.receipt && <small style={{ overflowWrap: 'anywhere' }}>
              {payment.receipt.notes}{payment.receipt.paymentId && ' · ID ' + payment.receipt.paymentId}
            </small>}
            <small>Created {date(payment.created_at)}</small>
          </div>
          <strong>{money(payment.amount_cents)}</strong>
        </div>
      ))}
      {onVerify && showStripeVerification(record) && (
        <div data-crm-glass-ui="">
          <CompactAction disabled={busy} onClick={onVerify}>
            Verify Stripe payment
          </CompactAction>
          <p className={s.helperText}>Verification checks existing Stripe payments without creating a charge.</p>
        </div>
      )}
    </ReviewSection>
  );
}

const month = (value: string) => value?.replace(/^(\d{4})-(\d{2})$/, '$2/$1') || 'Not recorded';

export function EducationHistory({
  educations,
}: {
  educations: (Education | ReturnType<typeof educationDetails>)[];
}) {
  return (
    <ReviewSection
      title={
        <>
          Education History <span className={s.sectionCount}>{educations.length}</span>
        </>
      }
    >
      <div className={review.reviewTemplate + ' ' + s.educationList}>
        {educations.map((entry, index) => (
          <ReviewEducation
            key={index}
            degree={entry.degree || 'Not recorded'}
            school={entry.school || 'Not recorded'}
            country={countryName(entry.country || '')}
            period={'period' in entry ? entry.period : month(entry.start) + ' – ' + month(entry.end)}
          />
        ))}
        {!educations.length && <p>No education records found.</p>}
      </div>
    </ReviewSection>
  );
}

export function ApplicantNotes({ notes }: { notes?: string }) {
  return (
    <ReviewSection title="Applicant Notes">
      <p className={s.noteText}>{notes?.trim() || 'Not provided'}</p>
    </ReviewSection>
  );
}

// Historical sections include saved fee descriptions, sometimes without an itemized quote.
export function ServiceBreakdown({ details }: { details: ReturnType<typeof serviceDetails> }) {
  const fields: ReviewField[] = [];
  const delivery: ReviewField[] = [];
  let notes;
  for (const { title, lines } of details.sections) {
    if (title === 'Service Notes:') {
      notes = lines.join('\n');
      continue;
    }
    const group = title === 'Type of Delivery' || title === 'Additional Services' ? delivery : fields;
    group.push([title.replace(/:$/, ''), lines.join('\n'), lines.length > 1]);
  }
  return (
    <>
      <ReviewSection title="Service Details">
        <ReviewFields fields={fields} />
      </ReviewSection>
      {delivery.length > 0 && (
        <ReviewSection title="Report & Delivery">
          <ReviewFields fields={delivery} />
        </ReviewSection>
      )}
      <ApplicantNotes notes={notes} />
      <div className={review.compactFees}>
        <FeeTotal label={details.totalLabel} amount={details.totalValue} />
      </div>
    </>
  );
}
