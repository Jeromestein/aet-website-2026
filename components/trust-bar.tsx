import { Award, Globe2, GraduationCap, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { organizationFacts as facts } from '@/lib/organization';
import styles from './trust-bar.module.css';

export function TrustBar({ reviewsHref = facts.googleReviews }: { reviewsHref?: string }) {
  const t = useTranslations('home');
  return (
    <ul className={styles.bar} aria-label={t('facts.label')}>
      <li>
        <strong><GraduationCap aria-hidden="true" />{facts.yearsOfExperience}</strong>
        {t('facts.experience')}
      </li>
      <li>
        <strong><Globe2 aria-hidden="true" />{facts.languagePairs}</strong>
        {t('facts.languages')}
      </li>
      <li>
        <a href={facts.ataProfile}>
          <strong><Award aria-hidden="true" />ATA</strong>
          {t('facts.memberSince', { year: facts.ataMemberSince })}
        </a>
      </li>
      <li>
        <strong><ShieldCheck aria-hidden="true" />{facts.bbbRating}</strong>
        {t('facts.bbbRating')}
      </li>
      <li>
        <a className={styles.reviews} href={reviewsHref} aria-label={t('testimonials.rating')}>
          <strong>{facts.googleRating.toFixed(1)}<span aria-hidden="true">★★★★★</span></strong>
          {t('testimonials.google')}
        </a>
      </li>
    </ul>
  );
}
