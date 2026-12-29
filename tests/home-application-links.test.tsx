import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { getOffice, phoneHref } from '@/lib/contact';
import Home from '@/app/[locale]/page';
import { NavigationClient } from '@/components/navigation-client';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

vi.mock('server-only', () => ({}));
const translations = vi.hoisted(() => vi.fn());
vi.mock('next-intl/server', () => ({ getTranslations: translations, setRequestLocale: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) => locale === 'en' ? href : '/' + locale + href,
  usePathname: () => '/',
}));
vi.mock('@/components/language-switcher', () => ({ LanguageSwitcher: () => null, LanguageOptions: () => null }));
afterEach(() => vi.unstubAllEnvs());

it.each(['en', 'zh', 'es'] as const)('links each evaluation row to its localized destination in %s', async locale => {
  const messages = { en, zh, es }[locale];
  translations.mockResolvedValue(createTranslator({ locale, messages }));
  const page = await Home({ params: Promise.resolve({ locale }) });
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">{page}</NextIntlClientProvider>,
  );
  const panel = html.split('class="featured-service"')[1].split('class="other-services"')[0];
  const prefix = locale === 'en' ? '' : '/' + locale;
  expect([...panel.matchAll(/href="([^"]+)"/g)].map(match => match[1])).toEqual([
    prefix + '/evaluation#document-by-document',
    prefix + '/evaluation#course-by-course',
    prefix + '/expert-opinion-letters',
  ]);
});

it.each(['en', 'zh', 'es'] as const)('keeps desktop, mobile and hero Apply links in sync with the form in %s', async locale => {
  const messages = { en, zh, es }[locale];
  translations.mockResolvedValue(createTranslator({ locale, messages }));
  const prefix = locale === 'en' ? '' : '/' + locale;
  for (const enabled of [false, true]) {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('PUBLIC_EVALUATION_LINKS_ENABLED', String(enabled));
    const page = await Home({ params: Promise.resolve({ locale }) });
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">{page}</NextIntlClientProvider>,
    );
    const formal = enabled ? prefix + '/application?service=evaluation'
      : 'https://app.americantranslationservice.com/credential-evaluation-application';
    const pre = enabled ? prefix + '/application?service=pre-evaluation'
      : 'https://app.americantranslationservice.com/degree-equivalency-tool';
    const anchors = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gs)];
    const destinations = (label: string) => anchors
      .filter(([, , body]) => body.replace(/<[^>]*>/g, '').trim() === renderToStaticMarkup(label))
      .map(([, href]) => href);
    expect(destinations(messages.navigation.apply)).toEqual([formal, formal, formal, formal]);
    expect(destinations(messages.home.hero.apply)).toEqual([formal]);
    const contact = prefix + '/contact';
    expect(destinations(messages.home.hero.contact)).toEqual([contact]);
    const glassLinks = anchors.filter(([markup]) => markup.split('>')[0].includes('data-glass-host'));
    const faqContact = glassLinks.find(([markup]) => markup.includes('faq-contact'));
    expect(faqContact?.[1]).toBe(contact);
    expect(glassLinks.map(([, href]) => href).sort()).toEqual(
      [formal, formal, formal, formal, formal, pre, contact, contact, phoneHref(getOffice('la').phones[0])].sort(),
    );
    expect(destinations(messages.home.process.action)).toEqual([]);
    expect(destinations(messages.home.preEvaluation.action)).toEqual([pre]);
    expect(html).toContain('id="process"');
  }
});

it('exposes both application methods before JavaScript enables the tabs', async () => {
  translations.mockResolvedValue(createTranslator({ locale: 'en', messages: en }));
  const page = await Home({ params: Promise.resolve({ locale: 'en' }) });
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">{page}</NextIntlClientProvider>,
  );
  for (const method of ['online', 'email']) {
    const panel = html.match(new RegExp(`<div id="process-${method}-panel"[^>]*>`));
    expect(panel).not.toBeNull();
    expect(panel?.[0]).not.toContain('hidden');
    expect(html).not.toContain(`id="process-${method}-tab"`);
  }
});

it.each(['en', 'zh', 'es'] as const)('keeps native desktop and mobile service links in %s before hydration', locale => {
  const messages = { en, zh, es }[locale];
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <NavigationClient applicationHref="/application" />
    </NextIntlClientProvider>,
  );
  const prefix = locale === 'en' ? '' : '/' + locale;
  const services = [
    'certified-translation', 'technical-translation', 'interpretation', 'general-translation',
    'expert-opinion-letters', 'notarization', 'visa-service', 'pricing',
  ].map(path => prefix + '/' + path);
  const menus = [...html.matchAll(/<nav\b[^>]*>(.*?)<\/nav>/gs)];
  expect(menus).toHaveLength(2);
  for (const [, menu] of menus) {
    const groups = [...menu.matchAll(/<details\b[^>]*><summary.*?<\/summary>(.*?)<\/details>/gs)];
    expect(groups).toHaveLength(2);
    const links = groups.flatMap(([, body]) => [...body.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]));
    expect(links).toEqual(services);
  }
});
