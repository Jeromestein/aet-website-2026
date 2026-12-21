'use client';

import { GlassSelect, type GlassSelectProps } from '@/components/liquid-glass/glass-select';

export type FormSelectProps = Pick<GlassSelectProps,
  'label' | 'className' | 'options' | 'placeholder' | 'required' | 'disabled' | 'autoComplete'
> & {
  id?: string;
  name: string;
  value: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  onChange: (value: string) => void;
};

export function FormSelect({
  id, value, options, placeholder, onChange,
  'aria-label': accessibleLabel, 'aria-invalid': invalid, 'aria-describedby': describedBy,
  ...field
}: FormSelectProps) {
  return <GlassSelect
    {...field}
    triggerId={id}
    value={value || null}
    placeholder={placeholder}
    options={placeholder ? [{ value: '', label: placeholder }, ...options] : options}
    onValueChange={next => onChange(next ?? '')}
    accessibleLabel={accessibleLabel}
    invalid={invalid}
    describedBy={describedBy}
  />;
}
