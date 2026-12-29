"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { renderContactReferences } from "@/lib/contact-html";
import { organizationFacts } from "@/lib/organization";
import applicationMethods from "@/content/application-methods.json";
import methodStyles from "./application-methods.module.css";
import navigationStyles from "./navigation.module.css";
import { GlassLens } from "./liquid-glass/glass-lens";
import { HomeAction } from "./ui/home-action";

import Image from "next/image";
import { CardRail } from "./card-rail";
import { BenefitCard } from "./benefit-card";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FileCheck2, Globe2, GraduationCap, ShieldCheck, SquarePen, Star } from "lucide-react";

function useFacts() {
  const t = useTranslations();
  return [
    { value: organizationFacts.yearsOfExperience, title: t("home.facts.experience"), text: t("home.facts.experienceText"), Icon: GraduationCap },
    { value: organizationFacts.languagePairs, title: t("home.facts.languages"), text: t("home.facts.languagesText"), Icon: Globe2 },
    { value: organizationFacts.ataMemberSince, title: t("home.facts.ata"), text: t("home.facts.ataText"), Icon: FileCheck2, href: organizationFacts.ataProfile },
    { value: organizationFacts.bbbRating, title: t("home.facts.bbb"), text: t("home.facts.bbbText"), Icon: ShieldCheck },
    { value: String(organizationFacts.googleRating), title: t("home.facts.reviews"), text: t("home.facts.reviewsText"), Icon: Star },
  ];
}

function getImpactScrollRange(section: HTMLElement) {
  const scene = section.querySelector<HTMLElement>(".impact-scene")!;
  const sectionRect = section.getBoundingClientRect();
  const stickyTop = parseFloat(getComputedStyle(scene).top) || 0;
  return {
    start: window.scrollY + sectionRect.top - stickyTop,
    distance: Math.max(1, sectionRect.height - scene.getBoundingClientRect().height),
  };
}

export function ImpactStory() {
  const t = useTranslations();
  const facts = useFacts();
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const rail = section.querySelector<HTMLElement>(".impact-orbit");
    const media = window.matchMedia("(min-width: 851px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const sync = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      let motionProgress = 0;
      if (media.matches) {
        const { start, distance } = getImpactScrollRange(section);
        const progress = Math.max(0, Math.min(1, (window.scrollY - start) / distance));
        // Give every fact a full interval, including the last one before unpinning.
        setActive(Math.min(facts.length - 1, Math.floor(progress * facts.length)));
        motionProgress = progress;
      } else {
        const passing = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)));
        const railProgress = rail && rail.scrollWidth > rail.clientWidth
          ? rail.scrollLeft / (rail.scrollWidth - rail.clientWidth) : 0;
        motionProgress = (passing + railProgress) / 2;
      }
      section.style.setProperty("--impact-progress", String(reducedMotion.matches ? 0 : motionProgress));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const configure = () => {
      setEnhanced(media.matches);
      section.dataset.motion = String(!reducedMotion.matches);
      schedule();
    };
    configure();
    media.addEventListener("change", configure);
    reducedMotion.addEventListener("change", configure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    rail?.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", configure);
      reducedMotion.removeEventListener("change", configure);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      rail?.removeEventListener("scroll", schedule);
    };
  }, []);
  const select = (index: number) => {
    setActive(index);
    if (enhanced && root.current) {
      const { start, distance } = getImpactScrollRange(root.current);
      window.scrollTo({ top: start + distance * (index + .5) / facts.length, behavior: "smooth" });
    }
  };
  return <section ref={root} className={`impact-story ${enhanced ? "is-enhanced" : ""}`} id="at-a-glance" aria-labelledby="impact-title" style={{ "--fact-count": facts.length } as CSSProperties}>
    <div className="impact-scene wrap">
      <div className="impact-bubbles" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => <span key={i} className={`impact-bubble bubble-${i + 1}`}><i /></span>)}
      </div>
      <div className="impact-intro">
        <span className="eyebrow">{t("home.facts.eyebrow")}</span>
        <h2 id="impact-title">{t("home.facts.title")}</h2>
        <p>{t("home.facts.text")}</p>
      </div>
      <CardRail className="impact-orbit" label={t("home.facts.label")}>
        {facts.map(({ value, title, text, Icon, href }, i) => <BenefitCard
          data-rail-card key={value} variant="story" value={value}
          title={href ? <a className="fact-link" href={href}>{title}</a> : title}
          className={`impact-fact ${value === organizationFacts.ataMemberSince ? "wide-figure" : ""} ${i === active ? "is-active" : ""}`}
          aria-hidden={enhanced ? i !== active : undefined}
          visual={Icon === Star ? <div className="fact-review-stars" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={24} fill="currentColor" strokeWidth={1.2} />)}</div> : <Icon className="fact-icon" size={54} strokeWidth={1.1} aria-hidden="true" />}
        ><p>{text}</p></BenefitCard>)}
        <div className="story-dots" aria-label={t("home.facts.highlights")}>{facts.map((fact, i) => <button key={fact.value} type="button" aria-label={t("home.facts.show", { title: fact.title })} aria-pressed={active === i} onClick={() => select(i)}><span /></button>)}</div>
      </CardRail>
    </div>
  </section>;
}

const onlineSteps = ["application", "evaluation", "purpose", "documents"] as const;

function StepVisual({ screen, image, alt }: { screen: string; image: string; alt: string }) {
  return <>
    <div className="journey-screen-label">{screen}</div>
    <div className="journey-screen"><Image src={image} alt={alt} fill sizes="(max-width: 850px) 90vw, (max-width: 1280px) 48vw, 600px" /></div>
  </>;
}

export function ProcessStory({ applicationHref, id = "process", variant = "home" }: { applicationHref: string; id?: string; variant?: "home" | "embedded" }) {
  const titleId = id === "process" ? "journey-title" : `${id}-title`;
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const email = applicationMethods[locale];
  const isHome = variant === "home";
  const homeApply = isHome ? (
    <HomeAction className={`${navigationStyles.application} journey-apply-now`} href={applicationHref}>
      {t("navigation.apply")}
    </HomeAction>
  ) : null;
  const [method, setMethod] = useState<"online" | "email">("online");
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const methodTabs = useRef<(HTMLButtonElement | null)[]>([]);
  const steps = onlineSteps.map(step => ({
    label: t(`home.process.${step}Label`),
    title: t(`home.process.${step}Title`),
    text: t(`home.process.${step}Text`),
    caption: t(`home.process.${step}Caption`),
    screen: t(step === "documents" ? "home.process.statusScreen" : "home.process.screen"),
    image: `/images/application/${locale}/${step}.png`,
    alt: t(`home.process.${step}Alt`),
  }));
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => {
    if (!ready || window.location.hash !== `#${id}`) return;
    // Align after hydration expands the preceding scroll story.
    const frame = requestAnimationFrame(() => root.current?.scrollIntoView({ behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [ready, id]);
  useEffect(() => {
    if (variant === "embedded" || method !== "online") return;
    const media = window.matchMedia("(min-width: 851px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)");
    const cards = Array.from(root.current?.querySelectorAll<HTMLElement>(".journey-stage") ?? []);
    let frame = 0;
    const sync = () => {
      frame = 0;
      if (!media.matches) return;
      const middle = window.innerHeight * .55;
      let closest = 0;
      let distance = Infinity;
      cards.forEach((card, i) => { const rect = card.getBoundingClientRect(); const next = Math.abs(rect.top + rect.height / 2 - middle); if (next < distance) { closest = i; distance = next; } });
      setActive(closest);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const configure = () => { setEnhanced(media.matches); schedule(); };
    configure();
    media.addEventListener("change", configure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { media.removeEventListener("change", configure); cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [variant, method]);
  return <section ref={root} className={`journey-story ${enhanced && method === "online" ? "is-enhanced" : ""}`} id={id} data-variant={variant} aria-labelledby={titleId}>
    <div className="wrap">
      <div className="journey-heading">
        <span className="eyebrow">{variant === "embedded" && "02 / "}{t("home.process.eyebrow")}</span>
        <h2 id={titleId}>{t("home.process.methodsTitle")}</h2>
        {ready && <div role="tablist" aria-label={t("home.process.methodsLabel")} className={methodStyles.tabs}
          data-glass-host={isHome ? "" : undefined}>
          {isHome && <GlassLens value={method} />}
          {(["online", "email"] as const).map((value, index) => <button
            key={value} type="button" role="tab" id={`${id}-${value}-tab`}
            aria-controls={`${id}-${value}-panel`} aria-selected={method === value}
            tabIndex={method === value ? 0 : -1}
            ref={node => { methodTabs.current[index] = node; }}
            onClick={() => setMethod(value)}
            onKeyDown={event => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index;
              setMethod(next === 0 ? "online" : "email");
              methodTabs.current[next]?.focus();
            }}
          >
            {isHome && method === value && <span aria-hidden="true" data-glass-highlight="" />}
            <span>{t(`home.process.${value}`)}</span>
          </button>)}
        </div>}
      </div>
      <div id={`${id}-online-panel`} role={ready ? "tabpanel" : undefined}
        aria-labelledby={ready ? `${id}-online-tab` : undefined} tabIndex={ready ? 0 : undefined}
        hidden={ready && method !== "online"} className={`${methodStyles.panel} journey-online`}>
        <div className="journey-heading">
          <div>
            <h3 className={methodStyles.methodTitle}>{t("home.process.title")}</h3>
            <p>{t("home.process.text")}</p>
          </div>
          {homeApply ?? <a className="button journey-apply" href={applicationHref}>
            <SquarePen size={24} aria-hidden="true" />{t("home.process.action")}
          </a>}
        </div>
        <div className="journey-layout">
          <div className="journey-media">
            {steps.map((step, i) => <div key={step.image} className={`journey-photo ${i === active ? "is-active" : ""}`} aria-hidden={i !== active}>
              <StepVisual {...step} /><div className="journey-caption"><span>0{i + 1}</span>{step.caption}</div>
            </div>)}
            <div className="journey-progress" aria-hidden="true">{steps.map((step, i) => <span key={step.image} className={i <= active ? "is-active" : ""} />)}</div>
          </div>
          <CardRail className="journey-stages" label={t("home.process.title")}>{steps.map((step, i) => <article data-rail-card key={step.image} className={`journey-stage ${i === active ? "is-active" : ""}`}>
            <div className="journey-mobile-image"><StepVisual {...step} /></div>
            <div className="journey-card"><span className="journey-number">0{i + 1}</span><div>
              <span className="eyebrow">{step.label}</span><h3>{step.title}</h3><p>{step.text}</p>
              {i === steps.length - 1 && (homeApply ?? <a className="text-link" href={applicationHref}>{t("home.process.action")}</a>)}
            </div></div>
          </article>)}</CardRail>
        </div>
        <p className={methodStyles.acceptance}>{email.acceptanceNote}</p>
      </div>
      <div id={`${id}-email-panel`} role={ready ? "tabpanel" : undefined}
        aria-labelledby={ready ? `${id}-email-tab` : undefined} tabIndex={ready ? 0 : undefined}
        hidden={ready && method !== "email"} className={`${methodStyles.panel} journey-email`}>
        <h3 className={methodStyles.methodTitle}>{email.title}</h3>
        {/* Checked-in, sanitized legacy instructions; never runtime user HTML. */}
        <div className={methodStyles.email} dangerouslySetInnerHTML={{ __html: renderContactReferences(email.html, locale) }} />
      </div>
    </div>
  </section>;
}
