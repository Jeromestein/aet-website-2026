'use client';

import { FormInput, type FormInputProps } from '@/components/ui/form-input';
import { FormSelect, type FormSelectProps } from '@/components/ui/form-select';
import s from './application.module.css';

export function ApplicationInput(props: FormInputProps) {
  return <div className={s.textField} data-focus-ring="">
    <FormInput {...props} />
  </div>;
}

export function ApplicationSelect({ className = s.formSelect, ...props }: FormSelectProps) {
  return <FormSelect {...props} className={className} />;
}
