import { publicApplicationHref } from '@/lib/public-application';
import { graph, organizationSchema } from '@/lib/structured-data';
import { StructuredData } from '@/components/structured-data';
import { pageMetadata } from '@/lib/seo';
import { documentEvaluationStandard, evaluationAdditionalDegree } from "@/lib/pricing";
import { formatMoney } from "@/lib/pricing-format";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getPathname } from "@/i18n/navigation";
import Image from "next/image";
import { ApplyNowLink, HomeAction } from "@/components/ui/home-action";
import { FaqAccordion } from "@/components/faq-accordion";
import { ContactUsLink } from "@/components/ui/contact-us-link";
import { OfficeMap } from "@/components/offices/office-map";
import { contactContent } from "@/lib/contact-content";
import { officeContent } from "@/lib/office-content";
import { TestimonialCarousel } from "@/components/testimonial-carousel";
import { getTestimonials } from "@/lib/testimonials";
import { SiteFooter } from "@/components/site-footer";
import { CardRail } from "@/components/card-rail";
import { InstitutionCarousel } from "@/components/institution-carousel";
import { ImpactStory, ProcessStory } from "@/components/scroll-stories";
import {
  GraduationCap,
  Languages,
  ArrowRight,
  SquarePen,
  CircleCheck,
} from "lucide-react";
import { Navigation, RevealObserver } from "@/components/navigation";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'metadata' });
  return pageMetadata({
    path: '/', locale, title: t('title'), description: t('description'),
    openGraphDescription: t('ogDescription'),
  });
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const contact = contactContent[locale];
  const { quote } = officeContent[locale];
  const evaluationEmphasis = { strong: (text: React.ReactNode) => <strong>{text}</strong> };
  const application = publicApplicationHref(locale, 'evaluation');
  const withApplication = (answer: string) => (
    <div className="faq-application">
      <p>{answer}</p>
      <ApplyNowLink href={application} />
    </div>
  );
  const evaluationPath = getPathname({ locale, href: "/evaluation" });
  const evaluations = [
    { title: t("home.services.document"), text: t("home.services.documentText"), href: evaluationPath + "#document-by-document" },
    { title: t("home.services.course"), text: t("home.services.courseText"), href: evaluationPath + "#course-by-course" },
    { title: t("navigation.expert"), text: t("home.services.expertText"), href: getPathname({ locale, href: "/expert-opinion-letters" }) },
  ];
  const services = [
    { title: t("navigation.certified"), text: t("home.services.certifiedText"), href: "/certified-translation" },
    { title: t("navigation.interpretation"), text: t("home.services.interpretationText"), href: "/interpretation" },
    { title: t("navigation.technical"), text: t("home.services.technicalText"), href: "/technical-translation" },
  ];
  const faqs = [
    { id: "report-type", question: t("home.faq.q1"), answer: t("home.faq.a1") },
    {
      id: "turnaround",
      question: t("home.faq.q2"),
      answer: t("home.faq.a2", { days: documentEvaluationStandard.businessDays }),
    },
    { id: "online-application", question: t("home.faq.q3"), answer: withApplication(t("home.faq.a3")) },
    {
      id: "evaluation-cost",
      question: t("home.faq.costQuestion"),
      answer: withApplication(t("home.faq.costAnswer", {
        days: documentEvaluationStandard.businessDays,
        price: formatMoney(documentEvaluationStandard.price, locale),
        additional: formatMoney(evaluationAdditionalDegree.document, locale),
      })),
    },
    {
      id: "uscis-acceptance",
      question: t("home.faq.uscisQuestion"),
      answer: withApplication(t("home.faq.uscisAnswer")),
    },
    { id: "languages", question: t("home.faq.q4"), answer: t("home.faq.a4") },
  ];

  return (
    <>
    <StructuredData data={graph([organizationSchema()])} />
      <a className="skip-link" href="#main-content">{t("home.skip")} </a>
      <Navigation />
      <RevealObserver />
      <main id="main-content">
        <div className="hero-band">
        <section className="hero wrap">
          <div className="hero-copy">
            <div className="hero-rating">
              <Image src="/images/bbb-hero-transparent.png" alt={t("home.hero.bbb")} width={2172} height={724} sizes="146px" />
            </div>
            <h1>
              {locale === "zh" ? <>
                <span>{t("home.hero.line1")}</span>
                <span>{t("home.hero.line2")}{t("home.hero.line3")}</span>
              </> : <>
                <span>{t("home.hero.line1")}</span>{" "}
                <span>{t("home.hero.line2")}</span>{" "}
                <span>{t("home.hero.line3")}</span>
              </>}
            </h1>
            <p className="hero-description">
              {t("home.hero.text")}
              <strong className="hero-price">{t("home.hero.price", {
                price: formatMoney(documentEvaluationStandard.price, locale),
                days: documentEvaluationStandard.businessDays,
              })}</strong>
              <span className="hero-reply">{t("home.hero.emailReply")}</span>
            </p>
            <div className="hero-buttons">
              <HomeAction className="button primary hero-apply" href={application}>
                <SquarePen size={19} aria-hidden="true" /><span>{t("home.hero.apply")}</span>
              </HomeAction>
              <ContactUsLink>{t("home.hero.contact")}</ContactUsLink>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-image">
              <Image
                src="/images/hero.webp"
                alt={t("home.hero.image")}
                fill
                sizes="(max-width: 760px) max(100vw, 1100px), max(60vw, 1210px)"
                loading="eager"
              />
            </div>
          </div>
        </section>
        </div>
        <InstitutionCarousel variant="logos" />
        <section className="section wrap" id="services">
          <div className="section-heading" data-reveal>
            <div>
              <span className="eyebrow">{t("home.services.eyebrow")}</span>
              <h2>{t("home.services.title")} </h2>
            </div>
            <p>{t("home.services.intro")} </p>
          </div>
          <div className="services-grid" data-reveal>
            <div className="featured-service">
              <h3 className="service-heading">
                <GraduationCap size={30} aria-hidden="true" />
                {t("home.services.types")}
              </h3>
              <div className="evaluation-types">
                {evaluations.map((item) => (
                  <a key={item.href} href={item.href}>
                    <h4>{item.title}<ArrowRight size={20} aria-hidden="true" /></h4>
                    <p>{item.text}</p>
                  </a>
                ))}
              </div>
            </div>
            <div className="other-services">
              <h3 className="service-heading">
                <Languages size={30} aria-hidden="true" />
                {t("home.services.other")}
              </h3>
              <CardRail className="service-list" label={t("home.services.otherLabel")}>
                {services.map((s) => (
                  <a
                    href={getPathname({ locale, href: s.href })}
                    className="service-row"
                    key={s.href}
                    data-rail-card
                  >
                    <h4>{s.title}<ArrowRight size={20} aria-hidden="true" /></h4>
                    <p>{s.text}</p>
                  </a>
                ))}
              </CardRail>
            </div>
          </div>
        </section>
        <ImpactStory />
        <ProcessStory applicationHref={application} />
        <section className="section wrap" id="pre-evaluation" aria-labelledby="pre-evaluation-title">
          <div className="preview-panel" data-reveal>
            <div className="preview-photo">
              <Image
                src="/images/graduates.jpg"
                alt={t("home.preEvaluation.image")}
                fill
                unoptimized
              />
            </div>
            <div className="preview-copy">
              <span className="eyebrow">{t("home.preEvaluation.eyebrow")}</span>
              <h2 id="pre-evaluation-title">{t("home.preEvaluation.title")} </h2>
              <h3 className="preview-question">{t("home.preEvaluation.question")} </h3>
              <p>{t("home.preEvaluation.intro")}</p>
              <div className="preview-provisions">
                <h3>{t("home.preEvaluation.provide")}</h3>
                <ul>
                  <li><CircleCheck size={22} aria-hidden="true" /><span><strong>{t("home.preEvaluation.turnaround")}</strong> {t("home.preEvaluation.turnaroundText", { hours: 24 })}</span></li>
                  <li>
                    <CircleCheck size={22} aria-hidden="true" />
                    <span>
                      <strong>{t("home.preEvaluation.fee")}</strong>{" "}
                      {t.rich("home.preEvaluation.feeText", evaluationEmphasis)}
                    </span>
                  </li>
                  <li>
                    <CircleCheck size={22} aria-hidden="true" />
                    <span>
                      <strong>{t("home.preEvaluation.guidance")}</strong>{" "}
                      {t.rich("home.preEvaluation.guidanceText", evaluationEmphasis)}
                    </span>
                  </li>
                </ul>
              </div>
              <HomeAction href={publicApplicationHref(locale, 'pre-evaluation')} className="button preview-action">
                {t("home.preEvaluation.action")}
              </HomeAction>
            </div>
          </div>
        </section>
        <section className="faq-section wrap" id="questions" aria-labelledby="questions-title">
          <div data-reveal>
            <span className="eyebrow">{t("home.faq.eyebrow")}</span>
            <h2 id="questions-title">{t("home.faq.title")}</h2>
            <ContactUsLink />
          </div>
          <div className="faq-list" data-reveal>
            <FaqAccordion items={faqs} />
          </div>
        </section>
        <section className="section wrap home-offices" id="offices" aria-labelledby="offices-title" data-glass-isolate="">
          <div className="section-heading" data-call-clearance="">
            <div>
              <span className="eyebrow">{t("home.contact")}</span>
              <h2 id="offices-title">{contact.sections.offices}</h2>
            </div>
          </div>
          <OfficeMap variant="compact" idPrefix="offices" content={contact} locale={locale}
            action={{ label: quote, subject: quote }} />
        </section>
        <TestimonialCarousel id="stories" reviews={getTestimonials(locale, "mixed")} />
      </main>
      <SiteFooter />
    </>
  );
}
