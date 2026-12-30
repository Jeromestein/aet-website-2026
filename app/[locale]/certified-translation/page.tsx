import { ServiceStructuredData } from '@/components/service/service-structured-data';
import { pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import Image from 'next/image';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Users, Globe2, Clock3, MapPin, Mail, CreditCard } from 'lucide-react';
import { routing } from '@/i18n/routing';
import { ServicePage, ServiceCopy as Copy } from '@/components/service/service-page';
import { CardRail } from '@/components/card-rail';
import { BenefitCard } from '@/components/benefit-card';
import { TrustBar } from '@/components/trust-bar';
import { TestimonialCarousel } from '@/components/testimonial-carousel';
import { FaqAccordion } from '@/components/faq-accordion';
import { ShippingOptions } from '@/components/pricing/shipping-options';
import { PricingTable } from '@/components/pricing/pricing-table';
import { certifiedTranslationContent } from '@/lib/certified-translation';
import { getTestimonials } from '@/lib/testimonials';
import { getOffice, phoneHref } from '@/lib/contact';
import { organizationFacts } from '@/lib/organization';
import { certifiedTranslation } from '@/lib/pricing';
import { formatMoney, formatTurnaround } from '@/lib/pricing-format';
import styles from '@/components/service/service-page.module.css';

type Props = { params: Promise<{ locale: string }> };
const benefitIcons = [Users, Globe2, Clock3];
const applicationIcons = [MapPin, Mail, CreditCard];
// Exclude extra copies and quote-only services from the standard document rates.
const documentRates = certifiedTranslation.flatMap(({ price, turnaround }) =>
  price.kind === 'from' && turnaround?.kind === 'businessDays'
    ? [{ amount: price.amount, days: turnaround.value }]
    : [],
);
const startingPrice = Math.min(...documentRates.map(rate => rate.amount));
const standardDays = documentRates.map(rate => rate.days);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { title, description } = certifiedTranslationContent[locale];
  return pageMetadata({ path: '/certified-translation', locale, title, description });
}

export default async function CertifiedTranslationPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const hero = await getTranslations('certifiedTranslationHero');
  const pricing = await getTranslations('pricing');
  const c = certifiedTranslationContent[locale];
  return <ServicePage path="/certified-translation" locale={locale} title={hero('title')} label={t('navigation.certified')} nav={c.nav}
    heroImage={<Image
      src="/images/certified-translation-documents.webp" alt={hero('image')}
      width={1402} height={1122} sizes="(max-width: 760px) 70vw, (max-width: 1392px) 40vw, 530px"
      loading="eager"
    />}
    heroDescription={<>
      {hero('intro', { pairs: organizationFacts.languagePairs })}
      <strong className="hero-price">{hero('price', {
        price: formatMoney(startingPrice, locale),
        time: formatTurnaround({
          kind: 'businessDayRange', min: Math.min(...standardDays), max: Math.max(...standardDays),
        }, pricing),
      })}</strong>
      <span className="hero-reply">{hero('reply')}</span>
    </>}
    afterHero={<TrustBar variant="credentials" />}
    actions={[
      { label: hero('quote'), href: '#apply', glass: true },
      { contact: true, label: hero('call'), href: phoneHref(getOffice('la').phones[0]) },
    ]}>
    <ServiceStructuredData service={'certified-translation'} locale={locale} />
    {(['define', 'use'] as const).map(id => <section key={id} id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{c[id].title}</h2><Copy html={c[id].html} />
    </section>)}
    <section id="aet" className={styles.section} aria-labelledby="aet-title">
      <h2 id="aet-title">{c.why.title}</h2><Copy html={c.why.html} className={styles.certificateCopy} />
      <CardRail className={styles.cards} label={c.why.title}>{c.why.cards.map((card, i) => {
        const Icon = benefitIcons[i];
        return <BenefitCard data-rail-card key={card.title} title={card.title} visual={<Icon aria-hidden="true" />}><Copy html={card.html} /></BenefitCard>;
      })}</CardRail>
    </section>
    <TestimonialCarousel id="testimonials" variant="embedded" title={c.reviews.title}
      reviews={getTestimonials(locale, 'translation')} />
    <section id="price" className={styles.section} aria-labelledby="price-title">
      <h2 id="price-title">{c.fees.title}</h2>
      <PricingTable rates={certifiedTranslation} caption={c.fees.title} />
      <Copy html={c.fees.html} />
    </section>
    <section id="apply" className={styles.section} aria-labelledby="apply-title">
      <h2 id="apply-title">{c.apply.title}</h2>
      <CardRail className={styles.cards} label={c.apply.title}>{c.apply.cards.map((card, i) => {
        const Icon = applicationIcons[i];
        return <BenefitCard data-rail-card key={card.title} title={card.title} visual={<Icon aria-hidden="true" />}><Copy html={card.html} /></BenefitCard>;
      })}</CardRail>
    </section>
    <ShippingOptions><Copy html={c.shipping.html} /></ShippingOptions>
    {(['areas', 'langs'] as const).map(id => <section key={id} id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{c[id].title}</h2><Copy html={c[id].html} className={id === 'areas' ? styles.coverage : ''} />
    </section>)}
    <section id="faq" className={styles.section} aria-labelledby="faq-title">
      <h2 id="faq-title">{c.faq.title}</h2>
      <FaqAccordion items={c.faq.items.map(({ id, question, html }) => ({
        id, question, answer: <Copy html={html} />,
      }))} />
      <Copy html={c.faq.closingHtml} className={styles.faqClosing} />
    </section>
  </ServicePage>;
}
