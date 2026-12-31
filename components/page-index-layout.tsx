import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { PageIndexList, type PageIndexItem } from './page-index';
import styles from './page-index.module.css';

type Props = {
  items: readonly PageIndexItem[];
  label: string;
  lang?: string;
  className: string;
  contentClassName?: string;
  sidebarFooter?: ReactNode;
  // Authored articles place the disclosure after their AI links.
  children: ReactNode | ((mobileIndex: ReactNode) => ReactNode);
};

export function PageIndexLayout({ items, label, lang, className, contentClassName, sidebarFooter, children }: Props) {
  const list = items.length > 0 && <PageIndexList items={items} lang={lang} />;
  const mobileIndex = list && (
    <details className={styles.mobile}>
      <summary>{label}<ChevronDown size={18} aria-hidden="true" /></summary>
      <nav aria-label={label}>{list}</nav>
    </details>
  );

  return (
    <div className={`wrap ${className} ${list || sidebarFooter ? styles.layout : ''}`}>
      {(list || sidebarFooter) && (
        <aside className={styles.sidebar}>
          {list && <nav aria-label={label}><p className={styles.heading}>{label}</p>{list}</nav>}
          {sidebarFooter}
        </aside>
      )}
      <div className={contentClassName}>
        {typeof children === 'function' ? children(mobileIndex) : <>{mobileIndex}{children}</>}
      </div>
    </div>
  );
}
