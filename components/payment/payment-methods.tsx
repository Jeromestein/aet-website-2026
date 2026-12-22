'use client';

import { CreditCard, Landmark, Wallet } from 'lucide-react';
import { RadioOption } from '@/components/application/form-fields';
import fields from '@/components/application/application.module.css';
import styles from '@/app/[locale]/payment/payment.module.css';

type Option<T> = { value: T; title: string; description: string; describedBy?: string; color?: string };

export function PaymentMethods<T extends string>({
  legend,
  name,
  options,
  selected,
  disabled,
  className,
  onChange,
}: {
  legend: string;
  name: string;
  options: Option<T>[];
  selected: T;
  disabled?: boolean;
  className?: string;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className={[styles.providers, className].filter(Boolean).join(' ')} disabled={disabled}>
      <legend>{legend}</legend>
      <div className={fields.serviceList}>
        {options.map((option) => {
          const Icon = option.value === 'paypal' ? Wallet : option.value === 'zelle' ? Landmark : CreditCard;
          return (
            <RadioOption
              key={option.value}
              id={name + '-' + option.value}
              name={name}
              value={option.value}
              color={option.color}
              checked={selected === option.value}
              onChange={() => onChange(option.value)}
              heading={<><Icon aria-hidden="true" />{option.title}</>}
              description={option.description}
              aria-describedby={selected === option.value ? option.describedBy : undefined}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
