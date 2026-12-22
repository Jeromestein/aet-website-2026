'use client';

import type { ReactNode } from 'react';
import { LoaderCircle, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { FormInput, type FormInputProps } from './form-input';
import s from './application-lookup.module.css';

export function LookupField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div className={s.field}>
    <label htmlFor={id}>{label}</label>
    <div className={s.control} data-focus-ring="">{children}</div>
  </div>;
}

export function ApplicationIdField({ id, ...props }: FormInputProps & { id: string }) {
  const t = useTranslations('applicationLookup');
  return <LookupField id={id} label={t('id')}>
    <FormInput {...props} id={id} name="applicationId" type="text" autoComplete="off"
      autoCapitalize="none" spellCheck={false} placeholder={t('placeholder')} />
  </LookupField>;
}

export function LookupButton({ busy, label, loadingLabel }: { busy: boolean; label: string; loadingLabel: string }) {
  return <GlassButton type="submit" size="lg" material="tinted" className={s.submit}
    disabled={busy} aria-busy={busy} aria-label={busy ? loadingLabel : label}>
    <span className={s.content}>
      <span className={s.caption}><Search aria-hidden />{label}</span>
      {busy && <LoaderCircle aria-hidden data-glass-spin="" className={s.spinner} />}
    </span>
  </GlassButton>;
}
