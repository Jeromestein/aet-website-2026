import { applicationContentLinks, publicApplicationHref } from '@/lib/public-application';
import { ServiceStructuredData } from '@/components/service/service-structured-data';
import { pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import Image from 'next/image';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ArrowRight, GraduationCap, ListOrdered, BriefcaseBusiness, FileCheck2, Clock3, CreditCard, ShieldCheck } from 'lucide-react';
import { routing } from '@/i18n/routing';
import { getPathname } from '@/i18n/navigation';
import { contactPath } from '@/lib/contact';
import { localizeContentLinks } from '@/lib/content-links';
import { ServicePage, ServiceCopy as Copy } from '@/components/service/service-page';
import { ProcessStory } from '@/components/scroll-stories';
import { InstitutionCarousel } from '@/components/institution-carousel';
import { TestimonialCarousel } from '@/components/testimonial-carousel';
import { CardRail } from '@/components/card-rail';
import { BenefitCard } from '@/components/benefit-card';
import { ShippingOptions } from '@/components/pricing/shipping-options';
import { PricingTable } from '@/components/pricing/pricing-table';
import { evaluationContent } from '@/lib/evaluation';
import { evaluationGroups, evaluationAddOns, preEvaluation, documentEvaluationStandard, evaluationExtraCopy, pricingPolicy } from '@/lib/pricing';
import { cslbBlogPath, cslbEntry } from '@/lib/cslb';
import { formatMoney, formatPrice } from '@/lib/pricing-format';
import { FEE_CENTS, TOTAL_CENTS } from '@/lib/preeval/domain';
import styles from '@/components/service/service-page.module.css';
import cslbStyles from '@/components/service/cslb.module.css';

type Props = { params: Promise<{ locale: string }> };

const reportTypes = [
  { Icon: GraduationCap, id: 'document-by-document' },
  { Icon: ListOrdered, id: 'course-by-course' },
  { Icon: BriefcaseBusiness },
  { Icon: FileCheck2 },
];
const benefitIcons = [BriefcaseBusiness, CreditCard, Clock3, ShieldCheck];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { title, description } = evaluationContent[locale];
  return pageMetadata({ path: '/evaluation', locale, title, description });
}

export default async function EvaluationPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const pricing = await getTranslations('pricing');
  const c = evaluationContent[locale];
  const application = publicApplicationHref(locale, 'evaluation');
  const cslb = cslbEntry[locale];
  const replacements: Record<string, string> = {
    documentPrice: formatMoney(documentEvaluationStandard.price, locale),
    extraCopyPrice: formatPrice(evaluationExtraCopy, locale, pricing),
    standardDays: String(documentEvaluationStandard.businessDays),
    cutoff: pricingPolicy.sameDayCutoff,
  };
  const copy = (html: string) => html.replace(/\{\{(\w+)\}\}/g, (_, key: string) => replacements[key] ?? '');
  const groups = [...evaluationGroups, { id: 'preEvaluation', rates: preEvaluation }];

  return <ServicePage path={'/evaluation'} locale={locale} title={t('evaluationHero.title')} label={t('navigation.evaluation')} eyebrow={c.eyebrow}
    heroImage={<Image
      src="/images/evaluation-diplomas.webp" alt={t('evaluationHero.image')}
      width={1402} height={1122} sizes="(max-width: 760px) 70vw, (max-width: 1392px) 40vw, 530px"
      loading="eager"
    />}
    heroDescription={<>
      {t('evaluationHero.intro')}
      <strong className="hero-price">{t('evaluationHero.price', {
        price: replacements.documentPrice, days: documentEvaluationStandard.businessDays,
      })}</strong>
      <span className="hero-reply">{t('evaluationHero.sameDay')}</span>
    </>}
    afterActions={<>
      {t('evaluationHero.question')}{' '}
      <a href={publicApplicationHref(locale, 'pre-evaluation')}>
        {t('evaluationHero.preEvaluation', { total: formatMoney(TOTAL_CENTS / 100, locale) })}
      </a>
    </>}
    nav={[...c.nav, { id: 'testimonials', label: t('home.testimonials.title') }]}
    actions={[{ label: t('home.hero.apply'), href: application, glass: true }, { label: t('home.contact'), href: contactPath(locale) }]}>
    <ServiceStructuredData service={'evaluation'} locale={locale} />
          <section id="define" aria-labelledby="define-title" className={styles.section}>
            <h2 id="define-title">{c.define.title}</h2><Copy html={c.define.html} />
            <aside className={cslbStyles.entry} aria-labelledby="cslb-guide-title">
              <h3 id="cslb-guide-title">{cslb.title}</h3><p>{cslb.body}</p>
              <a href={cslbBlogPath}>{cslb.action}<ArrowRight size={18} aria-hidden="true" /></a>
            </aside>
          </section>
          <div className={styles.section}>
            <ProcessStory applicationHref={application} id="steps" variant="embedded" />
            <Copy html={applicationContentLinks(c.applicationNotesHtml, locale)} className={styles.applicationNotes} />
          </div>
          <section id="service" aria-labelledby="service-title" className={styles.section}>
            <h2 id="service-title">{c.types.title}</h2>
            <CardRail className={styles.cards} label={c.types.title}>{c.types.items.map((item, i) => {
              const { Icon, id } = reportTypes[i];
              return <article id={id} data-rail-card className={styles.card} key={item.title}><Icon size={30} aria-hidden="true" /><h3>{item.title}</h3><Copy html={item.html} /></article>;
            })}</CardRail>
          </section>
          <section id="aet" aria-labelledby="aet-title" className={styles.section}>
            <h2 id="aet-title">{c.why.title}</h2>
            <CardRail className={styles.benefits} label={c.why.title}>
              {c.why.rows.filter(row => c.why.columns.length === 1 || row.values.length === 1).map(row => {
                const Icon = benefitIcons[c.why.rows.indexOf(row)];
                return <BenefitCard data-rail-card key={row.label} title={row.label} visual={<Icon aria-hidden="true" />}>
                  <Copy html={copy(row.values[0])} />
                </BenefitCard>;
              })}
            </CardRail>
            {c.why.columns.length > 1 && <div className={styles.comparison} role="region" aria-label={c.why.title} tabIndex={0}>
              <table><thead><tr><th scope="col"><span className={styles.srOnly}>{c.why.title}</span></th>{c.why.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
                <tbody>{c.why.rows.filter(row => row.values.length > 1).map(row => <tr key={row.label}>
                  <th scope="row">{row.label}</th>{row.values.map((value, i) => <td key={i}><Copy html={copy(value)} /></td>)}
                </tr>)}</tbody>
              </table>
            </div>}
          </section>
          <section id="price" aria-labelledby="price-title" className={styles.section}>
            <h2 id="price-title">{c.fees.title}</h2>
            {groups.map(group => {
              const label = c.fees.groups.find(item => item.id === group.id)!;
              return <div className={styles.rateGroup} key={group.id}>
                <h3 dangerouslySetInnerHTML={{ __html: localizeContentLinks(label.html, locale) }} />
                <PricingTable rates={group.rates} caption={pricing(`services.${group.id}`)} showService={false} />
                {group.id === 'course' && <Copy html={copy(c.fees.noteHtml)} />}
                {group.id === 'preEvaluation' && <p className={styles.feeNote}>{pricing('notes.preEvaluationFee', {
                  fee: formatMoney(FEE_CENTS / 100, locale),
                  total: formatMoney(TOTAL_CENTS / 100, locale),
                })}</p>}
              </div>;
            })}
            <PricingTable rates={evaluationAddOns} caption={t('evaluationApplication.deliveryHeading')} showTime={false} />
            <a className="button" href={getPathname({ locale, href: '/pricing' })}>{pricing('title')}</a>
          </section>
          <ShippingOptions><Copy html={c.shipping.noteHtml} /></ShippingOptions>
          <section id="blog-list" aria-labelledby="blog-title" className={styles.section}>
            <h2 id="blog-title">{c.blog.title}</h2><div id="blog"><Copy html={c.blog.html} /></div>
          </section>
          <section id="sample" aria-labelledby="sample-title" className={styles.section}>
            <h2 id="sample-title">{c.samples.title}</h2><Copy html={c.samples.html} className={styles.sampleLinks} />
          </section>
          <TestimonialCarousel id="testimonials" variant="embedded" />
          <InstitutionCarousel id="partners" variant="embedded" title={c.partners.title} contactLabel={t('home.contact')} />
  </ServicePage>;
}
