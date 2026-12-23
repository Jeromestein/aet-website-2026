import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { SiteFooter } from '@/components/site-footer';
import { routing } from '@/i18n/routing';
import { gpaPilotOrigin } from '@/lib/gpa/access';
import { TranscriptUpload } from './transcript-upload';
import styles from './gpa.module.css';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gpa' });
  return { title: t('title') + ' | AET', robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

export default async function GPACalculatorPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale) || !gpaPilotOrigin()) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('gpa');
  return <>
    <Navigation />
    <main className={styles.main}>
      <div className={styles.workspace}>
        <h1>{t('title')}</h1>
        <p className={styles.intro}>{t('intro')}</p>
        <TranscriptUpload />
      </div>
    </main>
    <SiteFooter />
  </>;
}
