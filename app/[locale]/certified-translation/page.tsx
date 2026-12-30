import { ServiceStructuredData } from '@/components/service/service-structured-data';
import { pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import Image from 'next/image';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import {
  ArrowRight, ChevronDown, Clock3, FileText, Globe2, GraduationCap,
  Landmark, Mail, Users,
} from 'lucide-react';
import { getPathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { ServicePage, ServiceCopy as Copy } from '@/components/service/service-page';
import { CardRail } from '@/components/card-rail';
import { BenefitCard } from '@/components/benefit-card';
import { TrustBar } from '@/components/trust-bar';
import { TestimonialCarousel } from '@/components/testimonial-carousel';
import { ApplyNowLink } from '@/components/ui/home-action';
import { ContactUsLink } from '@/components/ui/contact-us-link';
import actionStyles from '@/components/ui/contact-us-link.module.css';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { FaqAccordion } from '@/components/faq-accordion';
import { ShippingOptions } from '@/components/pricing/shipping-options';
import { PricingTable } from '@/components/pricing/pricing-table';
import { certifiedTranslationContent } from '@/lib/certified-translation';
import { getTestimonials } from '@/lib/testimonials';
import { contactPath, getOffice, phoneHref } from '@/lib/contact';
import { contactContent } from '@/lib/contact-content';
import { organizationFacts } from '@/lib/organization';
import { certifiedTranslation, pricingAnchors } from '@/lib/pricing';
import { formatMoney, formatTurnaround } from '@/lib/pricing-format';
import styles from '@/components/service/service-page.module.css';
import local from './translation.module.css';

type Props = { params: Promise<{ locale: string }> };
const benefitIcons = [Users, Globe2, Clock3];
const useIcons = [Globe2, GraduationCap, Landmark];
const quoteOffices = (['miami', 'boston', 'la', 'sf', 'nyc'] as const).map(getOffice);
const sampleFiles = ['BachelorDegreeCertificate.pdf', 'MarriageCertificate.pdf', 'BirthCertificate.pdf'];
const cardGrid = `${styles.compactCards} ${local.cards}`;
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
  const quote = { label: hero('quote'), href: '#apply' };
  const price = formatMoney(startingPrice, locale);
  const time = formatTurnaround({
    kind: 'businessDayRange', min: Math.min(...standardDays), max: Math.max(...standardDays),
  }, pricing);
  return <ServicePage path="/certified-translation" locale={locale} title={hero('title')} label={t('navigation.certified')} nav={c.nav}
    heroImage={<Image
      src="/images/certified-translation-documents.webp" alt={hero('image')}
      width={1402} height={1122} sizes="(max-width: 760px) 70vw, (max-width: 1392px) 40vw, 530px"
      loading="eager"
    />}
    heroDescription={<>
      {hero('intro', { pairs: organizationFacts.languagePairs })}
      <strong className="hero-price">{hero('price', { price, time })}</strong>
      <span className="hero-reply">{hero('reply')}</span>
    </>}
    afterHero={<TrustBar variant="credentials" />}
    actions={[
      { ...quote, glass: true },
      { contact: true, label: hero('call'), href: phoneHref(getOffice('la').phones[0]) },
    ]}>
    <ServiceStructuredData service={'certified-translation'} locale={locale} />
    <section id="define" className={`${styles.section} ${local.definition}`} aria-labelledby="define-title">
      <h2 id="define-title">{c.define.title}</h2>
      <Copy html={c.define.html} />
      <p className={local.formats}>{c.define.formats}</p>
      <ApplyNowLink {...quote} />
    </section>
    <section id="use" className={styles.section} aria-labelledby="use-title">
      <h2 id="use-title">{c.use.title}</h2>
      <CardRail className={cardGrid} label={c.use.title} showControls={false}>
        {c.use.cards.map((card, i) => {
          const Icon = useIcons[i];
          return <BenefitCard data-rail-card variant="liquid" key={card.title} title={card.title} visual={<Icon aria-hidden="true" />}>
            <p>{card.body}</p>
          </BenefitCard>;
        })}
      </CardRail>
      <div className={local.actions}><ApplyNowLink {...quote} /></div>
    </section>
    <section id="aet" className={styles.section} aria-labelledby="aet-title">
      <div className={local.intro}>
        <div>
          <h2 id="aet-title">{c.why.title}</h2>
          <p>{c.why.intro.replace('{year}', organizationFacts.ataMemberSince)}</p>
          <p><a href={organizationFacts.ataProfile}>{c.why.profile} <ArrowRight size={16} aria-hidden="true" /></a></p>
        </div>
        <Image src="/images/certified-ata.jpg" alt={c.why.certificate} width={500} height={382}
          sizes="(max-width: 600px) 220px, 250px" />
      </div>
      <h3 className={local.subheading}>{c.why.benefits}</h3>
      <CardRail className={cardGrid} label={c.why.benefits} showControls={false}>
        {c.why.cards.map((card, i) => {
          const Icon = benefitIcons[i];
          return <BenefitCard data-rail-card variant="liquid" key={card.title} title={card.title} visual={<Icon aria-hidden="true" />}>
            <p>{card.body.replace('{time}', time)}</p>
          </BenefitCard>;
        })}
      </CardRail>
      <div className={local.actions}><ApplyNowLink {...quote} /></div>
    </section>
    <TestimonialCarousel id="testimonials" variant="embedded" title={c.reviews.title}
      reviews={getTestimonials(locale, 'translation')} />
    <section id="price" className={`${styles.section} ${styles.evaluationFees}`} aria-labelledby="price-title">
      <h2 id="price-title">{c.fees.title}</h2>
      <PricingTable rates={certifiedTranslation} caption={c.fees.title} labels={{
        service: pricing('columns.service'), price: pricing('columns.price'), services: { paper: c.fees.hardcopy },
      }} />
      <p className={styles.pricingNote}>
        {c.fees.note} {c.fees.general} <a href={getPathname({ locale, href: '/general-translation' })}>{c.fees.link}</a>
      </p>
      <GlassButton asChild size="lg" surface="liquid" material="tinted" pull={false}
        className={actionStyles.contact} icon={<ArrowRight size={18} aria-hidden="true" />}>
        <a href={`${getPathname({ locale, href: '/pricing' })}#${pricingAnchors.translation}`}>{t('evaluationHero.fullPricing')}</a>
      </GlassButton>
      <h3 className={local.subheading}>{c.fees.samples}</h3>
      <div className={`${styles.sampleLinks} ${local.samples}`}>
        {sampleFiles.map((file, i) =>
          <GlassButton key={file} asChild size="lg" surface="liquid" pull={false} tint={0.22}
            iconPosition="start" icon={<FileText size={18} aria-hidden="true" />}>
            <a href={`/down/${file}`} target="_blank" rel="noopener noreferrer">{c.fees.documents[i]}</a>
          </GlassButton>
        )}
      </div>
    </section>
    <ShippingOptions chevron><Copy html={c.shipping.html} /></ShippingOptions>
    <section id="apply" className={styles.section} aria-labelledby="apply-title">
      <h2 id="apply-title">{c.apply.title}</h2>
      <div className={cardGrid}>
        {c.apply.cards.map((card, i) =>
          <BenefitCard variant="liquid" key={card.title} title={card.title}
            visual={<span className={local.stepNumber}>{i + 1}</span>}>
            <p>{card.body}</p>
          </BenefitCard>
        )}
      </div>
      <h3 className={local.subheading}>{c.apply.email}</h3>
      <div className={local.quoteOffices}>
        {quoteOffices.map(({ id, emails }) =>
          <a key={id} href={`mailto:${emails[0]}?subject=${encodeURIComponent(c.apply.subject)}`}>
            <span><Mail size={16} aria-hidden="true" />{contactContent[locale].offices[id].name}</span>
            {emails[0]}
          </a>
        )}
      </div>
    </section>
    <section id="areas" className={`${styles.section} ${local.intro}`} aria-labelledby="areas-title">
      <div>
        <h2 id="areas-title">{c.areas.title}</h2>
        <p>{c.areas.body}</p>
        <p><a href={contactPath(locale, 'offices')}>{c.areas.link} <ArrowRight size={16} aria-hidden="true" /></a></p>
      </div>
      <Image src="/images/USAMAP.png" alt="" width={1104} height={713} sizes="(max-width: 600px) 80vw, 330px" />
    </section>
    <section id="langs" className={styles.section} aria-labelledby="langs-title">
      <h2 id="langs-title">{c.langs.title}</h2>
      <ul className={local.languageList}>
        {c.langs.common.map(language => <li key={language}>{language}</li>)}
      </ul>
      {/* Visitors can open this native disclosure before React hydrates. */}
      <details className={styles.disclosure} suppressHydrationWarning>
        <summary>{c.langs.more}<ChevronDown size={20} aria-hidden="true" /></summary>
        <dl className={local.languageGroups}>
          {c.langs.groups.map(({ name, languages }) => <div key={name}><dt>{name}</dt><dd>{languages}</dd></div>)}
        </dl>
      </details>
    </section>
    <section id="faq" className={styles.section} aria-labelledby="faq-title">
      <h2 id="faq-title">{c.faq.title}</h2>
      <FaqAccordion items={c.faq.items.map(({ id, question, answer }) => ({
        id, question, answer: <p>
          {answer.replace('{price}', price)}
          {id === 'faq-uscis' && <> <a href="https://www.uscis.gov/node/89011">{c.faq.source}</a></>}
        </p>,
      }))} />
      <div className={local.actions}><ApplyNowLink {...quote} /><ContactUsLink /></div>
    </section>
  </ServicePage>;
}
