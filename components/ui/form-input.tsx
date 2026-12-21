'use client';

import { GlassInput, type GlassInputProps } from '@/components/liquid-glass/glass-input';
import { formInputOptics } from './glass-presets';

export type FormInputProps = Omit<GlassInputProps, 'size' | 'clearable' | 'optics' | 'embedded'>;

export function FormInput({ className = 'w-full', ...props }: FormInputProps) {
  return <GlassInput {...props} className={className} size="lg" clearable={false} optics={formInputOptics} />;
}
