import { getOffice, officePath } from '@/lib/contact';
import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Navigation } from '@/components/navigation';
import { SiteFooter } from '@/components/site-footer';
import article from '@/content/blog/boston-foreign-credential-evaluation-services.en.json';
import styles from '@/components/blog/article.module.css';

const locale = 'en';
const copy = { back: 'Back to the blog', category: 'Credential evaluation', contents: 'In this article', sample: 'A Sample Evaluation Report', sampleNote: 'Historical report sample from the original article. Names are anonymized; the addresses shown are historical. For current office details, visit Contact.', archive: 'View the original review screenshot', archiveNote: 'Historical screenshot from the original article; the rating and review count are not current figures.', evaluation: 'Explore evaluation services', contact: 'Contact our Boston office' };

export async function PilotArticlePage() {
  setRequestLocale(locale);
  const t = await getTranslations();
  const index = <ol>{article.sections.map(section => <li key={section.id}><a href={`#${section.id}`} lang="en">{section.id === 'report-types' ? 'Types of evaluation reports' : section.title}</a></li>)}<li><a href="#report-sample">{copy.sample}</a></li></ol>;
  return <>
    <a className="skip-link" href="#main-content">{t('home.skip')}</a>
    <Navigation allowLanguageSwitch={false} />
    <main id="main-content" className={styles.page}>
      <header className={styles.hero}><div className="wrap">
        <a className={styles.back} href="/blog"><ArrowLeft size={17} aria-hidden="true" />{copy.back}</a>
        <div className={styles.heroCopy}><span className="eyebrow">{copy.category} · <span lang="en">Boston</span></span>
          <h1 lang="en">{article.title}</h1>
          <p lang="en">{article.description}</p>
        </div>
      </div></header>
      <div className={`wrap ${styles.layout}`}>
        <aside className={styles.sidebar}><nav aria-label={copy.contents}><p>{copy.contents}</p>{index}</nav>
          <a className={styles.serviceLink} href="/evaluation">{copy.evaluation}<ArrowRight size={18} aria-hidden="true" /></a>
        </aside>
        <div className={styles.body}>
          <details className={styles.mobileIndex}><summary>{copy.contents}</summary><nav aria-label={copy.contents}>{index}</nav></details>
          <article aria-label={article.title}>
            <div lang="en"><p className={styles.lead}>{article.intro}</p>
              {article.sections.map(section => <section className={styles.section} id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
                <h2 id={`${section.id}-title`}>{section.title}</h2>
                {section.paragraphs?.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                {section.items && <ol className={styles.reportTypes}>{section.items.map((item, i) => {
                  const [title, ...body] = item.split(' – ');
                  return <li key={title}><span aria-hidden="true">0{i + 1}</span><div><h3>{title}</h3><p>{body.join(' – ')}</p></div></li>;
                })}</ol>}
              </section>)}
            </div>
            <section id="report-sample" className={styles.section} aria-labelledby="report-sample-title">
              <h2 id="report-sample-title">{copy.sample}</h2>
              <figure className={styles.sample}><a href="/images/blog/boston-evaluation-sample.jpg" aria-label={copy.sample}>
                <Image src="/images/blog/boston-evaluation-sample.jpg" alt="Anonymized historical educational credential evaluation report" width={740} height={880} sizes="(max-width: 760px) 90vw, 660px" />
              </a><figcaption>{copy.sampleNote}</figcaption></figure>
              <details className={styles.archive}><summary>{copy.archive}</summary><p>{copy.archiveNote}</p>
                <Image src="/images/blog/boston-reviews-archive.jpg" alt="Historical Boston Google review screenshot from the original article" width={606} height={948} sizes="(max-width: 760px) 85vw, 480px" />
              </details>
            </section>
            <div className={styles.closing}><p lang="en">{article.closing}</p><a className="button" href={officePath(locale, getOffice('boston'))}>{copy.contact}<ArrowRight size={17} aria-hidden="true" /></a></div>
          </article>
        </div>
      </div>
    </main>
    <SiteFooter />
  </>;
}
