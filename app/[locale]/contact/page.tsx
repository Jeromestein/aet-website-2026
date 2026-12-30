import { officeGraph } from '@/lib/structured-data';
import { StructuredData } from '@/components/structured-data';
import { pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ChevronDown, Globe2, Mail, Phone, Smartphone } from 'lucide-react';
import { routing } from '@/i18n/routing';
import { ServicePage } from '@/components/service/service-page';
import { ApplyNowLink } from '@/components/ui/home-action';
import { publicApplicationHref } from '@/lib/public-application';
import { getOffice, otherContacts, phoneHref } from '@/lib/contact';
import { contactContent } from '@/lib/contact-content';
import { OfficeCard } from '@/components/offices/office-card';
import { OfficeMap } from '@/components/offices/office-map';
import officeStyles from '@/components/offices/office-card.module.css';
import styles from './contact.module.css';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { title, description } = contactContent[locale];
  return pageMetadata({ path: '/contact', locale, title, description });
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const c = contactContent[locale];
  const { spanish, taiyuan } = otherContacts;
  return <ServicePage path="/contact" locale={locale} title={c.title} label={t('navigation.contact')} nav={[]} actions={[]}
    heroDescription={<>
      <span id="how">{c.emailInstructions}</span>
      {c.priority && <a className={styles.priority} href={phoneHref(spanish.phone)}>
        <Phone size={16} aria-hidden="true" />{c.priority} <span>{spanish.phone}</span>
      </a>}
    </>}>
    <StructuredData data={officeGraph(locale)} />
    <section id="offices" className={styles.offices} aria-labelledby="contact-offices-title">
      <OfficeMap variant="full" content={c} locale={locale} />
    </section>
    {/* A direct link to an office can expand the disclosure before hydration. */}
    <details className={styles.other} suppressHydrationWarning>
      <summary data-call-clearance="">
        <h2 id="other-office-title">
          <Globe2 size={23} aria-hidden="true" />{c.other.heading}
          <ChevronDown className={styles.chevron} size={21} aria-hidden="true" />
        </h2>
      </summary>
      <div id="other" className={styles.international}>
        <div id="bj">
          <OfficeCard office={getOffice('bj')} content={c} locale={locale} />
        </div>
        <article id="other-contact" className={officeStyles.selected} aria-labelledby="taiyuan-title" data-phone-placement="office_card" data-call-clearance="">
          <div className={officeStyles.summary}><h3 id="taiyuan-title">{c.other.taiyuan}</h3></div>
          <dl className={officeStyles.contacts}>
            <div>
              <dt><Phone size={18} aria-hidden="true" />{c.labels.phone}</dt>
              <dd><a href={phoneHref(taiyuan.phone)}>{taiyuan.phone}</a></dd>
            </div>
            <div>
              <dt><Smartphone size={18} aria-hidden="true" />{c.other.mobile}</dt>
              <dd><a href={phoneHref(taiyuan.mobile)}>{taiyuan.mobile}</a></dd>
            </div>
            <div>
              <dt><Mail size={18} aria-hidden="true" />{c.labels.email}</dt>
              <dd><a href={`mailto:${taiyuan.email}`}>{taiyuan.email}</a></dd>
            </div>
          </dl>
          <p>{c.other.notice}</p>
        </article>
      </div>
    </details>
    <div className={styles.apply} data-call-clearance="">
      <p>{c.evaluationPrompt}</p>
      <ApplyNowLink href={publicApplicationHref(locale, 'evaluation')} />
    </div>
  </ServicePage>;
}
