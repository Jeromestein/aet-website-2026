import { useTranslations } from 'next-intl';
import { DeliveryReview } from '@/components/application/report-delivery';
import { ReviewFields, ReviewSection, type ReviewField } from '@/components/application/review-parts';
import review from '@/components/application/application.module.css';
import { SavedQuote } from '@/components/customer-status/saved-details';
import type { IntakeReceipt } from '@/lib/application/intake';
import { label, purposeLabel } from '@/lib/crm/contracts';
import type { EvaluationRequest } from '@/lib/application/evaluation';
import { formalServiceNames } from '@/lib/crm/service-badge';
import type { ApplicationRecord } from '@/lib/evaluation-application/workflow';
import { formatTurnaround } from '@/lib/pricing-format';
import { ApplicantNotes } from './record-details';

export function ServiceDetails({ record }: { record: ApplicationRecord | IntakeReceipt }) {
  const p = useTranslations('pricing');
  const data = record.data;
  const intake = 'evaluationRequest' in data;
  type Services = ApplicationRecord['data']['services'];
  type Choice = Services[keyof Services] | EvaluationRequest['services']['course'];
  const services: Record<string, Choice> = intake ? data.evaluationRequest.services : data.services;
  const purpose = intake ? data.purpose : data.client.purpose;
  const fields: ReviewField[] = [['Purpose', purpose === 'uscis' ? 'USCIS' : purposeLabel(purpose)]];
  for (const [key, title] of Object.entries(formalServiceNames)) {
    const choice = services[key];
    if (choice == null) continue;
    if (typeof choice === 'boolean') {
      if (choice) fields.push([title, 'Requested']);
      continue;
    }
    if ('selected' in choice ? !choice.selected : !choice.tier) continue;
    const timing = record.quote.lines.find((line) => line.id === key)?.turnaround;
    const speed = timing ? formatTurnaround(timing, p) : label(choice.tier);
    const degrees =
      'educationIndexes' in choice
        ? choice.educationIndexes.map((index) => data.educations[index]?.degree || 'Not recorded')
        : choice.additionalDegrees
          ? [
              choice.additionalDegrees +
                (choice.additionalDegrees === 1 ? ' additional degree' : ' additional degrees'),
            ]
          : [];
    fields.push([title, [speed, ...degrees].join('\n')]);
  }
  if (intake && data.evaluationRequest.translation) fields.push(['Translation', 'Requested']);
  return (
    <>
      <ReviewSection title="Service Details">
        <ReviewFields fields={fields} />
      </ReviewSection>
      <ReviewSection title="Report & Delivery">
        <DeliveryReview
          locale="en"
          value={intake ? data.evaluationDelivery : data.delivery}
          email={intake ? data.email : data.client.email}
        />
      </ReviewSection>
      <ApplicantNotes notes={data.notes} />
    </>
  );
}

export function FeeBreakdown({ record }: { record: ApplicationRecord | IntakeReceipt }) {
  return (
    <ReviewSection title="Fee Breakdown">
      <div className={review.reviewTemplate}>
        <SavedQuote
          locale="en"
          quote={record.quote}
          confirmed={'confirmed_quote' in record ? record.confirmed_quote : null}
        />
      </div>
    </ReviewSection>
  );
}
