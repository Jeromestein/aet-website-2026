import { applicationContentLinks } from '@/lib/public-application';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { ArticleLayout } from '@/components/blog/article-layout';
import { ArticleStructuredData } from '@/components/blog/article-structured-data';
import { AuthoredArticle, AuthoredIntro } from '@/components/blog/authored-article';
import { PilotArticle, pilotContents } from '@/components/blog/pilot-article';
import pilot from '@/content/blog/boston-foreign-credential-evaluation-services.en.json';
import { getAuthoredPost } from '@/lib/authored-blog-posts';
import { articles, pilotSlug } from '@/lib/blog';
import { blogPosts, type MigratedPost } from '@/lib/blog-posts';
import { renderContactReferences } from '@/lib/contact-html';
import { pageMetadata } from '@/lib/seo';
import styles from '@/components/blog/article.module.css';

type Props = { params: Promise<{ slug: string }> };
const locale = 'en';

export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }));
}

function getArticle(slug: string) {
  const entry = articles.find(article => article.slug === slug);
  if (!entry) notFound();
  const post = slug === pilotSlug ? pilot : getAuthoredPost(slug) ?? blogPosts[slug];
  if (!post) notFound();
  return { entry, post };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { post } = getArticle(slug);
  return pageMetadata({ path: `/blog/${slug}`, locale, title: post.title, description: post.description, type: 'article' });
}

function ImportedArticle({ post }: { post: MigratedPost }) {
  return <>
    <article aria-label={post.title} lang={locale} className={styles.imported}
      dangerouslySetInnerHTML={{ __html: renderContactReferences(applicationContentLinks(post.html, locale), locale) }} />
    <div className={styles.closing}>
      <a className="button" href="/contact">Contact AET<ArrowRight size={17} aria-hidden="true" /></a>
    </div>
  </>;
}

function articleContent(post: ReturnType<typeof getArticle>['post']) {
  if ('inquiry' in post) {
    return {
      intro: <AuthoredIntro post={post} />,
      imagePath: post.leadImage?.src,
      toc: [...post.sections, { id: 'contact', title: post.inquiry.title }],
      renderBody: (contents: ReactNode) => <AuthoredArticle post={post}>{contents}</AuthoredArticle>,
    };
  }
  if ('html' in post) {
    return {
      toc: post.toc,
      renderBody: (contents: ReactNode) => <>{contents}<ImportedArticle post={post} /></>,
    };
  }
  return {
    intro: <p lang={locale}>{post.description}</p>,
    toc: pilotContents,
    renderBody: (contents: ReactNode) => <>{contents}<PilotArticle /></>,
  };
}

export default async function BlogArticlePage({ params }: Props) {
  setRequestLocale(locale);
  const { slug } = await params;
  const { entry, post } = getArticle(slug);
  const { intro, imagePath, toc, renderBody } = articleContent(post);
  return <>
    <ArticleStructuredData locale={locale} slug={slug} title={post.title} description={post.description}
      publishedAt={entry.publishedAt} imagePath={imagePath} />
    <ArticleLayout entry={entry} title={post.title} intro={intro} toc={toc}>{renderBody}</ArticleLayout>
  </>;
}
