'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Radio } from '@/components/liquid-glass/controls/Checkbox';
import { FormInput, type FormInputProps } from '@/components/ui/form-input';
import { FormSelect, type FormSelectProps } from '@/components/ui/form-select';
import s from './application.module.css';

export function RadioOption({ id, heading, description, 'aria-describedby': describedBy, ...props }:
  ComponentProps<typeof Radio> & { id: string; heading: ReactNode; description: string }) {
  return <label className={s.serviceOption}>
    <Radio {...props} id={id} aria-labelledby={id + '-label'}
      aria-describedby={[id + '-description', describedBy].filter(Boolean).join(' ')} />
    <span className={s.serviceOptionText}>
      <strong id={id + '-label'} className={s.serviceName}>{heading}</strong>
      <span id={id + '-description'}>{description}</span>
    </span>
  </label>;
}

export function ApplicationInput(props: FormInputProps) {
  return <div className={s.textField} data-focus-ring="">
    <FormInput {...props} />
  </div>;
}

export function ApplicationSelect({ className = s.formSelect, ...props }: FormSelectProps) {
  return <FormSelect {...props} className={className} />;
}
