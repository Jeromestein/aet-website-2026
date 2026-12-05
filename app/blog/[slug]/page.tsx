import { ArticleStructuredData } from '@/components/blog/article-structured-data';
import { absoluteUrl, pageMetadata } from '@/lib/seo';
import { renderContactReferences } from '@/lib/contact-html';
import { contactPath } from '@/lib/contact';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Navigation } from '@/components/navigation';
import { SiteFooter } from '@/components/site-footer';
import { PilotArticlePage } from '@/components/blog/pilot-article';
import pilot from '@/content/blog/boston-foreign-credential-evaluation-services.en.json';
import { articles, blogCopy, pilotSlug } from '@/lib/blog';
import { blogPosts } from '@/lib/blog-posts';
import { getAuthoredPost } from '@/lib/authored-blog-posts';
import { authoredBlogCopy } from '@/lib/authored-blog-copy';
import { ArticleAiLinks } from '@/components/blog/article-ai-links';
import { ArticleInquiry } from '@/components/blog/article-inquiry';
import { ArticleAction } from '@/components/blog/article-action';
import { ArticleFigure } from '@/components/blog/article-figure';
import styles from '@/components/blog/article.module.css';
import authoredStyles from '@/components/blog/authored-article.module.css';

type Props = { params: Promise<{ slug: string }> };
const locale = 'en';
const copy = { back: 'Back to the blog', contents: 'In this article', evaluation: 'Explore evaluation services', contact: 'Contact AET' };

export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = articles.find(article => article.slug === slug);
  if (!entry) notFound();
  const post = slug === pilotSlug ? pilot : getAuthoredPost(slug) ?? blogPosts[slug];
  if (!post) notFound();
  return pageMetadata({ path: `/blog/${slug}`, locale, title: post.title, description: post.description, type: 'article' });
}

export default async function BlogArticlePage({ params }: Props) {
  setRequestLocale(locale);
  const { slug } = await params;
  const entry = articles.find(article => article.slug === slug);
  if (!entry) notFound();
  const authored = getAuthoredPost(slug);
  const post = slug === pilotSlug ? pilot : authored ?? blogPosts[slug];
  if (!post) notFound();
  const schema = <ArticleStructuredData locale={locale} slug={slug} title={post.title} description={post.description} publishedAt={entry.publishedAt} imagePath={authored?.leadImage?.src} />;
  if (slug === pilotSlug) return <>{schema}<PilotArticlePage /></>;
  const bodyPost = blogPosts[slug];
  const t = await getTranslations();
  const articleCopy = authoredBlogCopy;
  const toc = authored ? [...authored.sections, { id: 'contact', title: authored.inquiry.title }] : bodyPost.toc;
  const index = <ol>{toc.map(section => <li key={section.id}><a href={`#${section.id}`} lang={locale}>{section.title}</a></li>)}</ol>;
  const mobileIndex = toc.length > 0 && <details className={styles.mobileIndex}><summary>{copy.contents}</summary><nav aria-label={copy.contents}>{index}</nav></details>;
  return <>
    {schema}
    <a className="skip-link" href="#main-content">{t('home.skip')}</a>
    <Navigation allowLanguageSwitch={false} />
    <main id="main-content" className={styles.page}>
      <header className={styles.hero}><div className="wrap">
        <a className={styles.back} href="/blog"><ArrowLeft size={17} aria-hidden="true" />{copy.back}</a>
        <div className={styles.heroCopy}>
          <span className="eyebrow">{blogCopy.topics[entry.topic]}{entry.city && <> · <span lang="en">{entry.city}</span></>}</span>
          <h1 lang={locale}>{post.title}</h1>
          {authored && <div className={authoredStyles.intro} lang={locale}>
            <p>{authored.introduction}</p>
            <div className={authoredStyles.actions}>
              <ArticleAction className={`button ${authoredStyles.primary}`} href={contactPath(locale, authored.inquiry.office)}
                tracking={{ event: 'blog_contact_click', article_slug: slug, article_locale: locale, method: 'contact_page', placement: 'intro' }}>{articleCopy.primary}</ArticleAction>
              <a className={authoredStyles.secondary} href="#documents">{articleCopy.documents}</a>
            </div>
            <span className={authoredStyles.reviewed}>{articleCopy.reviewed} <time dateTime={authored.reviewedAt}>{new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${authored.reviewedAt}T12:00:00Z`))}</time></span>
          </div>}
        </div>
      </div></header>
      <div className={`wrap ${styles.layout}`}>
        <aside className={styles.sidebar}>
          {toc.length > 0 && <nav aria-label={copy.contents}><p>{copy.contents}</p>{index}</nav>}
          <a className={styles.serviceLink} href="/evaluation">{copy.evaluation}<ArrowRight size={18} aria-hidden="true" /></a>
        </aside>
        <div className={styles.body}>
          {authored ? <article aria-label={post.title} lang={locale}>
            <ArticleAiLinks slug={slug} question={authored.aiQuestion} locale={locale} canonicalUrl={absoluteUrl(`/blog/${slug}`)} />
            {mobileIndex}
            {authored.leadImage && <ArticleFigure image={authored.leadImage} lead />}
            <div className={`${styles.imported} ${authoredStyles.prose}`}>
              {authored.sections.map(section => <section id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
                <h2 id={`${section.id}-title`}>{section.title}</h2>
                <div dangerouslySetInnerHTML={{ __html: renderContactReferences(section.html, locale, locale) }} />
                {section.image && <ArticleFigure image={section.image} />}
              </section>)}
            </div>
            <ArticleInquiry post={authored} locale={locale} />
          </article> : <>
            {mobileIndex}
            <article aria-label={post.title} lang="en" className={styles.imported} dangerouslySetInnerHTML={{ __html: renderContactReferences(bodyPost.html, locale, 'en') }} />
            <div className={styles.closing}><a className="button" href="/contact">{copy.contact}<ArrowRight size={17} aria-hidden="true" /></a></div>
          </>}
        </div>
      </div>
    </main>
    <SiteFooter />
  </>;
}
