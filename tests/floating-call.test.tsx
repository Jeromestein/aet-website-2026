import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { GET } from '@/app/api/call-office/route';
import { callOffset } from '@/components/floating-call';
import { SiteFooter } from '@/components/site-footer';
import { getOffice, phoneHref } from '@/lib/contact';
import { avaPageType } from '@/lib/public-pages';
import { isAdsMarketingPage } from '@/lib/openai-ads';

vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ href }: { href: string }) => href,
}));

it.each(['', '/en', '/zh', '/es'])('allows customer help independently of ad tracking under "%s"', prefix => {
  for (const page of ['/payment', '/application', '/status']) {
    for (const suffix of ['', '/']) {
      const path = prefix + page + suffix;
      expect(avaPageType(path)).toBe('form');
      expect(isAdsMarketingPage(path)).toBe(false);
    }
  }
  for (const page of ['/', '/evaluation', '/contact', '/blog/article', '/offices/boston']) {
    expect(avaPageType(prefix + page)).toBe('information');
  }
  for (const page of ['/payment/result', '/pay/token', '/application/success', '/status/private',
    '/documents', '/admin/CRM', '/unknown']) {
    expect(avaPageType(prefix + page)).toBeNull();
  }
});

it.each([
  ['US', 'MA', 'Boston', 'boston'],
  ['US', 'NY', 'New%20York', 'boston'],
  ['US', 'NY', 'New+York+City', 'boston'],
  ['us', 'ny', 'NYC', 'boston'],
  ['US', 'NY', 'Manhattan', 'boston'],
  ['US', 'NY', 'Brooklyn', 'boston'],
  ['US', 'NY', 'Queens', 'boston'],
  ['US', 'NY', 'Bronx', 'boston'],
  ['US', 'NY', 'The Bronx', 'boston'],
  ['US', 'NY', 'Staten%20Island', 'boston'],
  ['US', 'MA', 'Cambridge', 'la'],
  ['US', 'MA', 'Malden', 'la'],
  ['US', 'NY', 'Albany', 'la'],
  ['US', 'NY', 'Boston', 'la'],
  ['US', 'NJ', 'West New York', 'la'],
  ['US', 'CA', 'Irvine', 'la'],
  ['GB', 'MA', 'Boston', 'la'],
  ['US', 'NY', 'New%York', 'la'],
  ['US', '', 'Boston', 'la'],
  ['US', 'NY', '', 'la'],
  ['', '', '', 'la'],
])('routes %s / %s / %s to %s without sharing a cached result', async (country, state, city, office) => {
  const headers = new Headers();
  if (country) headers.set('x-vercel-ip-country', country);
  if (state) headers.set('x-vercel-ip-country-region', state);
  if (city) headers.set('x-vercel-ip-city', city);
  const response = GET(new Request('https://example.org/api/call-office', { headers }));
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(await response.json()).toEqual({ office });
});

it.each(['en', 'zh', 'es'] as const)('renders one localized Irvine dial link without JavaScript in %s', async locale => {
  const { default: messages } = await import(`../messages/${locale}.json`);
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <SiteFooter />
    </NextIntlClientProvider>,
  );
  const phone = getOffice('la').phones[0];
  const links = html.match(/<a [^>]*href="tel:[^>]+>/g);
  expect(links).toHaveLength(1);
  expect(links![0]).toContain('data-glass-host');
  expect(links![0]).toContain('data-contact-action="floating"');
  expect(links![0]).toContain(`href="${phoneHref(phone)}"`);
  expect(links![0]).toContain(`aria-label="${messages.footer.callIrvine.replace('{phone}', phone)}"`);
});

it('stays above the mobile guide and clears stacked actions in either order', () => {
  const guide = { left: 194, top: 780, right: 374, bottom: 828 };
  const button = { left: 20, top: 790, right: 370, bottom: 838 };
  const field = { ...button, top: 732, bottom: 780 };
  expect(callOffset(720, 326, 48, [guide])).toBe(0);
  for (const order of [[field, button], [button, field]]) {
    expect(callOffset(780, 326, 48, order)).toBe(-104);
  }
});

it('yields to crowded controls and the header on short screens', () => {
  const card = { top: 490, left: 20, bottom: 844, right: 370 };
  expect(callOffset(780, 326, 48, [card])).toBeNull();
  expect(callOffset(160, 326, 48, [{ ...card, top: 140 }])).toBeNull();
});

it('checks the full width of Ask Ava without moving the dock by its width', () => {
  const nearAva = { left: 230, right: 290, top: 780, bottom: 820 };
  expect(callOffset(780, 180, 48, [nearAva], 194)).toBe(-56);
});
