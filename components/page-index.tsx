'use client';

import { useEffect, useState } from 'react';
import { GlassCard } from './liquid-glass/glass-card';
import styles from './page-index.module.css';

export type PageIndexItem = { id: string; label: string; child?: boolean };

export function PageIndexHeading({ children }: { children: string }) {
  return <p className={styles.heading}>{children}</p>;
}

export function PageIndexList({ items, numbered, mobileChips, lang, trackSection }: {
  items: readonly PageIndexItem[];
  numbered?: boolean;
  mobileChips?: boolean;
  lang?: string;
  trackSection?: boolean;
}) {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    if (!trackSection) return;
    const sections = items.map(({ id }) => document.getElementById(id)).filter(el => el !== null);
    const update = () => {
      const threshold = Math.max(150, window.innerHeight * 0.24);
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top > threshold) break;
        active = section;
      }
      setCurrent(active?.id ?? '');
    };
    const observer = new ResizeObserver(update);
    sections.forEach(section => observer.observe(section));
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [items, trackSection]);

  let section = 0;
  return (
    <ol className={mobileChips ? `${styles.list} ${styles.mobileChips}` : styles.list} lang={lang}
      data-track={trackSection} data-initial={(trackSection && !current) || undefined}>
      {items.map(({ id, label, child }) => {
        if (!child) section++;
        return (
          <li key={id} className={child ? styles.child : undefined}>
            <a href={`#${id}`} aria-current={current === id ? 'location' : undefined}>
              {current === id && <GlassCard className={styles.highlight} aria-hidden="true" surface="liquid"
                tint={0.32} blur={8} optics={{ tintColor: '#a6d6ff', light: 0.35, refraction: 0.3 }} />}
              {numbered && !child && <span className={styles.number} aria-hidden="true">{String(section).padStart(2, '0')}</span>}
              {label}
            </a>
          </li>
        );
      })}
    </ol>
  );
}
