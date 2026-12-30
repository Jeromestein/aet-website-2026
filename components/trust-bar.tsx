import { ArrowUpRight, Award, Globe2, GraduationCap, ShieldCheck, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { organizationFacts as facts } from '@/lib/organization';
import { GlassCard } from './liquid-glass/glass-card';
import styles from './trust-bar.module.css';

export function TrustBar({ reviewsHref = facts.googleReviews, variant = 'full' }: {
  reviewsHref?: string;
  variant?: 'full' | 'credentials';
}) {
  const t = useTranslations('home');
  const footer = useTranslations('footer');
  if (variant === 'credentials') {
    const links = [
      { href: facts.ataProfile, icon: Award, label: t('facts.corporateMember', { year: facts.ataMemberSince }) },
      { href: facts.bbbProfile, icon: ShieldCheck, label: `BBB ${facts.bbbRating}` },
      { href: reviewsHref, icon: Star, label: t('facts.googleScore', { score: facts.googleRating.toFixed(1) }) },
    ];
    return (
      <GlassCard className={styles.credentials} surface="liquid" tint={0} blur={8}
        optics={{ frame: true, light: 0.45, refraction: 0.45, saturation: 1 }}>
        <ul aria-label={t('facts.label')}>
          {links.map(({ href, icon: Icon, label }) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noopener noreferrer" aria-label={footer('newTab', { name: label })}>
                <Icon aria-hidden="true" size={22} className={Icon === Star ? styles.star : undefined} />
                {label}
                <ArrowUpRight aria-hidden="true" size={16} />
              </a>
            </li>
          ))}
        </ul>
      </GlassCard>
    );
  }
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
