'use client';

import { useRef, useState } from 'react';
import { SearchEmptyState, SearchField } from '@/components/ui/search';
import { articleUrl, topics, type BlogArticle, type BlogCopy, type BlogTopic } from '@/lib/blog';
import { createKeywordMatcher } from '@/lib/search';
import styles from './blog.module.css';

export function BlogList({ articles, copy }: { articles: BlogArticle[]; copy: BlogCopy }) {
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<BlogTopic | 'all'>('evaluation');
  const matches = createKeywordMatcher(query);
  const visible = articles.filter(article => (topic === 'all' || article.topic === topic) &&
    matches(article.title, article.slug.replaceAll('-', ' '), article.city, copy.topics[article.topic]));
  const reset = () => {
    setQuery('');
    setTopic('evaluation');
    search.current?.focus();
  };

  return <section className={`wrap ${styles.library}`} aria-labelledby="articles-heading">
    <div className={styles.toolbar}>
      <h2 id="articles-heading">{topic === 'evaluation' ? copy.heading : topic === 'all' ? copy.all : copy.topics[topic]}</h2>
      <SearchField className={styles.search} inputRef={search} controls="blog-results"
        label={copy.search} placeholder={copy.placeholder} clearLabel={copy.clearSearch}
        value={query} onChange={setQuery} />
    </div>
    <div className={styles.filters} role="group" aria-label={copy.all}>
      <button type="button" aria-pressed={topic === 'evaluation'} aria-controls="blog-results" onClick={() => setTopic('evaluation')}>{copy.topics.evaluation}</button>
      <label className={styles.otherTopics}><span>{copy.other}</span>
        <select aria-label={copy.other} aria-controls="blog-results" value={topic === 'evaluation' ? '' : topic} onChange={event => setTopic(event.target.value as BlogTopic | 'all')}>
          <option value="" disabled>{copy.other}</option>
          <option value="all">{copy.all}</option>
          {topics.filter(value => value !== 'evaluation').map(value => <option key={value} value={value}>{copy.topics[value]}</option>)}
        </select>
      </label>
    </div>
    <div className={styles.resultsMeta}>
      <p role="status" aria-live="polite" aria-atomic="true">{visible.length} {visible.length === 1 ? 'article' : 'articles'}</p>
    </div>
    <div id="blog-results">
      {visible.length ? <ul className={styles.grid}>{visible.map(article => <li key={article.slug}>
        <article className={styles.card} data-stretched-link="">
          <div className={styles.cardMeta}><span>{copy.topics[article.topic]}</span><span lang={article.city ? 'en' : undefined}>{article.city ?? copy.general}</span></div>
          <h3><a href={articleUrl(article)}>{article.title}</a></h3>
          <span className={styles.read} aria-hidden="true">{copy.read}</span>
        </article>
      </li>)}</ul> : <SearchEmptyState heading="h3" copy={copy} onReset={reset} />}
    </div>
  </section>;
}
