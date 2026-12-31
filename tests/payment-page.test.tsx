import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider, createTranslator } from 'next-intl';
import { expect, it, vi } from 'vitest';
import PaymentPage from '@/app/[locale]/payment/page';
import { paymentContent } from '@/lib/payment';
import en from '@/messages/en.json';
import zh from '@/messages/zh.json';
import es from '@/messages/es.json';

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ connection: vi.fn() }));
vi.mock('@/lib/stripe', () => ({ stripeAvailable: () => true, stripePaymentMode: () => 'test' }));
const translate = vi.hoisted(() => vi.fn());
vi.mock('next-intl/server', () => ({ getTranslations: translate, setRequestLocale: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({ getPathname: () => '/contact' }));

it.each(['en', 'zh', 'es'] as const)('starts the %s checkout without a payee or transfer instructions', async locale => {
  const messages = { en, zh, es }[locale];
  translate.mockResolvedValue(createTranslator({ locale, messages }));
  const { props } = await PaymentPage({ params: Promise.resolve({ locale }) });
  expect(props.actions).toEqual([]);
  expect(props.nav).toEqual([]);
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {props.children}
    </NextIntlClientProvider>,
  );
  const c = paymentContent[locale];
  expect(html).toContain(c.checkout.chooseOffice);
  expect(html).toMatch(/<button [^>]*id="pay-office"[^>]*>/);
  expect(html.match(/role="combobox"/g)).toHaveLength(2);
  expect(html.match(/role="tab"/g)).toHaveLength(3);
  for (const id of ['card-payment', 'other-methods', 'deposit-check', 'payment-security', 'shipping']) {
    expect(html.match(new RegExp(`id="${id}"`, 'g'))).toHaveLength(1);
  }
  expect(html).toMatch(/<input [^>]*name="office"[^>]*value=""/);
  expect(html).not.toMatch(/zelle-bank-info|zelle-info\.png|name="service2"/);
  expect(html).not.toContain(c.alternatives.fields['Routing No.']);
  expect(html).toContain(c.checkout.summary);
  expect(html).toMatch(/<button [^>]*type="submit"[^>]*disabled/);
  expect(html).toContain(c.sections.shipping);
  expect(html).toContain(c.shipping.note);
});
