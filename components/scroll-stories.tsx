"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { contactContent } from "@/lib/contact-content";
import { OfficeMap } from "./offices/office-map";
import { organizationFacts } from "@/lib/organization";
import applicationMethods from "@/content/application-methods.json";
import { onlineSteps } from "./application-screenshots";
import methodStyles from "./application-methods.module.css";
import { GlassLayer } from "./liquid-glass/glass-layer";
import { GlassLens } from "./liquid-glass/glass-lens";
import { ApplyNowLink } from "./ui/home-action";

import Image, { type StaticImageData } from "next/image";
import { CardRail } from "./card-rail";
import { BenefitCard } from "./benefit-card";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FileCheck2, FileText, Globe2, GraduationCap, ShieldCheck, Star } from "lucide-react";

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

const factOptics = {
  bendMode: "radial", refraction: 0.6, bendDepth: 0.45, bendCurve: 5,
  light: 0.65, saturation: 1.18, shadow: 0,
} as const;

export function ImpactStory() {
  const t = useTranslations();
  const facts = useFacts();
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const media = window.matchMedia("(min-width: 851px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    const sync = () => {
      frame = 0;
      if (!media.matches) return;
      const { start, distance } = getImpactScrollRange(section);
      const progress = Math.max(0, Math.min(1, (window.scrollY - start) / distance));
      // Give every fact a full interval, including the last one before unpinning.
      setActive(Math.min(facts.length - 1, Math.floor(progress * facts.length)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const configure = () => {
      setEnhanced(media.matches);
      schedule();
    };
    configure();
    media.addEventListener("change", configure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", configure);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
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
          visual={<>
            <span className="impact-glass" aria-hidden="true" data-glass-host="">
              <GlassLayer surface="liquid" tint={0.16} blur={6} optics={factOptics}
                except=".impact-orbit" trigger=".impact-fact"
                swell={false} pull={false} disabled={enhanced && i !== active} />
            </span>
            {Icon === Star ? <div className="fact-review-stars" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={24} fill="currentColor" strokeWidth={1.2} />)}</div> : <Icon className="fact-icon" size={54} strokeWidth={1.1} aria-hidden="true" />}
          </>}
        ><p>{text}</p></BenefitCard>)}
        <div className="story-dots" aria-label={t("home.facts.highlights")}>{facts.map((fact, i) => <button key={fact.value} type="button" aria-label={t("home.facts.show", { title: fact.title })} aria-pressed={active === i} onClick={() => select(i)}><span /></button>)}</div>
      </CardRail>
    </div>
  </section>;
}

// Lazy images use the rendered width. Older browsers need separate estimates
// for the full homepage and the narrower column beside the evaluation menu.
const screenshotSizes = {
  home: "auto, (max-width: 760px) 80vw, (max-width: 1392px) 42vw, 580px",
  embedded: "auto, (max-width: 760px) 76vw, (max-width: 1000px) 40vw, (max-width: 1392px) 30vw, 420px",
};

function StepVisual({ screen, image, alt, sizes }: { screen: string; image: StaticImageData; alt: string; sizes: string }) {
  return <>
    <div className="journey-screen-label">{screen}</div>
    {/* The glass snapshot would fetch the largest fallback before currentSrc is ready. */}
    <div className="journey-screen" data-glass-skip="">
      <Image src={image} alt={alt} fill loading="lazy" sizes={sizes} />
    </div>
  </>;
}

export function ProcessStory({ applicationHref, id = "process", variant = "home" }: { applicationHref: string; id?: string; variant?: "home" | "embedded" }) {
  const titleId = id === "process" ? "journey-title" : `${id}-title`;
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const email = applicationMethods[locale];
  const officePrefix = `${id}-office`;
  const applyNow = <ApplyNowLink className="journey-apply-now" href={applicationHref} />;
  const [method, setMethod] = useState<"online" | "email">("online");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    function showLinkedOffice() {
      if (window.location.hash.startsWith(`#${officePrefix}-`)) setMethod("email");
    }
    showLinkedOffice();
    setReady(true);
    window.addEventListener("hashchange", showLinkedOffice);
    return () => window.removeEventListener("hashchange", showLinkedOffice);
  }, [officePrefix]);
  const methodTabs = useRef<(HTMLButtonElement | null)[]>([]);
  const steps = onlineSteps.map(({ id: step, ...images }) => ({
    id: step,
    label: t(`home.process.${step}Label`),
    title: t(`home.process.${step}Title`),
    text: t(`home.process.${step}Text`),
    caption: t(`home.process.${step}Caption`),
    screen: t(step === "documents" ? "home.process.statusScreen" : "home.process.screen"),
    image: images[locale],
    sizes: screenshotSizes[variant],
    alt: t(`home.process.${step}Alt`),
  }));
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => {
    const { hash } = window.location;
    if (!ready || !root.current || !hash) return;
    // The enhanced guide changes the height above later sections on initial load.
    const target = hash === `#${id}` ? root.current
      : variant === "embedded" ? root.current.closest("main")?.querySelector("section:target, details:target, #blog:target, #shipping:target")
      : document.getElementById(hash.slice(1))?.closest("#offices");
    if (!target) return;
    const frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [ready, id, variant]);
  useEffect(() => {
    if (method !== "online") return;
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
  }, [method]);
  return <section ref={root} className={`journey-story ${enhanced && method === "online" ? "is-enhanced" : ""}`} id={id} data-variant={variant} aria-labelledby={titleId}>
    <div className="wrap">
      <div className="journey-heading">
        <span className="eyebrow">{t("home.process.eyebrow")}</span>
        <h2 id={titleId}>{t("home.process.methodsTitle")}</h2>
        {ready && <div role="tablist" aria-label={t("home.process.methodsLabel")} className={methodStyles.tabs} data-glass-host="">
          <GlassLens value={method} />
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
            {method === value && <span aria-hidden="true" data-glass-highlight="" />}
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
          {applyNow}
        </div>
        <div className="journey-layout">
          <div className="journey-media">
            {steps.map((step, i) => <div key={step.id} className={`journey-photo ${i === active ? "is-active" : ""}`} aria-hidden={i !== active}>
              <StepVisual {...step} /><div className="journey-caption"><span>0{i + 1}</span>{step.caption}</div>
            </div>)}
            <div className="journey-progress" aria-hidden="true">
              {steps.map((step, i) => <span key={step.id} className={i === active ? "is-active" : ""} />)}
            </div>
          </div>
          <CardRail className="journey-stages" label={t("home.process.title")}>{steps.map((step, i) => <article data-rail-card key={step.id} className={`journey-stage ${i === active ? "is-active" : ""}`}>
            <div className="journey-mobile-image"><StepVisual {...step} /></div>
            <div className="journey-card">
              <span className={methodStyles.stepGlass} data-glass-host="" aria-hidden="true">
                <GlassLayer surface="liquid" tint={0.88} blur={12} swell={false} pull={false}
                  optics={{ tintColor: "#f1f8ff", frame: true, light: 0.4, refraction: 0.3 }} />
              </span>
              <span className="journey-number">0{i + 1}</span><div>
              <span className="eyebrow">{step.label}</span><h3>{step.title}</h3><p>{step.text}</p>
              {i === steps.length - 1 && applyNow}
            </div></div>
          </article>)}</CardRail>
        </div>
        <p className={methodStyles.acceptance}>{email.acceptanceNote}</p>
      </div>
      <div id={`${id}-email-panel`} role={ready ? "tabpanel" : undefined}
        aria-labelledby={ready ? `${id}-email-tab` : undefined} tabIndex={ready ? 0 : undefined}
        hidden={ready && method !== "email"} className={`${methodStyles.panel} journey-email`}>
        <div className={methodStyles.email} data-call-clearance="">
          <h3 className={methodStyles.methodTitle}>{email.title}</h3>
          <ol>
            <li>{email.choose}<small>{email.acceptanceNote}</small></li>
            <li><a href="/down/applicationform.pdf" target="_blank" rel="noopener noreferrer">
              <FileText size={18} aria-hidden="true" />{email.form}
            </a></li>
            <li>{email.send}</li>
          </ol>
        </div>
        <div className={methodStyles.offices}>
          <OfficeMap variant="compact" idPrefix={officePrefix} content={contactContent[locale]} locale={locale}
            action={{ label: email.action, subject: email.subject, service: "evaluation" }} />
        </div>
      </div>
    </div>
  </section>;
}
