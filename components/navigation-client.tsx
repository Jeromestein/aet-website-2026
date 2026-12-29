"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  BadgeCheck, BookOpenText, ChevronDown, FileCog, Globe2, Languages,
  MessagesSquare, ScrollText, Stamp, Tags, type LucideIcon,
} from "lucide-react";
import { getPathname, usePathname } from "@/i18n/navigation";
import { type Locale } from "@/i18n/routing";
import { contactPath } from '@/lib/contact';
import { LanguageSwitcher, LanguageOptions } from "./language-switcher";
import styles from "./navigation.module.css";
import { GlassLayer } from "./liquid-glass/glass-layer";
import { NavigationPanel } from "./navigation-panel";
import { HomeAction } from "./ui/home-action";

export function NavigationClient({ applicationHref, allowLanguageSwitch = true }: {
  applicationHref: string;
  allowLanguageSwitch?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const isHome = pathname === "/";
  const ApplyLink = isHome ? HomeAction : "a";
  const home = getPathname({ locale, href: "/" });
  const links = [
    { label: t("navigation.home"), href: home },
    { label: t("navigation.evaluation"), href: getPathname({ locale, href: "/evaluation" }) },
    { label: t("navigation.translation"), children: [
      { icon: BadgeCheck, label: t("navigation.certified"), href: getPathname({ locale, href: "/certified-translation" }) },
      { icon: FileCog, label: t("navigation.technical"), href: getPathname({ locale, href: "/technical-translation" }) },
      { icon: MessagesSquare, label: t("navigation.interpretation"), href: getPathname({ locale, href: "/interpretation" }) },
      { icon: Languages, label: t("navigation.general"), href: getPathname({ locale, href: "/general-translation" }) },
    ] },
    { label: t("navigation.services"), children: [
      { icon: ScrollText, label: t("navigation.expert"), href: getPathname({ locale, href: "/expert-opinion-letters" }) },
      { icon: Stamp, label: t("navigation.notarization"), href: getPathname({ locale, href: "/notarization" }) },
      { icon: BookOpenText, label: t("navigation.visa"), href: getPathname({ locale, href: "/visa-service" }) },
      { icon: Tags, label: t("pricing.title"), href: getPathname({ locale, href: "/pricing" }) },
    ] },
    { label: t("navigation.contact"), href: contactPath(locale) },
    { label: t("navigation.payment"), href: getPathname({ locale, href: "/payment" }) },
    { label: t("navigation.blog"), href: "/blog" },
  ];

  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = (restoreFocus = true) => {
    if (!menu.current?.open) return;
    menu.current.open = false;
    menu.current.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((item) => { item.open = false; });
    if (restoreFocus) menu.current.querySelector("summary")?.focus({ preventScroll: true });
  };

  const serviceLinks = (children: { label: string; href: string; icon: LucideIcon }[], mobile = false) => (
    <NavigationPanel glass={isHome} mobile={mobile} className={mobile ? styles.mobileSubmenu : styles.submenu}>
      {children.map(({ label, href, icon: Icon }) => (
        <a key={href} href={href} onClick={mobile ? () => closeMenu() : undefined}>
          {isHome && <Icon size={18} strokeWidth={1.75} aria-hidden="true" />}{label}
        </a>
      ))}
    </NavigationPanel>
  );

  useEffect(() => {
    const closeDesktop = () => {
      header.current?.querySelectorAll<HTMLDetailsElement>("details[data-desktop][open]").forEach((item) => { item.open = false; });
    };
    const onPointer = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) closeDesktop();
    };
    const onFocus = (event: FocusEvent) => {
      header.current?.querySelectorAll<HTMLDetailsElement>("details[data-desktop][open]").forEach((item) => {
        if (!item.contains(event.target as Node)) item.open = false;
      });
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const disclosure = header.current?.querySelector<HTMLDetailsElement>("details[data-desktop][open]");
        if (disclosure) {
          disclosure.open = false;
          disclosure.querySelector("summary")?.focus();
        } else closeMenu();
      }
      if (event.key !== "Tab" || !menu.current?.open) return;
      const controls = Array.from(header.current?.querySelectorAll<HTMLElement>("a[href], summary") ?? [])
        .filter((item) => item.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus();
      }
    };
    const breakpoint = window.matchMedia("(max-width: 1200px)");
    const onResize = () => { closeMenu(false); closeDesktop(); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    breakpoint.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
      breakpoint.removeEventListener("change", onResize);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const overflow = document.body.style.overflow;
    const background = Array.from(document.querySelectorAll<HTMLElement>("main, footer"));
    const previousInert = background.map((item) => item.inert);
    document.body.style.overflow = "hidden";
    background.forEach((item) => { item.inert = true; });
    return () => {
      document.body.style.overflow = overflow;
      background.forEach((item, index) => { item.inert = previousInert[index]; });
    };
  }, [menuOpen]);

  return (
    <header className={styles.header} ref={header} data-home={isHome || undefined}>
      <div className={styles.shell}>
        <a href={home} className={styles.brand} aria-label={t("navigation.homeLabel")} onClick={() => closeMenu(false)}>
          <Image src="/brand/aet-logo-header.svg" width={520} height={120}
            alt="American Education and Translation Services,CORP (AET)" loading="eager" />
        </a>
        <nav aria-label={t("navigation.mainLabel")} className={styles.desktop}>
          <ul className={styles.desktopList}>
            {links.map((link) => (
              <li key={link.label}>
                {link.children ? (
                  <details className={styles.dropdown} name="desktop-navigation" data-desktop>
                    <summary className={styles.navLink}>{link.label}<ChevronDown size={14} aria-hidden="true" /></summary>
                    {serviceLinks(link.children)}
                  </details>
                ) : <a className={styles.navLink} href={link.href} aria-current={link.href === home && isHome ? "page" : undefined}>{link.label}</a>}
              </li>
            ))}
          </ul>
        </nav>
        {allowLanguageSwitch && <LanguageSwitcher glass={isHome} onOpen={() => closeMenu(false)} />}
        <ApplyLink className={`${styles.application} ${styles.desktopApplication}`} href={applicationHref}>{t("navigation.apply")}</ApplyLink>
        <details className={styles.mobileMenu} name="desktop-navigation" ref={menu} onToggle={(event) => {
          setMenuOpen(event.currentTarget.open);
          if (!event.currentTarget.open) event.currentTarget.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((item) => { item.open = false; });
        }}>
          <summary className={styles.menuToggle} data-glass-host={isHome ? "" : undefined} aria-label={t("navigation.menuLabel")} aria-controls="mobile-navigation">
            {isHome && <GlassLayer pull={false} />}
            <span /><span />
          </summary>
          <div className={styles.mobilePanel} id="mobile-navigation">
            <nav aria-label={t("navigation.mobileLabel")}>
              <ul className={styles.mobileList}>
                {links.map((link, index) => (
                  <li key={link.label}>
                    {link.children ? (
                      <details className={styles.mobileServices}>
                        <summary className={styles.mobileLink}><span className={styles.number} aria-hidden="true">0{index + 1}</span>{link.label}<ChevronDown size={20} aria-hidden="true" /></summary>
                        {serviceLinks(link.children, true)}
                      </details>
                    ) : <a className={styles.mobileLink} href={link.href} aria-current={link.href === home && isHome ? "page" : undefined} onClick={() => closeMenu()}><span className={styles.number} aria-hidden="true">0{index + 1}</span>{link.label}</a>}
                  </li>
                ))}
              </ul>
            </nav>
            <ApplyLink className={styles.application} href={applicationHref} onClick={() => closeMenu()}>{t("navigation.apply")}</ApplyLink>
            {allowLanguageSwitch && <div className={styles.mobileLanguages} aria-label={t("languageSwitcher.label")}>
              <span className={styles.languageLabel}><Globe2 size={17} aria-hidden="true" />{t("languageSwitcher.label")}</span>
              <LanguageOptions onSelect={() => closeMenu()} />
            </div>}
          </div>
        </details>
      </div>
    </header>
  );
}

export function RevealObserver() {
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>("[data-reveal]");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 },
    );
    items.forEach((item) => {
      if (item.getBoundingClientRect().top > window.innerHeight) {
        item.classList.add("will-reveal");
        observer.observe(item);
      }
    });
    return () => {
      observer.disconnect();
      items.forEach((i) => i.classList.remove("will-reveal"));
    };
  }, []);
  return null;
}
