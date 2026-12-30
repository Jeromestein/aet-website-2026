import { Readable } from 'node:stream';
import { NextIntlClientProvider } from 'next-intl';
import { isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { ContactButton, ContactUsLink } from '@/components/ui/contact-us-link';
import { ArticleAction } from '@/components/blog/article-action';
import { getOffice, phoneHref } from '@/lib/contact';

vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) => locale === 'en' ? href : '/' + locale + href,
}));

it.each(['en', 'zh', 'es'] as const)('localizes only the contact button and preserves overrides in %s', async locale => {
  const { default: messages } = await import(`../messages/${locale}.json`);
  const contact = locale === 'en' ? '/contact' : `/${locale}/contact`;
  const email = `mailto:${getOffice('boston').emails[0]}`;
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <ContactUsLink />
      <ContactUsLink href="#contact">{messages.pricing.quote}</ContactUsLink>
      <ContactUsLink href={email}>{messages.pricing.quote}</ContactUsLink>
      <ContactUsLink href={phoneHref(getOffice('la').phones[0])}>{messages.certifiedTranslationHero.call}</ContactUsLink>
      <p><a href={contact}>{messages.home.contact}</a></p>
    </NextIntlClientProvider>,
  );
  const buttons = html.match(/<a [^>]*data-contact-action="message".*?<\/a>/gs);
  expect(buttons).toHaveLength(3);
  expect(buttons![0]).toContain(`href="${contact}"`);
  expect(buttons![0]).toContain(messages.home.contact);
  expect(buttons![1]).toContain('href="#contact"');
  expect(buttons![2]).toContain(`href="${email}"`);
  expect(buttons![2]).toContain(messages.pricing.quote);
  const call = html.match(/<a [^>]*data-contact-action="phone".*?<\/a>/s)?.[0];
  expect(call).toContain(`href="${phoneHref(getOffice('la').phones[0])}"`);
  expect(call).toContain(messages.certifiedTranslationHero.call);
  expect(html).toContain(`<p><a href="${contact}">${messages.home.contact}</a></p>`);
});

it('keeps a single native anchor around a tracked article phone action', () => {
  const number = getOffice('boston').phones[0];
  const html = renderToStaticMarkup(
    <ContactButton kind="phone">
      <ArticleAction href={phoneHref(number)} tracking={{
        event: 'blog_contact_click', article_slug: 'example', article_locale: 'en', method: 'phone', placement: 'closing',
      }}>{number}</ArticleAction>
    </ContactButton>,
  );
  expect(html.match(/<a /g)).toHaveLength(1);
  expect(html).not.toContain('<button');
  expect(html).toContain('data-contact-action="phone"');
  expect(html).toContain('data-glass-host');
  expect(html).toContain(`href="${phoneHref(number)}"`);
});

it('prerenders the campaign phone link when React streams the anchor separately', async () => {
  // A reduced Flight payload from /fce-google/. $L1 defers the anchor to row 1.
  const { createFromNodeStream } = require('next/dist/compiled/react-server-dom-turbopack/client.node');
  const href = phoneHref(getOffice('la').phones[0]);
  const anchor = ['$', 'a', null, { href, className: 'rounded-lg', children: 'Free Estimate' }];
  const stream = Readable.from(['0:{"children":"$L1"}\n', `1:${JSON.stringify(anchor)}\n`]);
  const { children } = await createFromNodeStream(stream, { moduleMap: null, moduleLoading: null });
  expect(isValidElement(children)).toBe(false);

  const html = renderToStaticMarkup(<ContactButton kind="phone">{children}</ContactButton>);
  expect(html.match(/<a /g)).toHaveLength(1);
  expect(html).toContain(`href="${href}"`);
  expect(html).toContain('data-glass-host');
  expect(html).toContain('Free Estimate');
  expect(html).toContain('rounded-lg');
  expect(html).not.toContain('rounded-full');
});

it('rejects missing, text and array children in asChild mode', () => {
  const error = /single React element/;
  expect(() => renderToStaticMarkup(<GlassButton asChild />)).toThrow(error);
  expect(() => renderToStaticMarkup(<GlassButton asChild>Call</GlassButton>)).toThrow(error);
  expect(() => renderToStaticMarkup(<GlassButton asChild>{[<a key="one" />]}</GlassButton>)).toThrow(error);
  expect(() => renderToStaticMarkup(<GlassButton asChild><a /><a /></GlassButton>)).toThrow(error);
});
