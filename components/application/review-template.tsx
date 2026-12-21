import { useId, type ReactNode } from 'react';
import { GraduationCap, Pencil } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { applicationCopy } from '@/lib/application/copy';
import { deliveryCopy } from '@/lib/application/delivery-copy';
import { evaluationCopy } from '@/lib/application/evaluation-copy';
import { countryLabel } from '@/lib/legacy-application/countries';
import { CompactAction } from '@/components/ui/compact-action';
import type { EducationDraft } from '@/lib/application/model';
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

function FieldsList({ fields }: { fields: Fields }) {
  return <dl className={s.reviewGrid}>{fields.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>
  )}</dl>;
}

export function ApplicationReviewTemplate({ locale, contact, extraContact = [], service, education = [], emptyEducation, notes, delivery, fees, onEdit }: ReviewProps) {
  const c = applicationCopy[locale];
  const id = useId();
  const Heading = onEdit ? 'h3' : 'h2';
  function section(key: string, title: string, step: 0 | 1, content: ReactNode) {
    const heading = id + '-' + key;
    return <section aria-labelledby={heading}>
      <div className={s.reviewHeading}>
        <Heading id={heading}>{title}</Heading>
        {onEdit && <CompactAction className={s.glassAction} icon={<Pencil aria-hidden="true" />}
          onClick={() => onEdit(step)} aria-label={c.edit + ' · ' + title}>{c.edit}</CompactAction>}
      </div>
      {content}
    </section>;
  }

  return <div className={s.reviewTemplate}>
    {section('contact', c.contactHeading, 0, <FieldsList fields={[
      [c.contactName, contact.name], [c.email, contact.email], [c.phone, contact.phone], [c.officeLabel, contact.office], ...extraContact,
    ]} />)}
    {section('service', c.detailsLabel, 1, <>
      <FieldsList fields={service} />
      {education.map((entry, index) => <div key={index} className={s.reviewEducation}>
        <GraduationCap size={22} aria-hidden="true" /><div>
          <strong>{entry.degree || c.educationRecord + ' ' + (index + 1)}</strong>
          <p>{[entry.school, countryLabel(entry.country.toUpperCase(), locale)].filter(Boolean).join(' · ')}</p>
          <small>{entry.start || '—'} — {entry.end || '—'}</small>
        </div>
      </div>)}
      {!education.length && emptyEducation && <p className={s.feeNote}>{emptyEducation}</p>}
      {notes?.trim() && <dl className={s.notesReview}><div><dt>{c.notes}</dt><dd>{notes}</dd></div></dl>}
    </>)}
    {delivery && section('delivery', deliveryCopy[locale].title, 1, delivery)}
    {fees && section('fees', evaluationCopy[locale].reviewTitle, 1, fees)}
  </div>;
}
