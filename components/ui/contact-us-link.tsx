import type { ReactElement } from 'react';
import { MessageCircleMore, Phone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import type { Locale } from '@/i18n/routing';
import { contactPath } from '@/lib/contact';
import './glass-utilities.css';
import styles from './contact-us-link.module.css';

// Keep the original anchor so tracked links, phone numbers and refs stay native.
export function ContactButton({ children, kind = 'message' }: {
  children: ReactElement;
  kind?: 'message' | 'phone' | 'floating';
}) {
  const Icon = kind === 'phone' ? Phone : MessageCircleMore;
  return (
    <GlassButton asChild size="lg" surface="liquid" material="tinted" pull={false}
      className={styles.contact} data-contact-action={kind} iconPosition="start"
      icon={kind === 'floating' ? undefined : <Icon size={18} aria-hidden="true" />}>
      {children}
    </GlassButton>
  );
}

export function ContactUsLink({ href, children }: { href?: string; children?: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations('home');
  return (
    <ContactButton kind={href?.startsWith('tel:') ? 'phone' : 'message'}>
      <a href={href ?? contactPath(locale)}>{children ?? t('contact')}</a>
    </ContactButton>
  );
}
