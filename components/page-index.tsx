import styles from './page-index.module.css';

export type PageIndexItem = { id: string; label: string; child?: boolean };

export function PageIndexHeading({ children }: { children: string }) {
  return <p className={styles.heading}>{children}</p>;
}

export function PageIndexList({ items, numbered, mobileChips, lang }: {
  items: readonly PageIndexItem[];
  numbered?: boolean;
  mobileChips?: boolean;
  lang?: string;
}) {
  let section = 0;
  return (
    <ol className={mobileChips ? `${styles.list} ${styles.mobileChips}` : styles.list} lang={lang}>
      {items.map(({ id, label, child }) => {
        if (!child) section++;
        return (
          <li key={id} className={child ? styles.child : undefined}>
            <a href={`#${id}`}>
              {numbered && !child && <span className={styles.number} aria-hidden="true">{String(section).padStart(2, '0')}</span>}
              {label}
            </a>
          </li>
        );
      })}
    </ol>
  );
}
