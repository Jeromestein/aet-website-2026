'use client';

import { GlassAccordion, GlassAccordionClose, GlassAccordionContent, GlassAccordionItem, GlassAccordionList, GlassAccordionTrigger } from './glass-accordion';
import s from './glass-notices.module.css';

type Notice = { value: string; label: string; title?: string; body: string; closeLabel: string };

export function GlassNotices({ items }: { items: Notice[] }) {
  return (
    <GlassAccordion>
      <GlassAccordionList>
        {items.map(({ value, label, title = label, body, closeLabel }) => (
          <GlassAccordionItem key={value} value={value} className={s.pill}>
            <GlassAccordionTrigger className={s.trigger}>{label}</GlassAccordionTrigger>
            {/* Keep the close button mounted until focus returns to the pill, even with reduced motion. */}
            <GlassAccordionContent keepMounted>
              <div className={s.header}>
                <h3>{title}</h3>
                <GlassAccordionClose className={s.close} aria-label={closeLabel} />
              </div>
              <p className={s.body}>{body}</p>
            </GlassAccordionContent>
          </GlassAccordionItem>
        ))}
      </GlassAccordionList>
    </GlassAccordion>
  );
}
