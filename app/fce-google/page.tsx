import type { Metadata } from 'next';
import Image from 'next/image';
import { Check, Phone } from 'lucide-react';
import { ContactButton } from '@/components/ui/contact-us-link';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CardRail } from '@/components/card-rail';
import { FaqAccordion } from '@/components/faq-accordion';
import { InstitutionCarousel } from '@/components/institution-carousel';
import { NavigationHeader } from '@/components/navigation-panel';
import { TrustBar } from '@/components/trust-bar';
import { ApplyNowLink } from '@/components/ui/home-action';
import navigation from '@/components/navigation.module.css';
import { SiteFooter } from '@/components/site-footer';
import { publicApplicationHref } from '@/lib/public-application';
import { getOffice, officeHours, phoneHref } from '@/lib/contact';
import { organizationFacts } from '@/lib/organization';
import { TOTAL_CENTS } from '@/lib/preeval/domain';
import {
  courseEvaluation, documentEvaluation, documentEvaluationStandard,
  evaluationReports, hasEvaluationCutoff, type Rate,
} from '@/lib/pricing';
import { formatMoney, formatPrice, formatTurnaround } from '@/lib/pricing-format';
import styles from './landing.module.css';

const irvine = getOffice('la');
const phone = irvine.phones[0];
const dial = phoneHref(phone);
const number = phone.replace(/^\+1 (\d{3})-/, '($1) ');
const apply = publicApplicationHref('en', 'evaluation');
const campaignPath = '/fce-google/';
const startingPrice = formatMoney(documentEvaluationStandard.price, 'en');
const title = `Credential Evaluation Services From ${startingPrice} | AET`;
const description = 'Compare U.S. credential evaluation reports for immigration, employment and college admission. Apply online or call our Irvine office for a free estimate.';

export const metadata: Metadata = {
  title, description,
  robots: { index: false, follow: true },
  alternates: { canonical: campaignPath },
  openGraph: { title, description, url: campaignPath, type: 'website', images: ['/share/en/evaluation.png'] },
};

const purposes = [
  'USCIS & immigration (H‑1B, green card, RFE)', 'Employment & hiring',
  'College & university admission', 'Professional licensing (e.g., CSLB)',
  'Work authorization', 'Military recruitment',
];

const steps = [
  ['Choose Your Evaluation', 'Document-by-Document or Course-by-Course, at the turnaround you need.'],
  ['Fill in Information', 'Your purpose, contact details, and education history.'],
  ['Upload Your Documents', 'Drag and drop files on your status page.'],
];

// Historical homepage excerpts used by this standalone campaign.
const testimonials = [
  ['xiao h', 'The evaluation was excellent and completed in less than a week.'],
  ['Andrew Ryan', 'They gave me an honest projection of the timeline and proceeded to make sure I had the best chance to receive it - and I did!'],
  ['North American Economic Herald', 'Even when we needed revisions during the process, they handled everything professionally.'],
];

function CampaignHeader() {
  return <NavigationHeader shellClassName={styles.headerBar}>
    <span className={navigation.brand}>
      <Image src="/brand/aet-logo-header.svg" width={520} height={120}
        alt="American Education and Translation Services,CORP (AET)" loading="eager" />
    </span>
    <div className={styles.headerActions}>
      <a className={`${navigation.navLink} ${styles.phone}`} href={dial} aria-label={`Call our Irvine office at ${number}`}>
        <Phone size={18} aria-hidden="true" />{number}
      </a>
      <ApplyNowLink href={apply} />
    </div>
  </NavigationHeader>;
}

function Actions({ estimate = false }: { estimate?: boolean }) {
  return <div className={styles.actions}>
    <a className={styles.primary} href={apply}>Start Online Application</a>
    <ContactButton kind="phone">
      <a className={styles.secondary} href={dial}>
        <span>{estimate ? 'Free Estimate · ' : 'Call '}<span className={styles.number}>{number}</span></span>
      </a>
    </ContactButton>
  </div>;
}

function SampleReport({ rush }: { rush: string }) {
  return <aside className={styles.illustration} aria-label="Sample evaluation report">
    <div className={styles.report}>
      <div className={styles.reportTitle}>Evaluation Report <span>Sample</span></div>
      <dl>
        <dt>Foreign credential</dt>
        <dd>Bachelor’s degree, 4 years</dd>
        <dt>U.S. equivalency</dt>
        <dd>Bachelor’s degree from a regionally accredited U.S. institution</dd>
      </dl>
      <div className={styles.metrics}>
        <div>Credits<strong>U.S. semester</strong></div>
        <div>GPA<strong>4.0 scale</strong></div>
      </div>
      <div className={styles.rush}>Rush service<strong>{rush}</strong></div>
    </div>
  </aside>;
}

function Hero({ rush, standard }: { rush: string; standard: string }) {
  const benefits = [
    'Document-by-Document & Course-by-Course reports',
    `Standard ${standard} · 24‑hour & same‑day rush`,
    'Certified translation of your documents, in-house',
  ];
  return <section className={styles.hero} data-phone-placement="hero">
    <div className={`${styles.wrap} ${styles.heroGrid}`}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>Foreign Credential Evaluation</p>
        <h1>Credential Evaluation Services, From {startingPrice}</h1>
        <p className={styles.lead}>Apply online. Rush results in as little as {rush}.</p>
        <p className={styles.description}>Get your foreign degree, diploma, and transcripts evaluated for U.S. degree equivalency — for USCIS, employment, or college admission.</p>
        <ul>{benefits.map(text => <li key={text}><Check size={20} strokeWidth={4} aria-hidden="true" />{text}</li>)}</ul>
        <Actions estimate />
        <p className={styles.pre}>Not sure what you need? <a href={publicApplicationHref('en', 'pre-evaluation')}>Get a pre-evaluation for {formatMoney(TOTAL_CENTS / 100, 'en')}</a> and see your U.S. equivalency first.</p>
      </div>
      <SampleReport rush={rush} />
    </div>
  </section>;
}

function ReportTypes({ coursePrice }: { coursePrice: string }) {
  return <section className={`${styles.wrap} ${styles.types}`}>
    <aside className={styles.upload}>
      <h3>What You'll Upload</h3>
      <ol>
        <li>Degree certificate or diploma + certified English translation</li>
        <li>Transcript + certified English translation (for Course-by-Course)</li>
      </ol>
      <p><strong>Documents not in English?</strong> AET offers foreign credential evaluation and translation services under one roof — order both in the same application.</p>
      <p className={styles.tip}>Tip: confirm your employer, school, or agency accepts AET reports before you order.</p>
    </aside>
    <div>
      <h2>Types of Foreign Credential Evaluation</h2>
      <p>From a simple degree evaluation to a full foreign transcript evaluation with GPA, our international academic credential evaluators prepare the report your purpose calls for.</p>
      <h3>Document-by-Document Evaluation <span>· from {startingPrice}</span></h3>
      <p>U.S. degree equivalency only. A basic evaluation of your diploma that often satisfies employment and immigration requirements.</p>
      <h3>Course-by-Course Evaluation <span>· from {coursePrice}</span></h3>
      <p>Our most complete transcript evaluation: U.S. equivalency plus credits, grades, and GPA. Recommended for college admission, licensing, and USCIS RFEs.</p>
      <Actions />
    </div>
  </section>;
}

async function RateTable({ name, rates }: { name: string; rates: readonly Rate[] }) {
  const t = await getTranslations('pricing');
  return <table aria-label={`${name} evaluation prices`}>
    <thead><tr><th scope="col">{name}</th><th scope="col">{t('columns.price')}</th></tr></thead>
    <tbody>{rates.map(rate => <tr key={rate.id}>
      <th scope="row">{rate.turnaround?.kind === 'sameDay' ? 'Same day' : rate.turnaround && formatTurnaround(rate.turnaround, t)}{hasEvaluationCutoff(rate) && '*'}</th>
      <td>{formatPrice(rate.price, 'en', t)}</td>
    </tr>)}</tbody>
  </table>;
}

function StepsAndReviews() {
  return <>
    <section className={`${styles.wrap} ${styles.steps}`}>
      <h2>Apply Online in 3 Steps</h2>
      <CardRail className={styles.cards} label="Application steps">
        {steps.map(([heading, body], index) => <article key={heading} data-rail-card>
          <span>0{index + 1}</span><h3>{heading}</h3><p>{body}</p>
        </article>)}
      </CardRail>
      <a className={styles.primary} href={apply}>Start Online Application</a>
    </section>
    <section className={styles.reviews} id="reviews">
      <div className={styles.wrap}>
        <h2>What Our Clients Say</h2>
        <a className={styles.rating} href={organizationFacts.googleReviews}>
          <span aria-hidden="true">★</span> {organizationFacts.googleRating.toFixed(1)} on Google · Read reviews
        </a>
        <CardRail className={styles.cards} label="Client testimonials">
          {testimonials.map(([name, quote]) => <article key={name} data-rail-card>
            <h3>{name}</h3>
            <span role="img" aria-label="5 out of 5 stars">★★★★★</span>
            <blockquote>{quote}</blockquote>
          </article>)}
        </CardRail>
      </div>
    </section>
  </>;
}

function OfficeCard({ west = false }: { west?: boolean }) {
  const office = west ? irvine : getOffice('miami');
  const { streetAddress, addressLocality, addressRegion, postalCode } = office.postalAddress;
  const hours = officeHours(office, 'en').replace('Mon. – Fri.', 'Mon–Fri').replace(/([EP])ST$/, '$1T');
  return <article className={west ? styles.west : styles.east} data-phone-placement="office_card">
    <span>{west ? 'West' : 'East'} Coast</span>
    <h3>{west ? <>Los Angeles /<br /> Irvine, CA</> : 'Miami, FL — HQ'}</h3>
    <address>{streetAddress}<br />{addressLocality}, {addressRegion} {postalCode}</address>
    <p>{hours}</p>
    <a href={dial} aria-label={`Call our Irvine office at ${number}`}>{number}</a>
  </article>;
}

function Offices() {
  return <section className={`${styles.wrap} ${styles.offices}`}>
    <h2>Credential Evaluation Services Across the USA</h2>
    <p>Apply online from any state. Call our Irvine office for help.</p>
    <div className={styles.officeGrid}>
      <OfficeCard west />
      <img src="/ads/evaluation-us-map.svg" width="540" height="338" loading="lazy" alt="AET offices in Irvine, California and the Miami area, Florida" />
      <OfficeCard />
    </div>
  </section>;
}

function Questions({ standard, rush }: { standard: string; rush: string }) {
  const questions = [
    {
      id: 'credential-evaluation',
      question: 'What is a foreign credential evaluation?',
      answer: "It's a report that compares education, test scores, or professional experience earned outside the U.S. to its U.S. equivalent, for immigration, employment, or education.",
    },
    {
      id: 'report-type',
      question: 'Document-by-document or course-by-course: which do I need?',
      answer: 'Document-by-Document gives your U.S. degree equivalency and often works for jobs and immigration. Course-by-Course adds credits, grades, and GPA, which schools, licensing boards, and USCIS RFEs usually ask for.',
    },
    {
      id: 'turnaround',
      question: 'How long does a transcript evaluation take?',
      answer: `Standard Course-by-Course takes ${standard}. Rush options include ${rush}.`,
    },
    {
      id: 'certified-translation',
      question: 'Can you translate my diploma and transcripts too?',
      answer: 'Yes. AET provides certified translation from more than 100 languages, so you can order your translation and evaluation together.',
    },
  ];
  return <section id="faq" className={`${styles.wrap} ${styles.faq}`} aria-labelledby="faq-title">
    <h2 id="faq-title">Questions About Degree Evaluation</h2>
    <FaqAccordion items={questions} defaultOpen />
  </section>;
}

export default async function CredentialEvaluationLanding() {
  setRequestLocale('en');
  const t = await getTranslations('pricing');
  const turnaround = (rate: Rate) => formatTurnaround(rate.turnaround!, t);
  const rush = turnaround(documentEvaluation.find(rate => rate.id === 'nextDay')!);
  const courseRush = new Intl.ListFormat('en', { type: 'disjunction' })
    .format(courseEvaluation.slice(1).map(rate => turnaround(rate).toLowerCase()));
  const pdfPrice = formatPrice(evaluationReports.find(rate => rate.id === 'pdf')!.price, 'en', t);

  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <CampaignHeader />
    <main id="main-content" className={styles.page}>
      <Hero rush={rush} standard={turnaround(documentEvaluation[0])} />
      <div id="trust" className={`${styles.wrap} ${styles.trust}`}>
        <TrustBar reviewsHref="#reviews" />
        <InstitutionCarousel variant="compact" />
      </div>
      <section className={`${styles.wrap} ${styles.purposes}`}>
        <div>
          <h2>Evaluation of Educational Credentials for Every Purpose</h2>
          <p>Academic credentials earned outside the United States need a U.S. equivalency before agencies, employers, and schools can use them. Tell us your purpose and we’ll match the right report.</p>
        </div>
        <ul>{purposes.map(purpose => <li key={purpose}>{purpose}</li>)}</ul>
      </section>
      <ReportTypes coursePrice={formatPrice(courseEvaluation[0].price, 'en', t)} />
      <section className={`${styles.wrap} ${styles.pricing}`}>
        <div>
          <h2>Clear Prices. Fast Turnaround.</h2>
          <p>Pick your speed when you apply and pay online. PDF report delivery is {pdfPrice}. Processing fees apply.</p>
          <p>*For 24-hour and same-day service, payment and complete documents must arrive by the daily cutoff at the office handling your application.</p>
          <a className={styles.primary} href={apply}>Choose My Turnaround</a>
        </div>
        <RateTable name="Document-by-Document" rates={documentEvaluation} />
        <RateTable name="Course-by-Course" rates={courseEvaluation} />
      </section>
      <StepsAndReviews />
      <Offices />
      <Questions standard={turnaround(courseEvaluation[0])} rush={courseRush} />
      <section className={styles.closing}>
        <div className={styles.wrap}>
          <h2>Get Your U.S. Degree Equivalency Started Today</h2>
          <p>Evaluations from {startingPrice} · Results in as little as {rush}</p>
          <Actions />
        </div>
      </section>
    </main>
    <SiteFooter />
  </>;
}
