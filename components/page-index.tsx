'use client';

import { useEffect, useRef, useState } from 'react';
import { GlassCard } from './liquid-glass/glass-card';
import styles from './page-index.module.css';

export type PageIndexItem = { id: string; label: string; child?: boolean };

function currentSection(sections: HTMLElement[]) {
  const threshold = Math.max(150, window.innerHeight * 0.24);
  const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
  if (atEnd) {
    // Several short sections can share the same final scroll position.
    const target = sections.find(section => '#' + section.id === window.location.hash);
    if (target && target.getBoundingClientRect().top >= 110) return target;
    return sections.at(-1);
  }
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top > threshold) break;
    active = section;
  }
  return active;
}

// Scroll only the list. Scrolling the link into view would move the article too.
function revealLink(menu: HTMLOListElement, link: HTMLAnchorElement) {
  const top = link.offsetTop;
  const bottom = top + link.offsetHeight;
  if (top < menu.scrollTop) menu.scrollTop = top;
  else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
}

export function PageIndexList({ items, lang }: { items: readonly PageIndexItem[]; lang?: string }) {
  const list = useRef<HTMLOListElement>(null);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const menu = list.current;
    if (!menu) return;
    const sidebar = menu.closest('aside');
    const links = menu.querySelectorAll('a');
    const sections = items.map(({ id }) => document.getElementById(id)).filter(el => el !== null);
    let previous: HTMLElement | undefined;
    const update = () => {
      const active = currentSection(sections);
      if (sidebar) {
        sidebar.style.setProperty('--index-bottom', `${sidebar.getBoundingClientRect().bottom}px`);
      }
      if (active === previous) return;
      previous = active;
      setCurrent(active?.id ?? '');
      if (sidebar && active) {
        const link = links[items.findIndex(item => item.id === active.id)];
        if (link) revealLink(menu, link);
      }
    };

    const stop = () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('hashchange', update);
    };
    // Only the visible list tracks scrolling. A closed disclosure has no height.
    const observer = new ResizeObserver(() => {
      previous = undefined;
      if (!menu.clientHeight) {
        stop();
        setCurrent('');
        return;
      }
      window.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      window.addEventListener('hashchange', update);
      update();
    });
    observer.observe(menu);
    observer.observe(document.body);
    sections.forEach(section => observer.observe(section));
    return () => {
      observer.disconnect();
      stop();
    };
  }, [items]);

  let section = 0;
  return (
    <ol ref={list} className={styles.list} lang={lang} data-initial={current === null || undefined}>
      {items.map(({ id, label, child }) => {
        if (!child) section++;
        return (
          <li key={id} className={child ? styles.child : undefined}>
            <a href={`#${id}`} aria-current={current === id ? 'location' : undefined}>
              {current === id && <GlassCard className={styles.highlight} aria-hidden="true" surface="liquid"
                tint={0.32} blur={8} optics={{ tintColor: '#a6d6ff', light: 0.35, refraction: 0.3 }} />}
              {!child && <span className={styles.number} aria-hidden="true">{String(section).padStart(2, '0')}</span>}
              {label}
            </a>
          </li>
        );
      })}
    </ol>
  );
}
