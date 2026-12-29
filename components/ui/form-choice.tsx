'use client';

import { useRef, type ComponentPropsWithoutRef } from 'react';
import { useGlassCheck } from '@/components/liquid-glass/controls/Checkbox';
import { formChoice } from './glass-presets';
import styles from './form-choice.module.css';

type ChoiceProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'checked' | 'onChange' | 'defaultChecked'> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  shape?: 'rounded' | 'circle';
};

export function Checkbox(props: ChoiceProps) {
  return <GlassChoice {...props} type="checkbox" />;
}

export function Radio(props: ChoiceProps) {
  return <GlassChoice {...props} type="radio" />;
}

function GlassChoice({
  type, checked, onChange, shape = type === 'radio' ? 'circle' : 'rounded', color = formChoice.color, ...inputProps
}: ChoiceProps & { type: 'checkbox' | 'radio' }) {
  const pressedRef = useRef(false);
  const canvas = useGlassCheck({
    box: formChoice.box,
    circle: shape === 'circle',
    on: checked,
    pressed: () => pressedRef.current,
    color,
  });

  return (
    <span className={styles.control} data-shape={shape} style={{ width: formChoice.box, height: formChoice.box }}>
      <input {...inputProps} type={type} checked={checked} onChange={event => onChange(event.currentTarget.checked)}
        onPointerDown={event => { pressedRef.current = true; inputProps.onPointerDown?.(event); }}
        onPointerUp={event => { pressedRef.current = false; inputProps.onPointerUp?.(event); }}
        onPointerLeave={event => { pressedRef.current = false; inputProps.onPointerLeave?.(event); }}
        onPointerCancel={event => { pressedRef.current = false; inputProps.onPointerCancel?.(event); }} />
      {canvas}
    </span>
  );
}
