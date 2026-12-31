import { CreditCard, GraduationCap, MessageCircle } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { contactPath, featuredOffices, getOffice, officePath, phoneHref } from "@/lib/contact";
import { socialLinks } from "@/lib/organization";
import { avaEnabled } from "@/lib/ava-config";
import { FloatingCall } from "./floating-call";
import { SocialIcon } from "./social-icon";
import styles from "./site-footer.module.css";

const irvinePhone = getOffice("la").phones[0];
const bostonPhone = getOffice("boston").phones[0];

export function SiteFooter({ paymentAnchor }: { paymentAnchor?: `#${string}` }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const path = (href: string) => getPathname({ locale, href });
  const groups = [
    {
      title: t("footer.more"),
      links: [
        [t("navigation.certified"), path("/certified-translation")],
        [t("navigation.interpretation"), path("/interpretation")],
        [t("navigation.visa"), path("/visa-service")],
      ],
    },
    {
      title: t("footer.popular"),
      links: [
        [t("pricing.title"), path("/pricing")],
        [t("footer.about"), path("/about")],
        [t("footer.career"), path("/career")],
      ],
    },
    {
      title: t("footer.office"),
      links: featuredOffices.map(office => [t(`footer.${office.footerKey}`), officePath(locale, office)]),
    },
  ];
  const [services, popular, offices] = groups;
  const linkList = (group: typeof groups[number]) => (
    <ul>{group.links.map(([label, href]) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
  );

  return (
    <footer className={styles.footer} id="site-footer">
      <div className="wrap">
        <div className={styles.main}>
          <div className={styles.brand}>
            <a href={path("/")} className={styles.logo} aria-label={t("navigation.homeLabel")}>
              <Image src="/brand/aet-logo-footer.svg" alt="American Education and Translation Services,CORP (AET)" width={520} height={120} />
            </a>
            <nav className={styles.social} aria-label={t("footer.socialLabel")}>
              {socialLinks.map(([label, href]) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" title={label}
                  aria-label={t("footer.newTab", { name: label === "Google" || label === "Yelp" ? t("footer.reviewLink", { name: label }) : label })}>
                  <SocialIcon name={label} />
                </a>
              ))}
            </nav>
          </div>
          <nav className={styles.links} aria-label={t("footer.label")}>
            <div>
              <h2>{t("footer.top")}</h2>
              <a className={styles.featured} href={path("/evaluation")}>
                <GraduationCap size={22} aria-hidden="true" />
                <span className={styles.full}>{t("home.services.title")}</span>
                <span className={styles.short}>{t("navigation.evaluation")}</span>
              </a>
              <h2 className={styles.more}>{services.title}</h2>
              {linkList(services)}
            </div>
            <div>
              <h2>{popular.title}</h2>
              <a href={paymentAnchor ?? path("/payment")}>
                <CreditCard size={21} aria-hidden="true" />
                {t("navigation.payment")}
              </a>
              <a href={contactPath(locale)}>
                <MessageCircle size={21} aria-hidden="true" />
                <span className={styles.full}>{t("home.contact")}</span>
                <span className={styles.short}>{t("navigation.contact")}</span>
              </a>
              {linkList(popular)}
            </div>
            <div>
              <h2>{offices.title}</h2>
              {linkList(offices)}
            </div>
            {groups.map(group => (
              <details key={group.title}>
                <summary>{group.title}</summary>
                {linkList(group)}
              </details>
            ))}
          </nav>
        </div>
        <div className={styles.bottom}>
          <p>{t("footer.copyright")}</p>
          <nav aria-label={t("footer.legal")}>
            <a href="/blog">{t("navigation.blog")}</a>
            <a href="/terms">{t("footer.terms")}</a>
            <a href="/privacy">{t("footer.privacy")}</a>
          </nav>
        </div>
      </div>
      <FloatingCall ava={avaEnabled()}
        irvine={{ id: "la", phone: irvinePhone, email: getOffice("la").emails[0], href: phoneHref(irvinePhone), label: t("footer.callIrvine", { phone: irvinePhone }) }}
        boston={{ id: "boston", phone: bostonPhone, email: getOffice("boston").emails[0], href: phoneHref(bostonPhone), label: t("footer.callBoston", { phone: bostonPhone }) }}
      />
    </footer>
  );
}
