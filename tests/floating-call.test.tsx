import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { callOffset } from '@/components/floating-call';
import { SiteFooter } from '@/components/site-footer';
import { getOffice, phoneHref } from '@/lib/contact';

vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ href }: { href: string }) => href,
}));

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
