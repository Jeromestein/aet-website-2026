import { type ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { applicationCopy } from '@/lib/application/copy';
import { deliveryCopy } from '@/lib/application/delivery-copy';
import { evaluationCopy } from '@/lib/application/evaluation-copy';
import { countryLabel } from '@/lib/legacy-application/countries';
import { CompactAction } from '@/components/ui/compact-action';
import type { EducationDraft } from '@/lib/application/model';
import { ReviewEducation, ReviewFields, ReviewSection } from './review-parts';
import s from './application.module.css';

type Fields = ReadonlyArray<readonly [label: string, value: string | undefined | null]>;
type ReviewProps = {
  locale: Locale;
  contact: { name?: string; email?: string; phone?: string; office?: string | null };
  extraContact?: Fields;
  service: Fields;
  education?: readonly EducationDraft[];
  emptyEducation?: string;
  notes?: string;
  delivery?: ReactNode;
  fees?: ReactNode;
  onEdit?: (step: 0 | 1) => void;
};

export function ApplicationReviewTemplate({ locale, contact, extraContact = [], service, education = [], emptyEducation, notes, delivery, fees, onEdit }: ReviewProps) {
  const c = applicationCopy[locale];
  function section(title: string, step: 0 | 1, content: ReactNode) {
    return <ReviewSection title={title} heading={onEdit ? 'h3' : 'h2'}
      action={onEdit && <CompactAction className={s.glassAction} icon={<Pencil aria-hidden="true" />}
        onClick={() => onEdit(step)} aria-label={c.edit + ' · ' + title}>{c.edit}</CompactAction>}>
      {content}
    </ReviewSection>;
  }

  return <div className={s.reviewTemplate}>
    {section(c.contactHeading, 0, <ReviewFields fields={[
      [c.contactName, contact.name], [c.email, contact.email], [c.phone, contact.phone], [c.officeLabel, contact.office], ...extraContact,
    ]} />)}
    {section(c.detailsLabel, 1, <>
      <ReviewFields fields={service} />
      {education.map((entry, index) => <ReviewEducation key={index}
        degree={entry.degree || c.educationRecord + ' ' + (index + 1)}
        school={entry.school} country={countryLabel(entry.country.toUpperCase(), locale)}
        period={`${entry.start || '—'} — ${entry.end || '—'}`} />)}
      {!education.length && emptyEducation && <p className={s.feeNote}>{emptyEducation}</p>}
      {notes?.trim() && <dl className={s.notesReview}><div><dt>{c.notes}</dt><dd>{notes}</dd></div></dl>}
    </>)}
    {delivery && section(deliveryCopy[locale].title, 1, delivery)}
    {fees && section(evaluationCopy[locale].reviewTitle, 1, fees)}
  </div>;
}
