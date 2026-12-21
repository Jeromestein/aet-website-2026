'use client';

import type { ReactNode } from 'react';
import {
  GlassPopover, GlassPopoverCloseIcon, GlassPopoverContent, GlassPopoverTitle, GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import s from './docked-popover.module.css';

type Props = {
  'data-status-glass'?: string;
  icon: ReactNode;
  label: string;
  title: string;
  closeLabel: string;
  classes: { dock?: string; trigger: string; panel: string; heading: string; body: string };
  children: ReactNode;
};

export function DockedPopover({ icon, label, title, closeLabel, classes, children, ...scope }: Props) {
  return (
    <div className={`${s.dock} ${classes.dock ?? ''}`} {...scope}>
      <GlassPopover>
        <GlassPopoverTrigger type="button" className={classes.trigger}>{icon}{label}</GlassPopoverTrigger>
        <GlassPopoverContent over="edge" side="top" align="end" className={classes.panel}>
          <div className={classes.heading}>
            <GlassPopoverTitle>{title}</GlassPopoverTitle>
            <GlassPopoverCloseIcon label={closeLabel} />
          </div>
          <div className={`${s.body} ${classes.body}`}>{children}</div>
        </GlassPopoverContent>
      </GlassPopover>
    </div>
  );
}
