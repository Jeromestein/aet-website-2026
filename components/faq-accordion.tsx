'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import './ui/glass-utilities.css';
import styles from './faq-accordion.module.css';

export type FaqItem = { id: string; question: ReactNode; answer: ReactNode };
type FaqAccordionProps = { items: readonly FaqItem[]; defaultOpen?: boolean; variant?: 'glass' | 'flat' };
type GlassState = { components: typeof import('./liquid-glass/glass-accordion'); openIds: string[] };

export function FaqAccordion({ items, defaultOpen = false, variant = 'glass' }: FaqAccordionProps) {
  const container = useRef<HTMLDivElement>(null);
  const [glass, setGlass] = useState<GlassState | null>(null);

  // Re-align section links after preceding sections switch to their interactive layout.
  useEffect(() => {
    const target = container.current?.closest('section:target');
    if (!target) return;
    const frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Only glass accordions need to upgrade the native disclosures.
  useEffect(() => {
    const root = container.current;
    if (variant === 'flat' || !root || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void import('./liquid-glass/glass-accordion').then(components => {
        if (!root.isConnected || root.matches(':focus-within')) return;
        // Carry over the page defaults and any toggles made while the module loaded.
        const openIds = Array.from(root.querySelectorAll(':scope > details[open]'), item => item.id);
        setGlass({ components, openIds });
      }).catch(() => { /* Native disclosures remain usable if the chunk fails. */ });
    }, { rootMargin: '600px' });
    observer.observe(root);
    return () => observer.disconnect();
  }, [variant]);

  if (variant === 'flat' || !glass) return (
    <div ref={container} className={variant === 'flat' ? styles.flat : styles.list}>
      {items.map(({ id, question, answer }) => (
        <details key={id} id={id} open={defaultOpen} className={styles.item}>
          <summary className={styles.question}>{question}<ChevronDown aria-hidden="true" /></summary>
          <div className={styles.answer}>{answer}</div>
        </details>
      ))}
    </div>
  );

  const { GlassAccordion, GlassAccordionItem, GlassAccordionTrigger, GlassAccordionContent } = glass.components;
  return (
    <div className={styles.list} data-faq-glass="">
      <GlassAccordion variant="tiles" tempo="quick" multiple hiddenUntilFound defaultValue={glass.openIds}
        optics={{ borderColor: '#507fa6', borderAlpha: 0.23, borderWidth: 1 }}>
        {items.map(({ id, question, answer }) => (
          <GlassAccordionItem key={id} id={id} value={id} className={styles.item} backdrop="[data-faq-glass]">
            <GlassAccordionTrigger className={styles.question}>{question}</GlassAccordionTrigger>
            <GlassAccordionContent className={styles.answer}>{answer}</GlassAccordionContent>
          </GlassAccordionItem>
        ))}
      </GlassAccordion>
    </div>
  );
}
