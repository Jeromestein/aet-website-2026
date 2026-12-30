import { existsSync } from 'node:fs';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { TestimonialCarousel } from '@/components/testimonial-carousel';
import { getTestimonials } from '@/lib/testimonials';
import reviews from '@/components/testimonials.json';
import { aboutContent } from '@/lib/about-content';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import zh from '@/messages/zh.json';

const all = Object.values(reviews).flat();

it('preserves the office, source and local Google avatar for each author', () => {
  for (const key of ['name', 'image', 'reviewUrl'] as const) {
    expect(new Set(all.map(review => review[key])).size).toBe(all.length);
  }
  for (const review of all) {
    expect(existsSync('public' + review.image), review.name).toBe(true);
    expect(review.office).toBeTruthy();
    expect(review.reviewUrl).toMatch(/^https:\/\/(share\.google|www\.google\.com\/maps)\//);
  }
});

it.each(['en', 'zh', 'es'] as const)('renders twelve localized, undated reviews per placement in %s', locale => {
  const messages = { en, zh, es }[locale];
  const copy = messages.home.testimonials;
  for (const placement of ['mixed', 'evaluation', 'translation', 'interpretation'] as const) {
    const cards = getTestimonials(locale, placement);
    const names = cards.map(card => card.name);
    expect(new Set(names).size).toBe(12);
    const distribution = [reviews.evaluation, reviews.translation, reviews.interpretation]
      .map(group => group.filter(review => names.includes(review.name)).length);
    if (placement === 'mixed') expect(distribution).toEqual([8, 3, 1]);
    if (placement === 'evaluation') expect(distribution).toEqual([12, 0, 0]);
    if (placement === 'translation') expect(distribution).toEqual([0, 12, 0]);
    if (placement === 'interpretation') {
      expect(names.slice(0, 5)).toEqual(reviews.interpretation.map(review => review.name));
      expect(distribution).toEqual([0, 7, 5]);
    }
    if (placement === 'mixed' || placement === 'evaluation') {
      expect(names.slice(0, 3)).toEqual(['Gabriella TenNapel', 'Arijit Roy', 'zaldy magpayo']);
    }
    const render = (id: string, title?: string) => renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
        <TestimonialCarousel id={id} variant={id === 'stories' ? 'home' : 'embedded'} title={title} reviews={cards} />
      </NextIntlClientProvider>,
    );
    const id = placement === 'mixed' ? 'stories' : 'testimonials';
    const html = render(id);
    if (placement === 'mixed') {
      const title = aboutContent[locale].sections.testimonials;
      const about = render('testimonials', title);
      expect(about).toContain(`<h2 id="testimonials-title">${title}</h2>`);
      expect(about.match(/<article\b.*?<\/article>/gs)).toEqual(html.match(/<article\b.*?<\/article>/gs));
      expect(html).toContain(copy.eyebrow);
    } else expect(html).not.toContain(copy.eyebrow);
    expect(html).toContain(`id="${id}-rail"`);
    expect(html).toContain(`aria-labelledby="${id}-title"`);
    expect(html).toContain('src="/images/testimonials/google-wordmark.png"');
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).toContain(copy.moreLabel);
    const articles = html.match(/<article\b.*?<\/article>/gs)!;
    expect(articles).toHaveLength(12);
    cards.forEach((card, i) => {
      const source = all.find(review => review.name === card.name)!;
      expect(card.text).toBe(source[locale]);
      expect(articles[i]).toContain('data-rail-card');
      expect(articles[i]).toContain('data-glass-host');
      expect(articles[i]).toContain('--glass-card-tint:0%');
      expect(articles[i]).toContain(`src="${card.image}"`);
      expect(articles[i]).toContain(`cite="${card.reviewUrl}"`);
      expect(articles[i]).not.toMatch(/<time|\b20\d\d\b|years? ago|<a /);
      if (source.original === 'zh' && locale !== 'zh') expect(articles[i]).toContain(copy.translatedFromChinese);
      if (source.original === 'en' && source.excerpt) expect(articles[i]).toContain(copy.excerpt);
    });
  }
});
