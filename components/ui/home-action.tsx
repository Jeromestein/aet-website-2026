import type { ComponentPropsWithoutRef } from 'react';
import { useTranslations } from 'next-intl';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import navigationStyles from '@/components/navigation.module.css';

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

type ApplyNowLinkProps = Pick<HomeActionProps, 'href' | 'onClick'> & {
  glass?: boolean;
  className?: string;
};

export function ApplyNowLink({ glass = true, className, ...link }: ApplyNowLinkProps) {
  const t = useTranslations('navigation');
  const Link = glass ? HomeAction : 'a';
  const classes = className ? `${navigationStyles.application} ${className}` : navigationStyles.application;
  return <Link className={classes} {...link}>{t('apply')}</Link>;
}
