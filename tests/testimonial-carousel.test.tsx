import { existsSync } from 'node:fs';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { TestimonialCarousel } from '@/components/testimonial-carousel';
import reviews from '@/components/testimonials.json';
import { aboutContent } from '@/lib/about-content';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

const excerpts = reviews.filter(review => review.reviewUrl);

it('pairs each testimonial with a distinct local avatar and each Google excerpt with its source', () => {
  expect(reviews).toHaveLength(12);
  expect(new Set(reviews.map(review => review.name)).size).toBe(reviews.length);
  expect(new Set(reviews.map(review => review.image)).size).toBe(reviews.length);
  for (const review of reviews) {
    expect(existsSync(`public${review.image}`), review.name).toBe(true);
  }
  expect(excerpts).toHaveLength(7);
  expect(new Set(excerpts.map(review => review.reviewUrl)).size).toBe(excerpts.length);
});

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
  for (const [id, html] of [['stories', home], ['testimonials', embedded], ['testimonials', about]]) {
    expect(html).toContain('src="/images/testimonials/google-wordmark.png"');
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).toContain(copy.moreLabel);
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain(`aria-labelledby="${id}-title"`);
    expect(html).toContain(`id="${id}-title"`);
    expect(html).toContain(`id="${id}-rail"`);
    expect(html.split(copy.excerpt).length - 1).toBe(excerpts.length);
    expect(html.split(`>${copy.translated}<`).length - 1).toBe(locale === 'en' ? 0 : reviews.length - excerpts.length);
  }
  const articles = (html: string) => html.match(/<article\b.*?<\/article>/gs);
  const cards = articles(home)!;
  expect(cards).toHaveLength(reviews.length);
  expect(cards[0]).toContain('North American Economic Herald');
  expect(cards[1]).toContain('Andrew Ryan');
  expect(cards[2]).toContain('zaldy magpayo');
  expect(cards.at(-3)).toContain('xiao h');
  reviews.forEach((review, index) => {
    expect(cards[index]).toContain('data-rail-card');
    expect(cards[index]).toContain('data-glass-host');
    expect(cards[index]).toContain('--glass-card-tint:0%');
    expect(cards[index]).toContain(`src="${review.image}"`);
    expect(cards[index]).not.toContain('<a ');
    if (review.reviewUrl) {
      expect(cards[index]).toContain(`cite="${review.reviewUrl}"`);
    }
  });
  expect(articles(embedded)).toEqual(cards);
  expect(articles(about)).toEqual(cards);
});
