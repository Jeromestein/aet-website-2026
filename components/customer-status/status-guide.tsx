'use client';

import { CircleHelp } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { statusCopy } from '@/lib/customer-status/copy';
import {
  GlassPopover, GlassPopoverCloseIcon, GlassPopoverContent, GlassPopoverTitle, GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import { sidebarCardTint } from '@/components/ui/glass-presets';
import { useCompactLayout } from '@/components/ui/use-compact-layout';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import s from './status.module.css';

export function StatusGuide({ locale }: { locale: Locale }) {
  const t = statusCopy[locale];
  const compact = useCompactLayout();

  const instructions = <>
    <ol>{t.steps.map((step, index) => (
      <li key={step}>
        <span aria-hidden="true">{index + 1}</span>
        <div><h3>{step}</h3><p>{t.descriptions[index]}</p></div>
      </li>
    ))}</ol>
    <p className={s.help}>{t.help}</p>
  </>;

  if (!compact) return (
    <aside className={s.guideAside} data-status-glass=""><GlassCard className={s.aside} tint={sidebarCardTint}>
      <h2>{t.next}</h2>
      {instructions}
    </GlassCard></aside>
  );

  return (
    <div className={s.guideDock} data-status-glass="">
      <GlassPopover>
        <GlassPopoverTrigger className={s.guideTrigger}>
          <CircleHelp aria-hidden="true" />{t.guide}
        </GlassPopoverTrigger>
        <GlassPopoverContent over="edge" side="top" align="end" className={s.guidePanel}>
          <div className={s.guideHeader}>
            <GlassPopoverTitle>{t.next}</GlassPopoverTitle>
            <GlassPopoverCloseIcon label={t.closeGuide} />
          </div>
          <div className={s.guideBody}>{instructions}</div>
        </GlassPopoverContent>
      </GlassPopover>
    </div>
  );
}
