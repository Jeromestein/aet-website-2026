import type { ReactNode } from 'react';
import { authoredBlogCopy as copy } from '@/lib/authored-blog-copy';
import type { AuthoredPost } from '@/lib/authored-blog-posts';
import { contactPath } from '@/lib/contact';
import { ContactButton } from '@/components/ui/contact-us-link';
import { renderContactReferences } from '@/lib/contact-html';
import { absoluteUrl } from '@/lib/seo';
import { ArticleAction } from './article-action';
import { ArticleAiLinks } from './article-ai-links';
import { ArticleFigure } from './article-figure';
import { ArticleInquiry } from './article-inquiry';
import styles from './article.module.css';
import authoredStyles from './authored-article.module.css';

export function AuthoredIntro({ post }: { post: AuthoredPost }) {
  const { slug, locale, reviewedAt } = post;
  const reviewedDate = new Intl.DateTimeFormat(locale, {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${reviewedAt}T12:00:00Z`));

  return (
    <div className={authoredStyles.intro} lang={locale}>
      <p>{post.introduction}</p>
      <div className={authoredStyles.actions}>
        <ContactButton>
          <ArticleAction href={contactPath(locale, post.inquiry.office)}
            tracking={{ event: 'blog_contact_click', article_slug: slug, article_locale: locale, method: 'contact_page', placement: 'intro' }}>
            {copy.primary}
          </ArticleAction>
        </ContactButton>
        <a className={authoredStyles.secondary} href="#documents">{copy.documents}</a>
      </div>
      <span className={authoredStyles.reviewed}>{copy.reviewed} <time dateTime={reviewedAt}>{reviewedDate}</time></span>
    </div>
  );
}

export function AuthoredArticle({ post, children }: { post: AuthoredPost; children: ReactNode }) {
  const { slug, locale } = post;
  return (
    <article aria-label={post.title} lang={locale}>
      <ArticleAiLinks slug={slug} question={post.aiQuestion} locale={locale} canonicalUrl={absoluteUrl(`/blog/${slug}`)} />
      {children}
      {post.leadImage && <ArticleFigure image={post.leadImage} lead />}
      <div className={`${styles.imported} ${authoredStyles.prose}`}>
        {post.sections.map(section => (
          <section id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
            <h2 id={`${section.id}-title`}>{section.title}</h2>
            <div dangerouslySetInnerHTML={{ __html: renderContactReferences(section.html, locale) }} />
            {section.image && <ArticleFigure image={section.image} />}
          </section>
        ))}
      </div>
      <ArticleInquiry post={post} locale={locale} />
    </article>
  );
}
