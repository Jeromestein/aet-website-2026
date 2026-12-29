import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { NavigationClient } from '@/components/navigation-client';
import styles from '@/components/navigation.module.css';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

const pathname = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/i18n/navigation', () => ({
  usePathname: pathname,
  getPathname: ({ locale, href }: { locale: string; href: string }) => locale === 'en' ? href : '/' + locale + href,
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

it.each([
  ['/', 'en', true],
  ['/zh/evaluation', 'zh', true],
  ['/es/payment', 'es', true],
  ['/blog', 'en', false],
] as const)('renders a single glass surface per header control before hydration on %s', (path, locale, languages) => {
  pathname.mockReturnValue(path.replace(/^\/(zh|es)\//, '/'));
  const messages = { en, zh, es }[locale];
  const href = (locale === 'en' ? '' : '/' + locale) + '/application?service=evaluation';
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <NavigationClient applicationHref={href} allowLanguageSwitch={languages} />
    </NextIntlClientProvider>,
  );
  const header = html.match(/<header\b.*?<\/header>/s)![0];
  expect(header).toMatch(/^<header\b[^>]*data-glass-isolate/);
  const surfaces = header.match(/<(?:div|summary|a)\b[^>]*data-glass-host[^>]*>/g) ?? [];
  expect(surfaces.filter(tag => tag.includes(styles.headerGlass))).toHaveLength(1);
  expect(surfaces.filter(tag => tag.includes(styles.glassPanel))).toHaveLength(languages ? 5 : 4);
  expect(surfaces.filter(tag => tag.includes(styles.languageOptions))).toHaveLength(languages ? 1 : 0);
  expect(surfaces.filter(tag => tag.includes(styles.menuToggle))).toHaveLength(1);
  expect(surfaces.filter(tag => tag.includes(`href="${href}"`))).toHaveLength(2);
  expect(header.match(/<canvas\b/g)).toHaveLength(surfaces.length);
  expect(header.match(/<a\b[^>]*><svg\b/g)).toHaveLength(16);
});
