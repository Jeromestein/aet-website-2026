import { Breadcrumb } from '@/components/breadcrumb';
import { BreadcrumbStructuredData } from '@/components/breadcrumb-structured-data';
import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { useLocale } from 'next-intl';
import { renderContactReferences } from '@/lib/contact-html';
import type { Locale } from '@/i18n/routing';
import { Navigation } from '@/components/navigation';
import { PageIndexHeading, PageIndexList, type PageIndexItem } from '@/components/page-index';
import { SiteFooter } from '@/components/site-footer';
import { ContactUsLink } from '@/components/ui/contact-us-link';
import { HomeAction } from '@/components/ui/home-action';
import styles from './service-page.module.css';

/** Only reviewed, checked-in legacy content may use this renderer. */
export function ServiceCopy({ html, className = '' }: { html: string; className?: string }) {
  const locale = useLocale() as Locale;
  return <div className={`${styles.copy} ${className}`} dangerouslySetInnerHTML={{ __html: renderContactReferences(html, locale) }} />;
}

type HeroAction = { contact: true; label?: string; href?: string } | { contact?: false; label: string; href: string; glass?: boolean };

export async function ServicePage({ path, locale, title, titleLang, label, eyebrow, nav, actions, heroImage, heroDescription, afterActions, afterHero, children }: {
  path: string; locale: Locale; title: string; titleLang?: string; label: string; eyebrow?: string;
  heroImage?: ReactNode; heroDescription?: ReactNode; afterActions?: ReactNode; afterHero?: ReactNode;
  nav: readonly PageIndexItem[]; actions: HeroAction[]; children: ReactNode;
}) {
  const t = await getTranslations();
  const guide = path === '/evaluation' || path === '/certified-translation' || path === '/contact' || path === '/payment';
  return <>
    <BreadcrumbStructuredData path={path} locale={locale} title={label} />
    <a className="skip-link" href="#main-content">{t('home.skip')}</a>
    <Navigation />
    <main id="main-content" className={styles.page} data-service-path={path} data-service-guide={guide || undefined}>
      {path === '/payment' ? <h1 className={styles.srOnly}>{title}</h1> : <header className={styles.hero}>
        <div className={heroImage ? `wrap ${styles.heroGrid}` : 'wrap'}>
          <div className={styles.heroInner}>
            <Breadcrumb locale={locale} title={label} className={styles.breadcrumb} />
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h1 lang={titleLang} className={path === '/contact' ? styles.srOnly : undefined}>{title}</h1>
            {heroDescription && <p className="hero-description">{heroDescription}</p>}
            {actions.length > 0 && <div className={styles.actions}>
              {actions.map(action => {
                if (action.contact) {
                  return <ContactUsLink key={action.href ?? 'contact'} href={action.href}>{action.label}</ContactUsLink>;
                }
                const Link = action.glass ? HomeAction : 'a';
                return <Link key={action.href} className="button" href={action.href}>{action.label}</Link>;
              })}
            </div>}
            {afterActions && <p className={styles.afterActions}>{afterActions}</p>}
          </div>
          {heroImage && <div className={styles.heroImage}>{heroImage}</div>}
        </div>
      </header>}
      {afterHero && <div className={`wrap ${styles.afterHero}`}>{afterHero}</div>}
      <div className={`wrap ${styles.layout}`}>
        {nav.length > 0 && <nav className={styles.index} aria-label={t('pricing.onPage')}>
          <PageIndexHeading>{t('pricing.onPage')}</PageIndexHeading>
          <PageIndexList items={nav} numbered mobileChips trackSection={guide} />
        </nav>}
        <div className={styles.content}>{children}</div>
      </div>
    </main>
    <SiteFooter />
  </>;
}
