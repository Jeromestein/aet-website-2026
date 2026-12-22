import { Breadcrumb } from '@/components/breadcrumb';
import { BreadcrumbStructuredData } from '@/components/breadcrumb-structured-data';
import { pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { contactPath } from '@/lib/contact';
import { Navigation } from '@/components/navigation';
import { PageIndexHeading, PageIndexList } from '@/components/page-index';
import { SiteFooter } from '@/components/site-footer';
import { PricingSection } from '@/components/pricing/pricing-section';
import { pricingSections, pricingAnchors } from '@/lib/pricing';
import styles from '@/components/pricing/pricing.module.css';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'pricing' });
  return pageMetadata({ path: '/pricing', locale, title: t('metaTitle'), description: t('description') });
}
export default async function PricingPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('pricing');
  const common = await getTranslations();
  return <>
    <BreadcrumbStructuredData path={'/pricing'} locale={locale} title={t('title')} />
    <a className="skip-link" href="#main-content">{common('home.skip')}</a>
    <Navigation />
    <main id="main-content" className={styles.page}>
      <div className={styles.hero}><div className="wrap">
        <Breadcrumb locale={locale} title={t('title')} className={styles.breadcrumb} />
        <span className="eyebrow">{t('eyebrow')}</span>
        <h1>{t('title')}</h1><p>{t('description')}</p>
        <div className={styles.heroBottom}><span className={styles.currency}>{t('currency')}</span><a className="button primary" href={contactPath(locale)}>{t('quote')}</a></div>
      </div></div>
      <div className={`wrap ${styles.layout}`}>
        <nav className={styles.index} aria-label={t('onPage')}>
          <PageIndexHeading>{t('onPage')}</PageIndexHeading>
          <PageIndexList numbered mobileChips items={pricingSections.map(id => ({
            id: pricingAnchors[id], label: t(`sections.${id}`),
          }))} />
        </nav>
        <div>{pricingSections.map(section => <PricingSection key={section} section={section} />)}
          <div className={styles.closing}><p>{t('notes.disclaimer')}</p><a className="button" href={contactPath(locale)}>{t('quote')}</a></div>
        </div>
      </div>
    </main>
    <SiteFooter />
  </>;
}
