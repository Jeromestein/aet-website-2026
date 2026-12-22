import inventory from '@/content/blog/articles.json';
import titles from '@/content/blog/titles.json';
import dates from '@/content/blog/dates.json';
import authored from '@/content/blog/authored/articles.json';

export const topics = ['translation', 'evaluation', 'interpretation', 'expert'] as const;
export type BlogTopic = typeof topics[number];
export type BlogArticle = { slug: string; title: string; topic: BlogTopic; city: string | null; path: string };
export const pilotSlug = 'boston-foreign-credential-evaluation-services';
const migratedArticles = (inventory as BlogArticle[]).map(article => ({
  ...article, title: titles[article.slug as keyof typeof titles] ?? article.title,
  publishedAt: dates[article.slug as keyof typeof dates] ?? null,
}));
const authoredArticles = authored as (BlogArticle & { publishedAt: string | null })[];
export const articles = [...migratedArticles, ...authoredArticles]
  .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
export const articleUrl = (article: BlogArticle) => `/blog/${article.slug}`;

export const blogCopy = {
  title: 'Credential Evaluation Guides', eyebrow: 'AET Blog',
  description: 'Understand your foreign credentials in the U.S. Explore evaluation purposes, report types, and the next steps for your education or career.',
  featured: 'Featured guide', featuredDescription: 'Explore why credential evaluation matters and the differences between document-by-document, course-by-course, and professional experience evaluations.',
  other: 'Other topics', returnEvaluation: 'Back to credential evaluation',
  heading: 'Credential Evaluation Articles', all: 'All Topics', search: 'Search articles',
  placeholder: 'Search by title or city', clearSearch: 'Clear search', read: 'Read article',
  empty: 'No articles found', emptyHint: 'Try another title, city, or topic.', reset: 'Clear filters',
  general: 'General guide',
  topics: { translation: 'Translation', evaluation: 'Credential evaluation', interpretation: 'Interpretation', expert: 'Expert Opinion Letters' },
};
export type BlogCopy = typeof blogCopy;
