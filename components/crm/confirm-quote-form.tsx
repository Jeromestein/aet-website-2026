'use client';

import { useState, type FormEvent } from 'react';
import { money } from '@/lib/crm/contracts';
import { quoteActionSchema, quoteLimits, type ApplicationRecord, type QuoteAction } from '@/lib/evaluation-application/workflow';
import s from './crm.module.css';

type Props = {
  record: Pick<ApplicationRecord, 'version' | 'quote' | 'confirmed_quote' | 'data' | 'status' | 'payment_status' | 'canEditAmount'>;
  onConfirm: (action: QuoteAction) => void;
};

export function ConfirmQuoteForm({ record, onConfirm }: Props) {
  const { quote, confirmed_quote: confirmed, status, payment_status, canEditAmount } = record;
  const initialBase = confirmed?.base ?? quote.min;
  const [base, setBase] = useState(initialBase);
  const [error, setError] = useState('');
  if (!quote.needsQuote || confirmed?.kind === 'adjusted' || canEditAmount === false ||
      payment_status !== 'unpaid' || status === 'completed' || status === 'cancelled') return null;

  const { services } = record.data;
  const limits = quoteLimits(quote, services, base);
  const combined = services.translation && services.customized;
  const fee = combined ? 'translation and customized evaluation'
    : services.translation ? 'translation' : 'customized evaluation';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = quoteActionSchema.safeParse({
      action: 'quote',
      version: record.version,
      base,
      additional: limits.minAdditional ? Math.round(Number(form.get('additional')) * 100) : 0,
      explanation: form.get('explanation'),
    });
    if (!result.success) {
      setError(result.error.issues[0].path[0] === 'explanation'
        ? 'Enter at least 3 characters, excluding leading and trailing spaces.'
        : 'Check the quote amounts and try again.');
      return;
    }
    setError('');
    onConfirm(result.data);
  }

  return (
    <section>
      <h3>Confirm Quote</h3>
      <p className={s.helperText}>
        Original estimate: {money(quote.min)}{quote.max !== quote.min && <> – {money(quote.max)}</>}.
        {limits.minAdditional > 0 && <> Enter the total fee for {fee} below.</>}
      </p>
      <form className={s.form} onSubmit={submit}>
        <label>Website-priced services (USD)
          <input name="base" type="number" min={limits.minBase / 100} max={limits.maxBase / 100}
            step="0.01" defaultValue={initialBase / 100} required
            onChange={e => setBase(Math.round(Number(e.target.value) * 100))} />
        </label>
        {limits.minAdditional > 0 && (
          <label>{combined ? 'Combined additional fee' : `Additional ${fee} fee`} (USD)
            <input name="additional" type="number" min={limits.minAdditional / 100} max={limits.maxAdditional / 100}
              step="0.01" defaultValue={confirmed ? confirmed.additional / 100 : ''} required />
          </label>
        )}
        <label>Explanation
          <textarea name="explanation" minLength={3} maxLength={2000} defaultValue={confirmed?.explanation}
            required onChange={() => setError('')} />
        </label>
        {error && <p className={s.formError} role="alert">{error}</p>}
        <button className={s.secondaryButton}>Confirm quote</button>
      </form>
    </section>
  );
}
