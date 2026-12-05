import { BreadcrumbStructuredData } from '@/components/breadcrumb-structured-data';
import { pageMetadata } from '@/lib/seo';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Navigation } from '@/components/navigation';
import { SiteFooter } from '@/components/site-footer';
import { BlogList } from '@/components/blog/blog-list';
import { articles, articleUrl, blogCopy, pilotSlug } from '@/lib/blog';
import { BookOpen } from 'lucide-react';
import styles from '@/components/blog/blog.module.css';

const locale = 'en';
export const metadata = pageMetadata({ path: '/blog', locale, title: blogCopy.title, description: blogCopy.description });

export default async function BlogPage() {
  setRequestLocale(locale);
  const t = await getTranslations();
  const featured = articles.find(article => article.slug === pilotSlug)!;
  return <>
    <BreadcrumbStructuredData path="/blog" locale={locale} title={t('navigation.blog')} />
    <a className="skip-link" href="#main-content">{t('home.skip')}</a>
    <Navigation allowLanguageSwitch={false} />
    <main id="main-content" className={styles.page}>
      <header className={styles.hero}><div className="wrap">
        <nav className={styles.breadcrumb} aria-label={t('pricing.breadcrumb')}>
          <a href="/">{t('navigation.home')}</a><span aria-hidden="true">/</span><span aria-current="page">{t('navigation.blog')}</span>
        </nav>
        <div className={styles.heroGrid}><div>
          <span className="eyebrow">{blogCopy.eyebrow}</span>
          <h1>{blogCopy.title}</h1><p>{blogCopy.description}</p>
        </div><a className={styles.featured} href={articleUrl(featured)}>
          <span className={styles.featuredLabel}><BookOpen size={20} aria-hidden="true" />{blogCopy.featured}</span>
          <h2 lang="en">Boston Foreign Credential Evaluation</h2>
          <p>{blogCopy.featuredDescription}</p>
          <span className={styles.featuredAction}>{blogCopy.read}</span>
        </a></div>
      </div></header>
      <BlogList articles={articles} copy={blogCopy} />
    </main>
    <SiteFooter />
  </>;
}
