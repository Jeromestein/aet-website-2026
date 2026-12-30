import reviews from '@/components/testimonials.json';
import type { Locale } from '@/i18n/routing';

type Placement = keyof typeof reviews | 'mixed';
const limit = 12;

// Each category is curated in display order, with personal photos first.
function selection(placement: Placement) {
  const { evaluation, translation, interpretation } = reviews;
  if (placement === 'mixed') return [
    ...evaluation.slice(0, 3),
    ...translation.slice(0, 2),
    ...evaluation.slice(3, 6),
    translation[2],
    ...evaluation.slice(6, 8),
    interpretation[0],
  ];
  if (placement === 'interpretation') return [...interpretation, ...translation].slice(0, limit);
  return reviews[placement].slice(0, limit);
}

// Only send the selected language and cards to the client.
export function getTestimonials(locale: Locale, placement: Placement) {
  return selection(placement).map(({ name, image, reviewUrl, original, excerpt, ...copy }) => ({
    name, image, reviewUrl, text: copy[locale],
    note: original === 'zh'
      ? locale === 'zh' ? undefined : 'translatedFromChinese'
      : excerpt ? 'excerpt' : locale !== 'en' ? 'translated' : undefined,
  }));
}

export type Testimonial = ReturnType<typeof getTestimonials>[number];
