import { applicationContentLinks, publicApplicationHref } from '@/lib/public-application';
import { ServiceStructuredData } from '@/components/service/service-structured-data';
import { pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import Image from 'next/image';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ArrowRight, FileText, GraduationCap, ListOrdered, BriefcaseBusiness, FileCheck2, Clock3, CreditCard, ShieldCheck } from 'lucide-react';
import { routing } from '@/i18n/routing';
import { getPathname } from '@/i18n/navigation';
import { ServicePage, ServiceCopy as Copy } from '@/components/service/service-page';
import { ProcessStory } from '@/components/scroll-stories';
import { InstitutionCarousel } from '@/components/institution-carousel';
import { TestimonialCarousel } from '@/components/testimonial-carousel';
import { getTestimonials } from '@/lib/testimonials';
import { CardRail } from '@/components/card-rail';
import { BenefitCard } from '@/components/benefit-card';
import { ApplyNowLink } from '@/components/ui/home-action';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import actionStyles from '@/components/ui/contact-us-link.module.css';
import { ShippingOptions } from '@/components/pricing/shipping-options';
import { EvaluationFees } from '@/components/pricing/evaluation-fees';
import { evaluationContent, evaluationFeeGroups } from '@/lib/evaluation';
import { evaluationSamples } from '@/lib/evaluation-samples';
import { evaluationGroups, documentEvaluationStandard, evaluationExtraCopy, preEvaluationPrice } from '@/lib/pricing';
import { cslbBlogPath, cslbEntry } from '@/lib/cslb';
import { formatMoney, formatPrice, formatTurnaround } from '@/lib/pricing-format';
import styles from '@/components/service/service-page.module.css';
import pricingStyles from '@/components/pricing/pricing.module.css';
import cslbStyles from '@/components/service/cslb.module.css';

type Props = { params: Promise<{ locale: string }> };

const reportTypes = {
  document: { Icon: GraduationCap, id: 'document-by-document' },
  course: { Icon: ListOrdered, id: 'course-by-course' },
  expert: { Icon: BriefcaseBusiness, id: undefined },
  position: { Icon: FileCheck2, id: undefined },
};
const benefitIcons = [BriefcaseBusiness, CreditCard, Clock3, ShieldCheck];
const guideRates = evaluationFeeGroups.filter(({ id }) => id !== 'position');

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
  const guide = await getTranslations('reportGuide');
  const c = evaluationContent[locale];
  const application = publicApplicationHref(locale, 'evaluation');
  const cslb = cslbEntry[locale];
  const replacements: Record<string, string> = {
    documentPrice: formatMoney(documentEvaluationStandard.price, locale),
    extraCopyPrice: formatPrice(evaluationExtraCopy, locale, pricing),
    standardDays: String(documentEvaluationStandard.businessDays),
  };
  const copy = (html: string) => html.replace(/\{\{(\w+)\}\}/g, (_, key: string) => replacements[key] ?? '');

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
        {t('evaluationHero.preEvaluation', { price: formatMoney(preEvaluationPrice, locale) })}
      </a>
    </>}
    nav={[...c.nav, { id: 'testimonials', label: t('home.testimonials.title') }]}
    actions={[{ label: t('home.hero.apply'), href: application, glass: true }, { contact: true }]}>
    <ServiceStructuredData service={'evaluation'} locale={locale} />
          <section id="define" aria-labelledby="define-title" className={styles.section}>
            <h2 id="define-title">{c.define.title}</h2><Copy html={c.define.html} />
            <ApplyNowLink href={application} />
          </section>
          <div className={styles.section}>
            <ProcessStory applicationHref={application} id="steps" variant="embedded" />
            <Copy html={applicationContentLinks(c.applicationNotesHtml, locale)} className={styles.applicationNotes} />
          </div>
          <section id="service" aria-labelledby="service-title" className={`${styles.section} ${styles.reportTypes}`}>
            <h2 id="service-title">{c.types.title}</h2>
            <CardRail className={styles.compactCards} label={c.types.title} showControls={false}>{evaluationGroups.map(({ id: service }) => {
              const { Icon, id } = reportTypes[service];
              return <BenefitCard id={id} data-rail-card key={service} variant="liquid"
                title={c.types.titles[service]} visual={<Icon aria-hidden="true" />}>
                <p>{t(`evaluationApplication.serviceNotes.${service}`)}</p>
              </BenefitCard>;
            })}</CardRail>
          </section>
          <section id="report-guide" aria-labelledby="report-guide-title" className={`${styles.section} ${styles.reportGuide}`}>
            <h2 id="report-guide-title">{guide('title')}</h2>
            <div className={pricingStyles.tableWrap}>
              <table aria-labelledby="report-guide-title" className={pricingStyles.table}>
                <thead><tr>
                  <th scope="col">{guide('goal')}</th>
                  <th scope="col">{guide('report')}</th>
                  <th scope="col">{guide('price')}</th>
                  <th scope="col">{guide('time')}</th>
                </tr></thead>
                <tbody>{guideRates.map(({ id, price, turnaround }) => (
                  <tr key={id}>
                    <th scope="row">{guide(`${id}.goal`)}</th>
                    <td data-label={guide('report')}>{guide(`${id}.report`)}</td>
                    <td data-label={guide('price')} className={pricingStyles.price}>
                      {guide('from', { amount: formatPrice(price, locale, pricing) })}
                    </td>
                    <td data-label={guide('time')}>{formatTurnaround(turnaround, pricing)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <p className={pricingStyles.note}>{guide('note')}</p>
          </section>
          <section id="aet" aria-labelledby="aet-title" className={styles.section}>
            <h2 id="aet-title">{c.why.title}</h2>
            <CardRail className={styles.compactCards} label={c.why.title} showControls={false}>
              {c.why.rows.map((row, index) => {
                const Icon = benefitIcons[index];
                return <BenefitCard data-rail-card key={row.label} variant="liquid" title={row.label} visual={<Icon aria-hidden="true" />}>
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
          <section id="price" aria-labelledby="price-title" className={`${styles.section} ${styles.evaluationFees}`}>
            <h2 id="price-title">{c.fees.title}</h2>
            <EvaluationFees />
            <GlassButton asChild size="lg" surface="liquid" material="tinted" pull={false}
              className={actionStyles.contact} icon={<ArrowRight size={18} aria-hidden="true" />}>
              <a href={getPathname({ locale, href: '/pricing' })}>{t('evaluationHero.fullPricing')}</a>
            </GlassButton>
            <aside className={cslbStyles.entry} aria-labelledby="cslb-guide-title">
              <GlassCard aria-hidden="true" className={cslbStyles.glass} surface="liquid" tint={0} blur={8}
                optics={{ frame: true, light: 0.45, refraction: 0.45, saturation: 1 }} />
              <h3 id="cslb-guide-title">{cslb.title}</h3><p>{cslb.body}</p>
              <a href={cslbBlogPath}>{cslb.action}<ArrowRight size={18} aria-hidden="true" /></a>
            </aside>
          </section>
          <ShippingOptions chevron><Copy html={c.shipping.noteHtml} /></ShippingOptions>
          <section id="blog-list" aria-labelledby="blog-title" className={styles.section}>
            <h2 id="blog-title">{c.blog.title}</h2><div id="blog"><Copy html={c.blog.html} className={styles.articles} /></div>
          </section>
          <section id="sample" aria-labelledby="sample-title" className={styles.section}>
            <h2 id="sample-title">{c.samples.title}</h2>
            <div className={`${styles.sampleLinks} ${styles.reportSamples}`}>
              {[...evaluationSamples.document, ...evaluationSamples.course].map(({ href, country }) =>
                <GlassButton key={href} asChild size="lg" surface="liquid" pull={false} tint={0.22}
                  iconPosition="start" icon={<FileText size={18} aria-hidden="true" />}>
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {country ? c.samples.course + ' · ' + guide('samples.' + country) : c.samples.doctoral}
                  </a>
                </GlassButton>
              )}
            </div>
            <Copy html={c.samples.contactHtml} />
          </section>
          <TestimonialCarousel id="testimonials" variant="embedded" reviews={getTestimonials(locale, 'evaluation')} />
          <InstitutionCarousel id="partners" variant="embedded" title={c.partners.title} applicationHref={application} />
  </ServicePage>;
}
