import type { HTMLAttributes, ReactNode } from 'react';
import { GlassCard } from './liquid-glass/glass-card';
import styles from './benefit-card.module.css';

type Props = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title: ReactNode;
  visual: ReactNode;
  value?: string;
  variant?: 'story' | 'compact' | 'liquid';
};

/** Shared brand/service card; animation belongs to the surrounding story. */
export function BenefitCard({ title, visual, value, variant = 'compact', children, className = '', ...props }: Props) {
  const surface = variant === 'liquid' ? styles.liquid : styles.card;
  return <article {...props} className={`${surface} ${variant === 'compact' ? styles.compact : ''} ${className}`}>
    {variant === 'liquid' && <GlassCard aria-hidden="true" className={styles.glass} surface="liquid"
      tint={0} blur={8} optics={{ frame: true, light: 0.45, refraction: 0.45, saturation: 1 }} />}
    {visual}
    {value && <strong>{value}</strong>}
    <h3>{title}</h3>
    {children}
  </article>;
}
