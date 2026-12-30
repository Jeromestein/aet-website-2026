import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PaymentActivity } from '@/components/crm/record-details';
import { showStripeVerification } from '@/lib/crm/stripe-verification';
import type { FormalRecord } from '@/components/crm/formal-operations';

vi.mock('server-only', () => ({}));

const stripe = {
  id: 'attempt', provider: 'stripe', status: 'open', session_id: 'cs_test_example',
  amount_cents: 11359, created_at: '2026-12-30T10:00:00Z',
};
const record = {
  status: 'submitted', payment_status: 'pending', payment_verification_enabled: true, payments: [stripe],
} as FormalRecord;
function render(change: Partial<FormalRecord>, paused = false) {
  return renderToStaticMarkup(
    <PaymentActivity record={{ ...record, ...change }} onVerify={paused ? undefined : vi.fn()} busy={false} />,
  );
}

describe('CRM payment activity', () => {
  it('omits the whole section without recorded attempts', () => {
    expect(render({ payments: undefined })).toBe('');
    expect(render({ payments: [] })).toBe('');
  });

  it.each(['open', 'pending'])('offers one verification action for %s Stripe Checkout', status => {
    const html = render({ payments: [{ ...stripe, status }, { ...stripe, id: 'old', status: 'expired' }] });
    expect(html.match(/Verify Stripe payment/g)).toHaveLength(1);
    expect(html).toContain('Verification checks');
    expect(html).toContain('Expired');
  });

  it.each([
    { payment_verification_enabled: false },
    { payment_verification_enabled: undefined },
    { status: 'cancelled' },
    ...['unpaid', 'paid', 'refunded', 'partially_refunded', 'waived'].map(payment_status => ({ payment_status })),
    ...['manual', 'zelle', 'paypal', undefined].map(provider => ({ payments: [{ ...stripe, provider }] })),
    ...['creating', 'expired', 'failed', 'paid', 'refunded', 'partially_refunded'].map(status => ({ payments: [{ ...stripe, status }] })),
    ...[null, '', '  '].map(session_id => ({ payments: [{ ...stripe, session_id }] })),
  ] as Partial<FormalRecord>[])('keeps the history but hides verification for %j', change => {
    const html = render(change);
    expect(html).toContain('Payment Activity');
    expect(html).toContain('$113.59');
    expect(html).not.toMatch(/Verify Stripe payment|Verification checks/);
  });

  it('respects paused processing and a reported or confirmed Zelle transfer', () => {
    expect(render({}, true)).not.toContain('Verify Stripe payment');
    for (const state of ['reported', 'paid']) {
      expect(showStripeVerification({ ...record, zelle: { state } })).toBe(false);
    }
  });
});
