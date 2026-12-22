import { NextIntlClientProvider, createTranslator } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ShippingOptions } from '@/components/pricing/shipping-options';
import { shipping } from '@/lib/pricing';
import { formatPrice, formatTurnaround } from '@/lib/pricing-format';

describe.each(['en', 'zh', 'es'])('Shipping options in %s', locale => {
  it('keeps both groups, catalog values and mobile labels in sync across service and payment pages', async () => {
    const { default: messages } = await import(`../messages/${locale}.json`);
    const { default: payment } = await import(`../content/payment/${locale}.json`);
    const t = createTranslator({ locale, messages, namespace: 'pricing' });
    const render = (onPayment: boolean) => renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
        <ShippingOptions {...(onPayment && { heading: payment.sections.shipping, methodNames: payment.shipping.methods })}>
          <p>Page-specific note</p>
        </ShippingOptions>
      </NextIntlClientProvider>,
    );
    const service = render(false);
    const pay = render(true);
    expect(service).toContain('<div id="shipping">');
    expect(pay).toContain('<section id="shipping"');
    expect(pay).toContain(`<h2 id="shipping-title">${payment.sections.shipping}</h2>`);
    for (const html of [service, pay]) {
      expect(html.match(/id="shipping"/g)).toHaveLength(1);
      expect(html).toContain('<details id="shipping-options"');
      expect(html).toContain(`<summary>${t('shippingToggle')}</summary>`);
      expect(html).toContain('<p>Page-specific note</p>');
      const tables = html.match(/<table .*?<\/table>/g) ?? [];
      expect(tables).toHaveLength(2);
      expect(html.match(/<th scope="row">/g)).toHaveLength(shipping.length);
      for (const [index, group] of ['domestic', 'international'].entries()) {
        const table = tables[index];
        expect(table).toContain(`>${t('shippingGroups.' + group)}</caption>`);
        const rates = shipping.filter(rate => rate.id.startsWith(group));
        const rows = table.match(/<tr><th scope="row">.*?<\/tr>/g) ?? [];
        expect(rows).toHaveLength(rates.length);
        rates.forEach((rate, i) => {
          const name = html === pay ? payment.shipping.methods[rate.id] : t('services.' + rate.label);
          expect(rows[i]).toContain(`<th scope="row">${name}</th>`);
          const cells = Array.from(rows[i].matchAll(/data-label="([^"]+)">([^<]+)<\/td>/g), m => m.slice(1));
          expect(cells).toEqual([
            [t('columns.shippingFee'), formatPrice(rate.price, locale, t)],
            [t('columns.shippingTime'), formatTurnaround(rate.turnaround!, t)],
            [t('columns.tracking'), t(rate.tracking ? 'format.yes' : 'format.no')],
          ]);
        });
      }
    }
  });
});
