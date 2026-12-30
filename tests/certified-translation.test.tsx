import { existsSync } from 'node:fs';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import CertifiedTranslationPage from '@/app/[locale]/certified-translation/page';
import { certifiedTranslationContent } from '@/lib/certified-translation';
import { getTestimonials } from '@/lib/testimonials';
import { getOffice, officeHourLines, phoneHref } from '@/lib/contact';
import { certifiedTranslation } from '@/lib/pricing';
import { formatMoney } from '@/lib/pricing-format';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

vi.mock('server-only', () => ({}));
const translations = vi.hoisted(() => vi.fn());
vi.mock('next-intl/server', () => ({ getTranslations: translations, setRequestLocale: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) => locale === 'en' ? href : '/' + locale + href,
}));
vi.mock('@/components/service/service-structured-data', () => ({ ServiceStructuredData: () => null }));

it.each(['en', 'zh', 'es'] as const)('keeps the translation guide and email quote flow consistent in %s', async locale => {
  const messages = { en, zh, es }[locale];
  const c = certifiedTranslationContent[locale];
  translations.mockImplementation((namespace?: keyof typeof messages) => createTranslator({ locale, messages, namespace }));
  const page = await CertifiedTranslationPage({ params: Promise.resolve({ locale }) });
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {page.props.heroDescription}{page.props.children}
    </NextIntlClientProvider>,
  );
  const prefix = locale === 'en' ? '' : '/' + locale;
  expect([...html.matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map(match => match[1])).toEqual(c.nav.map(item => item.id));
  expect(c.nav[0].label).toBe(c.define.title);
  expect(html.match(/href="#apply"/g)).toHaveLength(4);
  const areas = html.split('id="areas"')[1].split('</section>')[0];
  expect(areas).toContain('data-variant="compact"');
  expect(areas).toContain('id="areas-la" data-default="true"');
  expect(areas).not.toContain('<iframe');
  expect(areas).not.toContain('id="areas-bj"');
  expect(html).not.toContain('USAMAP.png');
  expect(html.split('id="apply"')[1].split('</section>')[0]).not.toContain('mailto:');
  for (const id of ['miami', 'boston', 'la', 'sf', 'nyc'] as const) {
    const office = getOffice(id);
    const panel = areas.split(`id="areas-${id}"`)[1].split('</article>')[0];
    const email = `mailto:${office.emails[0]}?subject=${encodeURIComponent(c.apply.subject)}`;
    expect(areas).toContain(`href="#areas-${id}"`);
    expect(panel).toContain(`href="${prefix}/contact#${id}"`);
    expect(panel).toContain(`href="${phoneHref(office.phones[0])}"`);
    expect(panel.split(`href="${email}"`)).toHaveLength(3);
    expect(panel).toContain(messages.certifiedTranslationHero.quote);
    for (const line of officeHourLines(office, locale)) expect(panel).toContain(line);
  }
  const prices = html.split('id="price"')[1].split('</section>')[0];
  expect(prices).toContain(c.fees.hardcopy);
  expect(prices).toContain('href="' + prefix + '/pricing#translation"');
  expect(prices.match(/href="\/down\/[^"]+\.pdf"/g)).toHaveLength(3);
  const faq = html.split('id="faq"')[1];
  expect(faq).not.toContain('/down/');
  expect(faq).toContain('href="' + prefix + '/contact"');
  const degree = certifiedTranslation.find(rate => rate.id === 'degree')!.price;
  if (degree.kind !== 'from') throw new Error('Expected a starting rate for degree certificates');
  expect(faq).toContain(formatMoney(degree.amount, locale));
  expect(c.langs.common).toHaveLength(10);
  const languages = [...c.langs.common, ...c.langs.groups.flatMap(group => group.languages.split(/, |、/))];
  expect(languages).not.toContain({ en: 'English', zh: '英语', es: 'Inglés' }[locale]);
  expect(new Set(languages).size).toBe(languages.length);

  const carousel = html.split('id="testimonials"')[1].split('</section>')[0];
  const reviews = getTestimonials(locale, 'translation');
  expect(carousel).toContain('id="testimonials-rail"');
  expect(carousel.match(/data-rail-card/g)).toHaveLength(12);
  expect(carousel).not.toContain('North American Economic Herald');
  expect(carousel).not.toMatch(/\b20\d\d\b/);
  for (const review of reviews) {
    expect(existsSync('public' + review.image)).toBe(true);
    expect(carousel).toContain(review.name);
    expect(carousel).toContain(renderToStaticMarkup(<p>{review.text}</p>));
    if (review.note === 'excerpt') expect(carousel).toContain(messages.home.testimonials.excerpt);
  }
});
