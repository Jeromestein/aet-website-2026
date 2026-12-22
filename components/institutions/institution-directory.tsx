'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, X } from 'lucide-react';
import { SearchEmptyState, SearchField } from '@/components/ui/search';
import { Link } from '@/i18n/navigation';
import type { DirectoryCopy, DirectorySection } from '@/lib/institution-directory';
import { createKeywordMatcher } from '@/lib/search';
import styles from './institutions.module.css';

export function InstitutionDirectory({ sections, copy }: { sections: DirectorySection[]; copy: DirectoryCopy }) {
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [ready, setReady] = useState(false);
  const [anchor, setAnchor] = useState<string>();
  const reset = () => {
    setQuery('');
    setCategory('all');
    search.current?.focus();
  };

  useEffect(() => {
    setReady(true);
    const onHashChange = () => {
      const target = sections.find(section => `#${section.id}` === window.location.hash);
      setAnchor(target?.id);
      if (!target) return;
      setQuery('');
      setCategory('all');
    };
    onHashChange();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [sections]);

  useEffect(() => {
    // Wait for hidden sections to render. Clearing a search must not replay an old link.
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
  }, [anchor]);

  const matches = createKeywordMatcher(query);
  const filtered = sections.map(section => ({ ...section, entries: section.entries.filter(entry =>
    (category === 'all' || category === section.id) &&
    matches(entry.name, entry.description, entry.note, entry.initials, section.title)) }));
  const total = sections.reduce((sum, section) => sum + section.entries.length, 0);
  const count = filtered.reduce((sum, section) => sum + section.entries.length, 0);

  return <div className={`wrap ${styles.directory}`} id="directory">
    <div className={styles.directoryHeading}><div><span className="eyebrow">{copy.label}</span><h2>{copy.summary}</h2></div>
      <p>{String(total).padStart(2, '0')} <span>{copy.entries}</span></p>
    </div>
    <div className={styles.tools} hidden={!ready}>
      <SearchField inputRef={search} controls="institution-results"
        label={copy.search} placeholder={copy.placeholder} clearLabel={copy.clearSearch}
        value={query} onChange={setQuery} />
      <div className={styles.filters} role="group" aria-label={copy.categories}>
        {[{ id: 'all', title: copy.all, entries: sections.flatMap(section => section.entries) }, ...sections].map(section =>
          <button type="button" key={section.id} aria-pressed={category === section.id} aria-controls="institution-results" onClick={() => setCategory(section.id)}>
            {section.title}<span>{section.entries.length}</span>
          </button>)}
      </div>
      <div className={styles.resultBar}>
        <p role="status" aria-live="polite" aria-atomic="true">{copy.count.replace('{count}', String(count)).replace('{total}', String(total))}</p>
        {count > 0 && (query || category !== 'all') && <button type="button" onClick={reset}><X size={16} aria-hidden="true" />{copy.reset}</button>}
      </div>
    </div>
    <noscript><nav className={styles.filters} aria-label={copy.categories}>{sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}</nav></noscript>
    <div id="institution-results">
      {filtered.map((section, index) => <section key={section.id} id={section.id} className={styles.group} hidden={!section.entries.length} aria-labelledby={`${section.id}-title`}>
        <header className={styles.groupHeading}>
          <span className={styles.sectionNumber} aria-hidden="true">0{index + 1}</span>
          <div><h2 id={`${section.id}-title`}>{section.title}</h2><p>{section.description}</p></div>
        </header>
        <ul className={styles.grid} data-featured={section.id === 'featured'}>
          {section.entries.map(entry => <li key={entry.id}>
            <article className={styles.card}>
              <div className={styles.logo} aria-hidden="true">
                {entry.logo ? <img src={entry.logo} alt="" width={180} height={80} loading="lazy" decoding="async" /> : <span>{entry.initials}</span>}
              </div>
              <h3 lang="en">{entry.name}</h3><p>{entry.description}</p>
              {entry.article && <Link className={styles.articleLink} href={entry.article.href}>{entry.article.label}</Link>}
              <details className={styles.notes}><summary>{copy.notes}</summary><p>{entry.note}</p></details>
            </article>
          </li>)}
        </ul>
      </section>)}
      {!count && <SearchEmptyState heading="h2" copy={copy} onReset={reset} />}
    </div>
    <a className={styles.back} href="#directory">{copy.back}<ArrowUp size={18} aria-hidden="true" /></a>
  </div>;
}
