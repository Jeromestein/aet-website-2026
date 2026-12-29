import type { ComponentPropsWithoutRef } from 'react';
import { GlassButton } from '@/components/liquid-glass/glass-button';

type HomeActionProps = Pick<ComponentPropsWithoutRef<'a'>, 'children' | 'onClick'> & {
  href: string;
  className: string;
};

/** Keep the native link and its responsive site styles, including before hydration. */
export function HomeAction({ className, ...link }: HomeActionProps) {
  return (
    <GlassButton asChild material="tinted">
      <a className={`home-action ${className}`} {...link} />
    </GlassButton>
  );
}
