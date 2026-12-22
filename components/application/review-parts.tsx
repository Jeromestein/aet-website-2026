import { useId, type ReactNode } from 'react';
import { GraduationCap } from 'lucide-react';
import s from './application.module.css';

export type ReviewField = readonly [label: string, value: ReactNode, wide?: boolean];

export function ReviewSection({
  title,
  action,
  heading: Heading = 'h3',
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  heading?: 'h2' | 'h3';
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className={s.reviewHeading}>
        <Heading id={id}>{title}</Heading>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ReviewFields({ fields, empty = '—' }: { fields: readonly ReviewField[]; empty?: string }) {
  return (
    <dl className={s.reviewGrid}>
      {fields.map(([label, value, wide], index) => (
        <div key={label + index} className={wide ? s.fullWidth : undefined}>
          <dt>{label}</dt>
          <dd>{value == null || value === '' ? empty : value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReviewEducation({
  degree,
  school,
  country,
  period,
}: {
  degree: string;
  school: string;
  country: string;
  period: string;
}) {
  return (
    <div className={s.reviewEducation}>
      <GraduationCap size={22} aria-hidden="true" />
      <div>
        <strong>{degree}</strong>
        <p>{[school, country].filter(Boolean).join(' · ')}</p>
        <small>{period}</small>
      </div>
    </div>
  );
}
