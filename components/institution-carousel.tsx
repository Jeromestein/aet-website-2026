"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { getPathname } from "@/i18n/navigation";

import Image from "next/image";
import { useEffect, useState } from "react";

import { homeInstitutions, type Institution } from "@/lib/institutions";
import { ApplyNowLink } from "./ui/home-action";
import styles from "./institution-carousel.module.css";

type Props = { id?: string; title?: string; institutions?: Institution[] } & (
  | { variant: "embedded"; applicationHref: string }
  | { variant?: "home" | "compact" | "logos" }
);

export function InstitutionCarousel(props: Props) {
  const { id = "institutions", title, institutions = homeInstitutions, variant = "home" } = props;
  const midpoint = Math.ceil(institutions.length / 2);
  const logosOnly = variant === "logos";
  const compact = variant === "compact" || logosOnly;
  const Row = logosOnly ? "a" : "div";
  const rows = compact ? [institutions] : [institutions.slice(0, midpoint), institutions.slice(midpoint)];
  const embedded = props.variant === "embedded";
  const layout = compact ? styles.compact : embedded ? styles.embedded : "";
  const logoSizes = compact ? "(max-width: 600px) 134px, 158px" : "(max-width: 600px) 148px, 200px";
  const emblemSizes = compact ? "(max-width: 600px) 50px, 58px" : "(max-width: 600px) 64px, 80px";
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);

  return (
    <section id={id} className={`${styles.section} ${layout}`} aria-labelledby={`${id}-title`} data-ready={ready}>
      <div hidden={logosOnly} className={logosOnly ? undefined : `wrap ${styles.heading}`}>
        {variant === "home" && <span className="eyebrow">{t("home.institutions.eyebrow")}</span>}
        <h2 id={`${id}-title`}>{title ?? t("home.institutions.title")}</h2>
        {variant === "home" && <p>{t("home.institutions.text")}</p>}
      </div>
      <div className={styles.carousel} role="group" aria-label={compact ? undefined : t("home.institutions.logos")}
        aria-labelledby={compact ? `${id}-title` : undefined} aria-roledescription={t("controls.carousel")}>
        {rows.map((row, rowIndex) => (
          <Row className={styles.row} key={rowIndex} tabIndex={0} role={logosOnly ? undefined : "group"}
            href={logosOnly ? getPathname({ locale, href: "/evaluation" }) : undefined}
            aria-label={logosOnly ? t("home.services.learn") : t("home.institutions.row", { number: rowIndex + 1 })}>
            <div className={styles.track}>
              {[false, true].map((duplicate) => (
                <ul className={`${styles.group} ${duplicate ? styles.duplicate : ""}`} key={String(duplicate)} aria-hidden={duplicate || undefined}>
                  {row.map((institution) => (
                    <li className={styles.card} key={institution.name} title={institution.name}>
                      <div className={styles.logo} data-format={institution.format}>
                        <Image src={institution.src} alt={duplicate ? "" : institution.name} fill sizes={institution.format === "emblem" ? emblemSizes : logoSizes} />
                      </div>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </Row>
        ))}
      </div>
      {!compact && <div className={`wrap ${styles.footer}`}>
        {embedded ? <ApplyNowLink href={props.applicationHref} /> : <p>{t("home.institutions.closing")}{" "}
          <a className="text-link" href={getPathname({ locale, href: '/institutions' })}>{t("home.institutions.explore")} </a>
        </p>}
      </div>}
    </section>
  );
}
