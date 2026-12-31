import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { getOffice, phoneHref } from '@/lib/contact';
import { contactContent } from '@/lib/contact-content';
import { officeContent } from '@/lib/office-content';
import { regions } from '@/components/offices/office-map-data';
import methods from '@/content/application-methods.json';
import { formatMoney } from '@/lib/pricing-format';
import Home from '@/app/[locale]/page';
import { ProcessStory } from '@/components/scroll-stories';
import { NavigationClient } from '@/components/navigation-client';
import navigationStyles from '@/components/navigation.module.css';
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

it.each(['en', 'zh', 'es'] as const)('keeps the quote map between FAQ and reviews separate from email applications in %s', async locale => {
  const messages = { en, zh, es }[locale];
  translations.mockResolvedValue(createTranslator({ locale, messages }));
  const page = await Home({ params: Promise.resolve({ locale }) });
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">{page}</NextIntlClientProvider>,
  );
  const sections = [...html.matchAll(/<section\b[^>]* id="([^"]+)"/g)].map(match => match[1]);
  expect(sections.slice(-3)).toEqual(['questions', 'offices', 'stories']);
  const map = html.split('id="offices"')[1].split('</section>')[0];
  expect(map).toContain(contactContent[locale].sections.offices);
  expect(map).toContain('data-variant="compact"');
  expect(map).not.toContain('<iframe');
  const prefix = locale === 'en' ? '' : '/' + locale;
  for (const { id } of regions) {
    expect(html.split(`id="process-office-${id}"`)).toHaveLength(2);
    expect(map).toContain(`href="#offices-${id}"`);
    const card = map.split(`id="offices-${id}"`)[1].split('</article>')[0];
    const office = getOffice(id);
    expect(card).toContain(`href="${prefix}/contact#${id}"`);
    expect(card).toContain(phoneHref(office.phones[0]));
    expect(card).toContain(`mailto:${office.emails[0]}?subject=${encodeURIComponent(officeContent[locale].quote)}`);
  }
});

it.each(['en', 'zh', 'es'] as const)('keeps navigation, hero and FAQ Apply links in sync with the form in %s', async locale => {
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
    const faq = html.split('id="questions"')[1].split('</section>')[0];
    expect(faq.match(/<details\b/g)).toHaveLength(6);
    const answer = (id: string) => faq.split(`id="${id}"`)[1].split('</details>')[0];
    for (const id of ['online-application', 'evaluation-cost', 'uscis-acceptance']) {
      const markup = answer(id);
      const button = markup.match(/<a\b[^>]*>/g) ?? [];
      expect(button).toHaveLength(1);
      expect(button[0]).toContain(navigationStyles.application);
      expect(button[0]).toContain('data-glass-host');
      expect(button[0]).toContain(`href="${formal}"`);
      expect(markup).toMatch(/<p>[^<]+<\/p><a\b/);
      expect(markup.split(messages.navigation.apply)).toHaveLength(2);
    }
    expect(answer('evaluation-cost')).toContain(formatMoney(100, locale));
    expect(answer('evaluation-cost')).toContain(formatMoney(40, locale));
    expect(answer('evaluation-cost')).toContain('7');
    expect(answer('uscis-acceptance')).toContain('H-1B');
    expect(answer('uscis-acceptance')).not.toContain('100%');
    expect(destinations(messages.navigation.apply)).toEqual(Array(7).fill(formal));
    expect(destinations(messages.home.hero.apply)).toEqual([formal]);
    const contact = prefix + '/contact';
    expect(destinations(messages.home.hero.contact)).toEqual([contact]);
    const glassLinks = anchors.filter(([markup]) => markup.split('>')[0].includes('data-glass-host'));
    const contactButtons = glassLinks.filter(([markup]) => markup.includes('data-contact-action="message"'));
    expect(contactButtons.map(([, href]) => href)).toEqual([contact, contact]);
    expect(faq).toContain(messages.home.contact);
    expect(faq).toContain('data-contact-action="message"');
    const emailButtons = regions.flatMap(({ id }) =>
      [methods[locale].subject, officeContent[locale].quote].map(subject =>
        `mailto:${getOffice(id).emails[0]}?subject=${encodeURIComponent(subject)}`));
    expect(glassLinks.map(([, href]) => href).sort()).toEqual(
      [...Array(8).fill(formal), ...emailButtons, pre, contact, contact, phoneHref(getOffice('la').phones[0])].sort(),
    );
    expect(destinations(messages.home.process.action)).toEqual([]);
    expect(destinations(messages.home.preEvaluation.action)).toEqual([pre]);
    expect(html).toContain('id="process"');
  }
});

it.each(['en', 'zh', 'es'] as const)('shares the four steps, Apply Now links and no-JS fallback in %s', locale => {
  const messages = { en, zh, es }[locale];
  const href = (locale === 'en' ? '' : '/' + locale) + '/application?service=evaluation';
  for (const [variant, id] of [['home', 'process'], ['embedded', 'steps']] as const) {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
        <ProcessStory id={id} variant={variant} applicationHref={href} />
      </NextIntlClientProvider>,
    );
    expect(html).toContain(messages.home.process.methodsTitle);
    const [online, email] = html.split(`id="${id}-email-panel"`);
    expect(online.match(/<article\b/g)).toHaveLength(4);
    expect(online).not.toContain('data-office-glass');
    const screenshots = online.match(/<img\b[^>]*>/g) ?? [];
    const steps = ['application', 'evaluation', 'purpose', 'documents'];
    // The pinned desktop view and mobile rail must show the same localized steps.
    expect(screenshots).toHaveLength(steps.length * 2);
    screenshots.forEach((img, index) => {
      const file = steps[index % steps.length];
      expect(img).toContain(encodeURIComponent(`/images/application/${locale}/${file}.png`));
      expect(img).toContain('loading="lazy"');
      expect(img).toContain('sizes="auto,');
      expect(img).toContain('srcSet=');
    });
    expect(email.match(/<li>/g)).toHaveLength(3);
    expect(email).toContain('href="/down/applicationform.pdf"');
    expect(email).toContain('data-variant="compact"');
    expect(email).not.toContain('<iframe');
    expect(email).not.toContain('office-bj');
    for (const { id: city } of regions) {
      const office = getOffice(city);
      const panel = email.split(`id="${id}-office-${city}"`)[1].split('</article>')[0];
      const mailto = `mailto:${office.emails[0]}?subject=${encodeURIComponent(methods[locale].subject)}`;
      expect(panel.split(mailto)).toHaveLength(3);
      expect(panel).toContain(phoneHref(office.phones[city === 'boston' ? 1 : 0]));
      expect(panel).toContain(methods[locale].action);
    }
    const buttons = [...html.matchAll(/<a\b[^>]*class="[^"]*journey-apply-now[^"]*"[^>]*>.*?<\/a>/gs)];
    expect(buttons).toHaveLength(2);
    for (const [button] of buttons) {
      expect(button).toContain('data-glass-host');
      expect(button).toContain(`href="${href}"`);
      expect(button).toContain(messages.navigation.apply);
    }
    for (const method of ['online', 'email']) {
      const panel = html.match(new RegExp(`<div id="${id}-${method}-panel"[^>]*>`));
      expect(panel).not.toBeNull();
      expect(panel?.[0]).not.toContain('hidden');
      expect(html).not.toContain(`id="${id}-${method}-tab"`);
    }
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
