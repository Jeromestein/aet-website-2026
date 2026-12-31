import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { NavigationClient } from '@/components/navigation-client';
import { SiteFooter } from '@/components/site-footer';
import StatusRoute from '@/app/[locale]/status/page';
import styles from '@/components/navigation.module.css';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

const pathname = vi.hoisted(() => vi.fn());
vi.mock('server-only', () => ({}));
vi.mock('@/lib/application-release', () => ({ applicationsEnabled: () => true }));
vi.mock('next/navigation', () => ({ useRouter: () => ({}), usePathname: pathname }));
vi.mock('@/i18n/navigation', () => ({
  usePathname: pathname,
  getPathname: ({ locale, href }: { locale: string; href: string }) => locale === 'en' ? href : '/' + locale + href,
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

function renderHeader(path: string, locale: 'en' | 'zh' | 'es', languages = true) {
  pathname.mockReturnValue(path);
  const messages = { en, zh, es }[locale];
  const href = (locale === 'en' ? '' : '/' + locale) + '/application?service=evaluation';
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <NavigationClient applicationHref={href} allowLanguageSwitch={languages} />
    </NextIntlClientProvider>,
  );
  const header = html.match(/<header\b.*?<\/header>/s)![0];
  const menus = header.match(/<nav\b.*?<\/nav>/gs) ?? [];
  expect(menus).toHaveLength(2);
  return { header, href, menus };
}

it.each(['en', 'zh', 'es'] as const)('routes both Certified Translation header actions to the quote steps (%s)', locale => {
  const { header, href } = renderHeader('/certified-translation', locale);
  const { headerQuote } = { en, zh, es }[locale].certifiedTranslationHero;
  expect(header.match(/href="#apply"/g)).toHaveLength(2);
  expect(header.split(headerQuote)).toHaveLength(3);
  expect(header).not.toContain(href);
});

it.each(['en', 'zh', 'es'] as const)('keeps Payment links on the current application only on Status (%s)', async locale => {
  pathname.mockReturnValue('/status');
  const status = await StatusRoute({params: Promise.resolve({locale}), searchParams: Promise.resolve({})});
  const render = (content: ReactNode) => renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={{en, zh, es}[locale]} timeZone="UTC">
      {content}
    </NextIntlClientProvider>,
  );
  const html = render(status);
  expect(html.match(/href="#status-payment"/g)).toHaveLength(3);
  expect(html.match(/id="status-payment"/g)).toHaveLength(1);
  expect(html).not.toMatch(/href="[^"]*\/payment"/);

  pathname.mockReturnValue('/evaluation');
  const publicPage = render(<><NavigationClient applicationHref="/application" /><SiteFooter /></>);
  const payment = (locale === 'en' ? '' : '/' + locale) + '/payment';
  expect(publicPage.match(new RegExp(`href="${payment}"`, 'g'))).toHaveLength(3);
});

it.each([
  ['/', 'en', true],
  ['/evaluation', 'zh', true],
  ['/payment', 'es', true],
  ['/blog', 'en', false],
] as const)('renders a single glass surface per header control before hydration on %s', (path, locale, languages) => {
  const { header, href } = renderHeader(path, locale, languages);
  expect(header).toMatch(/^<header\b[^>]*data-glass-isolate/);
  const surfaces = header.match(/<(?:div|summary|a|span)\b[^>]*data-glass-host[^>]*>/g) ?? [];
  expect(surfaces.filter(tag => tag.includes(styles.headerGlass))).toHaveLength(1);
  expect(surfaces.filter(tag => tag.includes(styles.currentGlass))).toHaveLength(2);
  expect(surfaces.filter(tag => tag.includes(styles.glassPanel))).toHaveLength(languages ? 5 : 4);
  expect(surfaces.filter(tag => tag.includes(styles.languageOptions))).toHaveLength(languages ? 1 : 0);
  expect(surfaces.filter(tag => tag.includes(styles.menuToggle))).toHaveLength(1);
  expect(surfaces.filter(tag => tag.includes(`href="${href}"`))).toHaveLength(2);
  expect(header.match(/<canvas\b/g)).toHaveLength(surfaces.length);
  expect(header.match(/<a\b[^>]*><svg\b/g)).toHaveLength(16);
});

it.each([
  ['/', 'en', '/', 'page'],
  ['/evaluation', 'zh', '/zh/evaluation', 'page'],
  ['/contact', 'es', '/es/contact', 'page'],
  ['/payment/result', 'zh', '/zh/payment', 'location'],
  ['/blog/example', 'en', '/blog', 'location'],
  ['/offices/boston', 'es', '/es/contact', 'location'],
] as const)('marks the current destination on %s in both menus', (path, locale, href, current) => {
  for (const menu of renderHeader(path, locale).menus) {
    expect(menu.match(/aria-current=/g)).toHaveLength(1);
    expect(menu).toContain(`href="${href}" aria-current="${current}"><span class="${styles.currentGlass}" data-glass-host`);
  }
});

it.each([
  ['/certified-translation', 'zh', zh.navigation.translation],
  ['/interpretation', 'en', en.navigation.translation],
  ['/pricing', 'es', es.navigation.services],
  ['/notarization', 'zh', zh.navigation.services],
] as const)('marks the parent and checks the exact service on %s', (path, locale, label) => {
  for (const menu of renderHeader(path, locale).menus) {
    const summary = menu.match(/<summary\b[^>]*aria-current="location".*?<\/summary>/s)?.[0];
    expect(summary).toContain(styles.currentGlass);
    expect(summary).toContain(label);
    expect(menu.match(/aria-current=/g)).toHaveLength(2);
    const selected = menu.match(/<a\b[^>]*aria-current="page".*?<\/a>/s)?.[0];
    expect(selected).toContain(`href="${locale === 'en' ? '' : '/' + locale}${path}"`);
    expect(selected).toContain(styles.currentCheck);
  }
});

it.each(['/about', '/blogger', '/payment-info'])('leaves unrelated routes unselected on %s', path => {
  for (const menu of renderHeader(path, 'en').menus) {
    expect(menu).not.toContain('aria-current=');
    expect(menu).not.toContain(styles.currentGlass);
  }
});
