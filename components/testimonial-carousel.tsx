"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import { organizationFacts } from "@/lib/organization";
import { RailControls } from "./rail-controls";
import reviews from "./testimonials.json";
import styles from "./testimonial-carousel.module.css";

export function TestimonialCarousel() {
  const t = useTranslations();
  const locale = useLocale();
  const rail = useRef<HTMLDivElement>(null);

  return (
    <section className={`${styles.section} section wrap`} id="stories" aria-labelledby="testimonials-title" aria-roledescription={t("controls.carousel")}>
      <div className={styles.heading}>
        <div>
          <span className="eyebrow">{t("home.testimonials.eyebrow")}</span>
          <h2 id="testimonials-title">{t("home.testimonials.title")}</h2>
        </div>
        <div className={styles.googleRating}>
          <span className={styles.googleLabel}>{t("home.testimonials.google")}</span>
          <div className={styles.ratingScore} aria-label={t("home.testimonials.rating")}>
            <strong aria-hidden="true">{organizationFacts.googleRating.toFixed(1)}</strong>
            <span className={styles.ratingStars} aria-hidden="true">★★★★★</span>
          </div>
          <a href={organizationFacts.googleReviews} target="_blank" rel="noopener noreferrer" aria-label={t("home.testimonials.moreLabel")}>{t("home.testimonials.more")}
          </a>
        </div>
      </div>
      <RailControls
        variant="testimonials"
        rail={rail}
        railId="testimonial-rail"
        className={styles.controls}
        previousLabel={t("home.testimonials.previous")}
        nextLabel={t("home.testimonials.next")}
      />
      <div ref={rail} className={styles.rail} id="testimonial-rail" role="region" aria-label={t("home.testimonials.label")} tabIndex={0}>
        {reviews.map((review, index) => (
          <article data-rail-card className={styles.card} key={review.name} aria-label={t("home.testimonials.position", { index: index + 1, total: reviews.length, name: review.name })}>
            <div className={styles.person}>
              <img src={review.image} width={48} height={48} alt="" loading="lazy" />
              <div>
                <h3>{review.name}</h3>
                <span className={styles.stars} role="img" aria-label={t("home.testimonials.stars")}>★★★★★</span>
              </div>
            </div>
            <blockquote><p>{t(`home.testimonials.reviews.${index}`)}</p></blockquote>
            {locale !== "en" && <p className={styles.translationNote}>{t("home.testimonials.translated")}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
