"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { organizationFacts } from "@/lib/organization";
import { GlassCard } from "./liquid-glass/glass-card";
import { RailControls } from "./rail-controls";
import reviews from "./testimonials.json";
import styles from "./testimonial-carousel.module.css";

type Props = { id: string; variant?: "home" | "embedded"; title?: string };

const cardOptics = { frame: true, light: 0.45, refraction: 0.45, saturation: 1 };

export function TestimonialCarousel({ id, variant = "home", title }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const section = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const railId = `${id}-rail`;
  const embedded = variant === "embedded";

  useEffect(() => {
    if (window.location.hash !== `#${id}`) return;
    // Earlier sections change height when their tabs and scroll effects initialize.
    const frame = requestAnimationFrame(() => section.current?.scrollIntoView({ behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [id, locale]);

  return (
    <section
      ref={section}
      className={embedded ? styles.embedded : `${styles.section} section wrap`}
      id={id}
      aria-labelledby={`${id}-title`}
      aria-roledescription={t("controls.carousel")}
    >
      <div className={styles.heading}>
        <div>
          {!embedded && <span className="eyebrow">{t("home.testimonials.eyebrow")}</span>}
          <h2 id={`${id}-title`}>{title ?? t("home.testimonials.title")}</h2>
        </div>
        <div className={styles.googleSummary}>
          <img className={styles.googleWordmark} src="/images/testimonials/google-wordmark.png" width={544} height={184} alt="" loading="lazy" />
          <div className={styles.googleRating}>
            <span className={styles.googleLabel}>{t("home.testimonials.google")}</span>
            <div className={styles.ratingScore} aria-label={t("home.testimonials.rating")}>
              <strong aria-hidden="true">{organizationFacts.googleRating.toFixed(1)}</strong>
              <span className={styles.ratingStars} aria-hidden="true">★★★★★</span>
            </div>
            <a href={organizationFacts.googleReviews} target="_blank" rel="noopener noreferrer" aria-label={t("home.testimonials.moreLabel")}>
              {t("home.testimonials.more")}
            </a>
          </div>
        </div>
      </div>
      <RailControls
        variant="testimonials"
        rail={rail}
        railId={railId}
        className={styles.controls}
        previousLabel={t("home.testimonials.previous")}
        nextLabel={t("home.testimonials.next")}
      />
      <div ref={rail} className={styles.rail} id={railId} role="region" aria-label={t("home.testimonials.label")} tabIndex={0}>
        {reviews.map((review, index) => (
          <article data-rail-card className={styles.slide} key={review.name} aria-label={t("home.testimonials.position", { index: index + 1, total: reviews.length, name: review.name })}>
            <GlassCard className={styles.card} surface="liquid" tint={0} blur={8} optics={cardOptics}>
              <div className={styles.person}>
                <img src={review.image} width={48} height={48} alt="" loading="lazy" />
                <div>
                  <h3>{review.name}</h3>
                  <span className={styles.stars} role="img" aria-label={t("home.testimonials.stars")}>★★★★★</span>
                </div>
              </div>
              <blockquote cite={review.reviewUrl}><p>{t(`home.testimonials.reviews.${index}`)}</p></blockquote>
              {(review.reviewUrl || locale !== "en") && (
                <p className={styles.reviewNote}>
                  {review.reviewUrl ? t("home.testimonials.excerpt") : t("home.testimonials.translated")}
                </p>
              )}
            </GlassCard>
          </article>
        ))}
      </div>
    </section>
  );
}
