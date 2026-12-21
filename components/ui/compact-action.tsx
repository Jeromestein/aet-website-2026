'use client';

import { GlassButton, type GlassButtonProps } from '@/components/liquid-glass/glass-button';

type Props = Omit<GlassButtonProps, 'size' | 'iconPosition' | 'pull'>;

export function CompactAction(props: Props) {
  return <GlassButton {...props} size="sm" iconPosition="start" pull={false} />;
}
