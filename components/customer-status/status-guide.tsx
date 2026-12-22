'use client';

import { CircleHelp } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { statusCopy } from '@/lib/customer-status/copy';
import { DockedPopover } from '@/components/ui/docked-popover';
import { sidebarCardTint } from '@/components/ui/glass-presets';
import { useCompactLayout } from '@/components/ui/use-compact-layout';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import s from './status.module.css';

export type GuideSteps = readonly (readonly [title: string, description: string])[];

export function StatusGuide({ locale, steps }: { locale: Locale; steps?: GuideSteps }) {
  const t = statusCopy[locale];
  const compact = useCompactLayout();
  const items = steps ?? t.steps.map((step, i) => [step, t.descriptions[i]] as const);

  const instructions = <>
    <ol>{items.map(([step, description], index) => (
      <li key={step}>
        <span aria-hidden="true">{index + 1}</span>
        <div><h3>{step}</h3><p>{description}</p></div>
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
    <DockedPopover
      data-status-glass=""
      icon={<CircleHelp aria-hidden="true" />} label={t.guide}
      title={t.next} closeLabel={t.closeGuide}
      classes={{ dock: s.guideDock, trigger: s.guideTrigger, panel: s.guidePanel, heading: s.guideHeader, body: s.guideBody }}
    >
      {instructions}
    </DockedPopover>
  );
}
