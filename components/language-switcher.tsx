"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { getPathname, Link, usePathname } from "@/i18n/navigation";
import { languageLabels, languageNames, routing, type Locale } from "@/i18n/routing";
import { NavigationPanel } from "./navigation-panel";
import styles from "./navigation.module.css";

export function LanguageOptions({ onSelect }: { onSelect?: () => void }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return <div aria-busy={pending}>
    {routing.locales.map((language) => (
      <Link key={language} href={pathname} locale={language} lang={language === "zh" ? "zh-Hans" : language}
        prefetch={false} scroll={false} aria-current={locale === language ? "page" : undefined}
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          const { search, hash } = window.location;
          // Link syncs the locale cookie. Avoid redirects that drop section fragments.
          const target = hash ? getPathname({ locale: language, href: pathname }) : event.currentTarget.pathname;
          onSelect?.();
          startTransition(() => {
            router.replace(`${target}${search}${hash}`, { scroll: false });
          });
        }}>
        {languageNames[language]}{locale === language && <Check size={16} aria-hidden="true" />}
      </Link>
    ))}
  </div>;
}

export function LanguageSwitcher({ onOpen, glass = false }: { onOpen?: () => void; glass?: boolean }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("languageSwitcher");
  const disclosure = useRef<HTMLDetailsElement>(null);

  return <details ref={disclosure} className={`${styles.dropdown} ${styles.language}`} name="desktop-navigation" data-desktop
    onToggle={(event) => { if (event.currentTarget.open) onOpen?.(); }}>
    <summary aria-label={t("choose")}><Globe2 size={18} aria-hidden="true" /><span>{languageLabels[locale]}</span><ChevronDown size={13} aria-hidden="true" /></summary>
    <NavigationPanel glass={glass} className={`${styles.submenu} ${styles.languageOptions}`}>
      <LanguageOptions onSelect={() => {
        if (!disclosure.current) return;
        disclosure.current.open = false;
        disclosure.current.querySelector("summary")?.focus({ preventScroll: true });
      }} />
    </NavigationPanel>
  </details>;
}
