import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import ContactPage from '@/app/[locale]/contact/page';
import OfficePage from '@/app/[locale]/offices/[slug]/page';
import AboutPage from '@/app/[locale]/about/page';
import { aboutPhotos } from '@/lib/about-content';
import { officeContent } from '@/lib/office-content';
import { OfficeMap } from '@/components/offices/office-map';
import { regions } from '@/components/offices/office-map-data';
import paths from '@/components/offices/us-state-paths.json';
import { featuredOffices, getOffice, officeAddress, officeHours, officeMapEmbed, offices, otherContacts, phoneHref } from '@/lib/contact';
import { contactContent } from '@/lib/contact-content';
import { publicApplicationHref } from '@/lib/public-application';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

vi.mock('server-only', () => ({}));
const translations = vi.hoisted(() => vi.fn());
vi.mock('next-intl/server', () => ({ getTranslations: translations, setRequestLocale: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) => locale === 'en' ? href : '/' + locale + href,
}));

it.each(['en', 'zh', 'es'] as const)('shows only email guidance and the optional phone line before the office map in %s', async locale => {
  const messages = { en, zh, es }[locale];
  const copy = contactContent[locale];
  translations.mockResolvedValue(createTranslator({ locale, messages }));
  const { props } = await ContactPage({ params: Promise.resolve({ locale }) });
  expect(props.title).toBe(copy.title);
  expect(props.actions).toEqual([]);
  expect(props.nav).toEqual([]);
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {props.heroDescription}{props.children}
    </NextIntlClientProvider>,
  );
  expect(html).not.toContain('data-rail-card');
  expect(html.match(/<details\b/g)).toHaveLength(1);
  expect(html).not.toMatch(/<details[^>]*\bopen\b/);
  expect(html).not.toContain(copy.labels.directions);
  expect(html).not.toContain('google.com/maps/search');
  expect(html.indexOf('id="office-details"')).toBeLessThan(html.indexOf('id="other"'));
  expect(html).toContain(copy.emailInstructions);
  expect(html).not.toMatch(/无需寄送原件|No originals needed|No necesita enviar los originales/i);
  for (const id of ['how', 'offices', 'other', 'bj', 'other-contact']) expect(html).toContain(`id="${id}"`);
  const [summary, international] = html.split('<details')[1].split('</details>')[0].split('</summary>');
  expect(summary).toContain(copy.other.heading);
  expect(international).toContain('id="other"');
  expect(international).toContain('id="bj"');
  expect(international).toContain('id="other-contact"');
  expect(international).not.toContain(copy.evaluationPrompt);
  expect(international).toContain(copy.offices.bj.name);
  expect(international).toContain(officeAddress(getOffice('bj'), locale));
  expect(international).toContain(getOffice('bj').qq);
  expect(international).toContain(copy.other.taiyuan);
  expect(international).not.toContain('<iframe');
  const { spanish, taiyuan } = otherContacts;
  expect(html.includes(phoneHref(spanish.phone))).toBe(locale === 'es');
  const closing = html.split('id="other-contact"')[1];
  expect(closing).toContain(copy.other.notice);
  expect(closing).toContain(phoneHref(taiyuan.phone));
  expect(closing).toContain(phoneHref(taiyuan.mobile));
  expect(closing).toContain(`mailto:${taiyuan.email}`);
  expect(closing).toContain(copy.evaluationPrompt);
  expect(closing).toContain(`href="${publicApplicationHref(locale, 'evaluation')}"`);
});

it('assigns each state and DC once, with separate northern and southern California areas', () => {
  const covered = regions.flatMap(region => region.states);
  expect(covered).toHaveLength(52);
  expect([...covered].sort()).toEqual(Object.keys(paths).sort());
  const byState = Object.fromEntries(regions.flatMap(({ id, states }) => states.map(state => [state, id])));
  expect(byState).toMatchObject({
    CA_N: 'sf', WA: 'sf', CA_S: 'la', TX: 'la', KS: 'la', MA: 'boston', MN: 'boston',
    NY: 'nyc', IL: 'nyc', DC: 'nyc', FL: 'miami', GA: 'miami',
  });
});

it.each(['en', 'zh', 'es'] as const)('reuses the directory with scoped links and verified addresses inside Ava in %s', locale => {
  const content = contactContent[locale];
  for (const { id } of regions) {
    const office = getOffice(id);
    const html = renderToStaticMarkup(<OfficeMap variant="ava" idPrefix="ava" content={content}
      locale={locale} selected={id} onSelect={() => {}} />);
    expect(html.match(/role="tab"/g)).toHaveLength(5);
    expect(html).not.toContain('data-office="bj"');
    expect(html).not.toContain(content.offices.bj.name);
    expect(html).toContain('id="ava-office-details"');
    expect(html).toContain('id="ava-' + office.id + '-title"');
    expect(html).toContain((locale === 'en' ? '' : '/' + locale) + '/contact#' + office.id);
    expect(html).toContain(officeAddress(office, locale));
    expect(html).toContain(encodeURIComponent(office.address));
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('href="#');
    if (office.id === 'sf') expect(html).toContain(content.offices.sf.visitNote);
    if (office.id === 'boston') expect(html).toContain('12:30');
  }
});

it.each(['en', 'zh', 'es'] as const)('keeps %s office contacts and anchors available before hydration', locale => {
  const c = contactContent[locale];
  const html = renderToStaticMarkup(<OfficeMap content={c} locale={locale} />);
  expect(regions.map(({ id }) => id).sort()).toEqual(
    offices.filter(office => office.postalAddress.addressCountry === 'US').map(({ id }) => id).sort(),
  );
  expect(html).toContain(c.map.title);
  expect(html).toContain(c.map.note);
  expect(html).not.toContain('data-office="bj"');
  expect(html).not.toContain(c.offices.bj.name);
  expect(html).not.toContain('<iframe');
  expect(html).toContain('id="la" data-default="true"');
  expect(html).toContain('aria-controls="office-details"');
  for (const { id } of regions) {
    const office = getOffice(id);
    expect(html).toContain(`href="#${id}"`);
    expect(html.match(new RegExp(` id="${id}"`, 'g'))).toHaveLength(1);
    expect(html).toContain(c.map.cities[id]);
    const card = html.split(`id="${id}"`)[1].split('</article>')[0];
    expect(card).toContain(officeAddress(office, locale));
    for (const phone of office.phones) expect(card).toContain(`href="${phoneHref(phone)}"`);
    for (const email of office.emails) expect(card).toContain(`href="mailto:${email}"`);
    for (const channel of [office.wechat, office.whatsapp, office.tollFreeChina, office.fax]) {
      if (channel) expect(card).toContain(channel);
    }
    if (office.whatsapp) expect(card).toContain('href="https://wa.me/');
    if (office.hours) expect(card).toContain(officeHours(office, locale));
    if (id === 'sf') expect(card).toContain(c.offices.sf.visitNote);
    if (id === 'miami') expect(card).toContain(c.offices.miami.title);
  }
});

it.each(['en', 'zh', 'es'] as const)('uses the U.S. office address and %s locale in the Google map URL', locale => {
  for (const { id } of regions) {
    const office = getOffice(id);
    const map = new URL(officeMapEmbed(office, locale));
    expect(map.origin + map.pathname).toBe('https://www.google.com/maps');
    expect(map.searchParams.get('output')).toBe('embed');
    expect(map.searchParams.get('q')).toBe(office.address);
    expect(map.searchParams.get('hl')).toBe(locale === 'zh' ? 'zh-CN' : locale);
  }
});

it.each(['en', 'zh', 'es'] as const)('renders a single office and its map without the city selector in %s', locale => {
  const content = contactContent[locale];
  const office = getOffice('boston');
  const html = renderToStaticMarkup(<OfficeMap variant="single" office="boston" content={content} locale={locale} />);
  expect(html).toContain(content.offices.boston.name);
  expect(html).toContain(officeHours(office, locale));
  expect(html).toContain(officeMapEmbed(office, locale).replaceAll('&', '&amp;'));
  expect(html).not.toContain('data-office-glass');
  expect(html).not.toContain(content.offices.la.name);
});

it.each(['en', 'zh', 'es'] as const)('shows only the selected office and only U.S. maps on %s office pages', async locale => {
  const content = contactContent[locale];
  const messages = { en, zh, es }[locale];
  for (const office of featuredOffices) {
    const { props } = await OfficePage({ params: Promise.resolve({ locale, slug: office.slug! }) });
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">{props.children}</NextIntlClientProvider>,
    ).split('id="contact"')[1].split('</section>')[0];
    expect(html).toContain(`id="${office.id}"`);
    expect(html).toContain(content.offices[office.id].title);
    expect(html).toContain(officeAddress(office, locale));
    expect(html).not.toContain('<details');
    expect(html).not.toContain('data-office-glass');
    expect(html).not.toContain('google.com/maps/search');
    expect(html).not.toContain('/offices/');
    if (office.id === 'bj') {
      expect(html).not.toContain('<iframe');
      expect(html).toContain(office.qq);
    } else {
      expect(html.match(/<iframe/g)).toHaveLength(1);
      expect(html).toContain(officeMapEmbed(office, locale).replaceAll('&', '&amp;'));
      expect(html).toContain('loading="lazy"');
    }
    for (const phone of office.phones) expect(html).toContain(phoneHref(phone));
    for (const email of office.emails) expect(html).toContain(`mailto:${email}`);
    if (office.hours) expect(html).toContain(officeHours(office, locale));
    if (office.wechat) {
      expect(html).toContain(office.wechat);
      expect(html).toContain(content.map.copyId);
    }
  }
});

it.each(['en', 'zh', 'es'] as const)('shares the %s compact map above the original About photos', async locale => {
  const messages = { en, zh, es }[locale];
  translations.mockResolvedValue(createTranslator({ locale, messages }));
  const { props } = await AboutPage({ params: Promise.resolve({ locale }) });
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">{props.children}</NextIntlClientProvider>,
  ).split('id="photos"')[1].split('</section>')[0];
  expect(html).toContain('data-variant="compact"');
  expect(html).not.toContain('<iframe');
  for (const { id } of regions) {
    expect(html).toContain(`id="photos-${id}"`);
    expect(html).toContain(`mailto:${getOffice(id).emails[0]}?subject=${encodeURIComponent(officeContent[locale].quote)}`);
  }
  for (const photo of aboutPhotos) {
    expect(html).toContain(`href="${photo.src}"`);
    expect(html.indexOf(photo.src)).toBeGreaterThan(html.indexOf('data-office-glass'));
  }
});
