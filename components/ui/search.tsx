import { useRef, type RefObject } from 'react';
import { Search, SearchX, X } from 'lucide-react';
import styles from './search.module.css';

type SearchFieldProps = {
  label: string;
  placeholder: string;
  clearLabel: string;
  controls: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  compact?: boolean;
  className?: string;
};

export function SearchField({
  label, placeholder, clearLabel, controls, value, onChange, inputRef, compact, className = '',
}: SearchFieldProps) {
  const fallbackRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? fallbackRef;

  return <div className={`${styles.field} ${className}`} data-compact={compact || undefined} data-focus-ring>
    <Search className={styles.icon} size={20} aria-hidden="true" />
    <input ref={ref} type="search" aria-label={label} aria-controls={controls}
      placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} />
    {value && <button className={styles.clear} type="button" aria-label={clearLabel}
      onClick={() => { onChange(''); ref.current?.focus(); }}>
      <X size={18} aria-hidden="true" />
    </button>}
  </div>;
}

type SearchEmptyStateProps = {
  copy: { empty: string; emptyHint: string; reset: string };
  heading: 'h2' | 'h3';
  onReset: () => void;
};

export function SearchEmptyState({ copy, heading: Heading, onReset }: SearchEmptyStateProps) {
  return <div className={styles.empty}>
    <SearchX size={34} aria-hidden="true" />
    <Heading>{copy.empty}</Heading>
    <p>{copy.emptyHint}</p>
    <button type="button" className={styles.reset} onClick={onReset}>{copy.reset}</button>
  </div>;
}
