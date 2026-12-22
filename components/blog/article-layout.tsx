import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Navigation } from '@/components/navigation';
import { SiteFooter } from '@/components/site-footer';
import { blogCopy, type BlogArticle } from '@/lib/blog';
import styles from './article.module.css';

type Props = {
  entry: BlogArticle;
  title: string;
  intro?: ReactNode;
  toc: readonly { id: string; title: string }[];
  // Authored guides put AI links before the mobile contents, inside the article.
  children: (mobileContents: ReactNode) => ReactNode;
};

const contentsLabel = 'In this article';

export async function ArticleLayout({ entry, title, intro, toc, children }: Props) {
  const t = await getTranslations();
  const index = toc.length > 0 && (
    <ol>
      {toc.map(({ id, title }) => (
        <li key={id}><a href={`#${id}`} lang="en">{title}</a></li>
      ))}
    </ol>
  );
  const mobileContents = index && (
    <details className={styles.mobileIndex}>
      <summary>{contentsLabel}</summary>
      <nav aria-label={contentsLabel}>{index}</nav>
    </details>
  );

  return <>
    <a className="skip-link" href="#main-content">{t('home.skip')}</a>
    <Navigation allowLanguageSwitch={false} />
    <main id="main-content" className={styles.page}>
      <header className={styles.hero}>
        <div className="wrap">
          <a className={styles.back} href="/blog"><ArrowLeft size={17} aria-hidden="true" />Back to the blog</a>
          <div className={styles.heroCopy}>
            <span className="eyebrow">
              {blogCopy.topics[entry.topic]}{entry.city && <> · <span lang="en">{entry.city}</span></>}
            </span>
            <h1 lang="en">{title}</h1>
            {intro}
          </div>
        </div>
      </header>
      <div className={`wrap ${styles.layout}`}>
        <aside className={styles.sidebar}>
          {index && <nav aria-label={contentsLabel}><p>{contentsLabel}</p>{index}</nav>}
          <a className={styles.serviceLink} href="/evaluation">Explore evaluation services<ArrowRight size={18} aria-hidden="true" /></a>
        </aside>
        <div className={styles.body}>{children(mobileContents)}</div>
      </div>
    </main>
    <SiteFooter />
  </>;
}
