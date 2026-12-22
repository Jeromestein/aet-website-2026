import { getTranslations } from 'next-intl/server';
import { getPathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import styles from './breadcrumb.module.css';

type Props = { locale: Locale; title: string; className: string };

export async function Breadcrumb({ locale, title, className }: Props) {
  const t = await getTranslations({ locale });
  return (
    <nav className={`${styles.breadcrumb} ${className}`} aria-label={t('pricing.breadcrumb')}>
      <a className={styles.home} href={getPathname({ locale, href: '/' })}>{t('navigation.home')}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{title}</span>
    </nav>
  );
}
