import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConfirmQuoteForm } from '@/components/crm/confirm-quote-form';
import { initialData, quote } from '@/lib/evaluation-application/domain';
import { confirmQuote, staffSchema, type ApplicationRecord } from '@/lib/evaluation-application/workflow';

function example(translation = false, customized = false) {
  const data = initialData();
  data.services.translation = translation;
  data.services.customized = customized;
  return {
    data, version: 7, confirmed_quote: null, status: 'reviewing' as const, payment_status: 'unpaid',
    quote: { ...quote(data), needsQuote: true, min: 10000, max: 14000 },
  };
}

function render(record: React.ComponentProps<typeof ConfirmQuoteForm>['record']) {
  return renderToStaticMarkup(<ConfirmQuoteForm record={record} onConfirm={() => {}} />);
}

describe('CRM quote confirmation', () => {
  it.each([
    [true, false, 'translation'],
    [false, true, 'customized evaluation'],
    [true, true, 'translation and customized evaluation'],
  ] as const)('requires one positive fee for translation=%s, customized=%s', (translation, customized, label) => {
    const record = example(translation, customized);
    const html = render(record);
    expect(html).toContain(`Enter the total fee for ${label} below.`);
    expect(html).toContain(translation && customized ? 'Combined additional fee (USD)' : `Additional ${label} fee (USD)`);
    expect(html.match(/name="additional"/g)).toHaveLength(1);
    expect(html).toContain('min="0.01" max="9899.99"');
    const confirm = (fee: number) => confirmQuote(record.quote, record.data, 10000, fee, 'Estimate');
    expect(() => confirm(0)).toThrow();
    expect(confirm(1).total).toBe(10001);
    expect(confirm(989999).total).toBe(999999);
    expect(() => confirm(990000)).toThrow();
  });

  it('keeps range-only quotes within the original estimate and excludes extra fees', () => {
    const record = example();
    const html = render(record);
    expect(html).toContain('min="100" max="140"');
    expect(html).not.toMatch(/translation|customized|name="additional"/);
    expect(confirmQuote(record.quote, record.data, 14000, 0, 'Estimate').total).toBe(14000);
    expect(() => confirmQuote(record.quote, record.data, 14000, 1, 'Estimate')).toThrow();
  });

  it('restores itemized values and applies the remaining total limit', () => {
    const html = render({ ...example(false, true), confirmed_quote: {
      base: 12050, additional: 2700, total: 14750, explanation: 'Revised estimate',
    } });
    expect(html).toContain('value="120.5"');
    expect(html).toContain('value="27"');
    expect(html).toContain('max="9879.49"');
    expect(html).toContain('Revised estimate');
  });

  it('trims explanations before validating their length', () => {
    const action = { action: 'quote', version: 7, base: 10000, additional: 1, explanation: '  OK  ' };
    expect(staffSchema.safeParse(action).success).toBe(false);
    expect(staffSchema.parse({ ...action, explanation: '  Revised fee  ' })).toMatchObject({ explanation: 'Revised fee' });
  });

  it('hides the form for locked, paid, adjusted and fixed-price applications', () => {
    const record = example(true);
    const cases: Partial<ApplicationRecord>[] = [
      { canEditAmount: false }, { status: 'completed' }, { status: 'cancelled' },
      { payment_status: 'paid' }, { quote: { ...record.quote, needsQuote: false } },
      { confirmed_quote: { kind: 'adjusted', total: 14000, explanation: 'Adjustment' } },
    ];
    for (const overrides of cases) expect(render({ ...record, ...overrides })).toBe('');
  });
});
