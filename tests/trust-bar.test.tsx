import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { InstitutionCarousel } from '@/components/institution-carousel';
import { TrustBar } from '@/components/trust-bar';
import { homeInstitutions } from '@/lib/institutions';
import { organizationFacts } from '@/lib/organization';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

vi.mock('@/i18n/navigation', () => ({ getPathname: ({ href }: { href: string }) => href }));

it.each(['en', 'zh', 'es'] as const)('renders localized trust facts and a review destination in %s', locale => {
  const messages = { en, zh, es }[locale];
  const render = (reviewsHref?: string) => renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <TrustBar reviewsHref={reviewsHref} />
    </NextIntlClientProvider>,
  );
  const html = render('#reviews');
  expect(html.match(/<li>/g)).toHaveLength(5);
  expect(html).toContain(messages.home.facts.memberSince.replace('{year}', organizationFacts.ataMemberSince));
  expect(html).toContain(messages.home.facts.bbbRating);
  expect(html).toContain(`href="${organizationFacts.ataProfile}"`);
  expect(html).toContain('href="#reviews"');
  expect(render()).toContain(`href="${organizationFacts.googleReviews}"`);
});

it('keeps the same accessible logos in one compact row or two standard rows', () => {
  for (const variant of ['compact', 'logos', 'home', 'embedded'] as const) {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <InstitutionCarousel variant={variant} contactLabel="Contact" />
      </NextIntlClientProvider>,
    );
    const rows = variant === 'compact' || variant === 'logos' ? 1 : 2;
    expect(html.match(/tabindex="0"/gi)).toHaveLength(rows);
    expect(html.match(/<ul [^>]*aria-hidden="true"/g)).toHaveLength(rows);
    const names = Array.from(html.matchAll(/alt="([^"]+)"/g), match => match[1].replaceAll('&#x27;', "'"));
    expect(names).toEqual(homeInstitutions.map(institution => institution.name));
    if (variant === 'compact') {
      expect(html).not.toContain(en.home.institutions.logos);
      expect(html).not.toContain('<a ');
    }
    if (variant === 'logos') {
      expect(html).toContain('href="/evaluation"');
      expect(html).toContain('aria-label="' + en.home.services.learn + '"');
      expect(html).not.toContain(en.home.institutions.text);
      expect(html).not.toContain(en.home.institutions.explore);
    }
  }
});
