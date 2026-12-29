import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { TestimonialCarousel } from '@/components/testimonial-carousel';
import reviews from '@/components/testimonials.json';
import { aboutContent } from '@/lib/about-content';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

it.each(['en', 'zh', 'es'] as const)('shares localized reviews while keeping distinct section IDs in %s', locale => {
  const messages = { en, zh, es }[locale];
  const copy = messages.home.testimonials;
  const render = (id: string, variant: 'home' | 'embedded', title?: string) => renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <TestimonialCarousel id={id} variant={variant} title={title} />
    </NextIntlClientProvider>,
  );
  const home = render('stories', 'home');
  const embedded = render('testimonials', 'embedded');
  const aboutTitle = aboutContent[locale].sections.testimonials;
  const about = render('testimonials', 'embedded', aboutTitle);
  expect(embedded).toContain(copy.title);
  expect(about).toContain(`<h2 id="testimonials-title">${aboutTitle}</h2>`);
  expect(home).toContain(copy.eyebrow);
  expect(embedded).not.toContain(copy.eyebrow);
  for (const [id, html] of [['stories', home], ['testimonials', embedded]]) {
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain(`aria-labelledby="${id}-title"`);
    expect(html).toContain(`id="${id}-title"`);
    expect(html).toContain(`id="${id}-rail"`);
    expect(html.split(copy.translated).length - 1).toBe(locale === 'en' ? 0 : reviews.length);
  }
  const articles = (html: string) => html.match(/<article\b.*?<\/article>/gs);
  expect(articles(home)).toHaveLength(reviews.length);
  expect(articles(embedded)).toEqual(articles(home));
  expect(articles(about)).toEqual(articles(home));
});
