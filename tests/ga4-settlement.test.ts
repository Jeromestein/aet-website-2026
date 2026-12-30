import type Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyFormalCheckout } from '../lib/application-core/formal-payments';
import { applyConvergedCheckout } from '../lib/application-core/converged-payments';

const { begin, schedule, retrieve } = vi.hoisted(() => ({
  begin: vi.fn(), schedule: vi.fn(), retrieve: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('../lib/ga4-purchase', () => ({ schedulePurchase: schedule }));
vi.mock('../lib/preeval/db', () => ({ db: () => ({ begin }) }));
vi.mock('../lib/preeval/payment-mode', () => ({
  preEvaluationPaymentMode: () => 'live', preEvaluationPaymentTag: () => 'aet-2026-production',
  paymentModeMatches: (value: { livemode: boolean }) => value.livemode,
}));
vi.mock('../lib/application-core/connection', () => ({ coreTable: () => 'payments' }));
vi.mock('../lib/application-core/convergence-mode', () => ({
  paymentStateOnlyMode: () => true, sixTableMode: () => true,
}));
vi.mock('../lib/application-core/stripe-accounts', () => {
  const client = () => ({ paymentIntents: { retrieve } });
  return { merchantAccount: () => 'main', verifiedStripeClient: client, verifiedPreEvaluationStripeClient: client };
});
vi.mock('../lib/application-core/formal-store', () => ({
  readFormal: () => ({ amount_cents: 10000 }), touchFormal: vi.fn(), queueFormalNotification: vi.fn(),
}));
vi.mock('../lib/application-core/converged-store', () => ({
  readConverged: () => ({}), providerAccount: () => 'main', publishConverged: vi.fn(),
}));

const ga4 = { client: '123.456', session: '1700000000' };
const payment = {
  id: 'pay', application_id: 'private', checkout_session_id: 'cs', amount_cents: 10000,
  payment_status: 'open', refunded_cents: 0, payer_snapshot: { ga4 },
};
const amount = { amount: 10000, currency: 'usd', livemode: true };

describe.each([
  ['evaluation', 'aet-formal-2026-production', applyFormalCheckout],
  ['pre-evaluation', 'aet-2026-production', applyConvergedCheckout],
] as const)('%s settlement boundary', (service, pilot, settle) => {
  const fixture: Partial<Stripe.Checkout.Session> = {
    id: 'cs', metadata: { applicationId: 'private', pilot }, client_reference_id: 'private',
    mode: 'payment', payment_status: 'paid', currency: 'usd', amount_total: 10000,
    livemode: true, payment_intent: 'pi',
  };
  const session = fixture as Stripe.Checkout.Session;

  beforeEach(() => {
    schedule.mockClear();
    retrieve.mockResolvedValue({
      ...amount, id: 'pi', status: 'succeeded',
      latest_charge: { ...amount, payment_intent: 'pi', amount_refunded: 0 },
    });
    begin.mockImplementation(async callback => {
      const tx = vi.fn().mockResolvedValueOnce([payment]).mockResolvedValueOnce([{ id: 'pay' }]);
      return callback(tx);
    });
  });

  it('reports once across settlement and reconciliation', async () => {
    await settle(session, 'event', 'checkout.session.completed');
    begin.mockImplementationOnce(callback => callback(vi.fn()
      .mockResolvedValueOnce([{ ...payment, payment_status: 'paid', paid_at: new Date() }])
      .mockResolvedValueOnce([])));
    await settle(session, 'reconcile', 'checkout.reconciled');
    expect(schedule).toHaveBeenCalledExactlyOnceWith(service, { paymentId: 'pay', cents: 10000, analytics: ga4 }, true);
  });

  it('does not report a rolled-back payment', async () => {
    begin.mockImplementationOnce(async callback => {
      await callback(vi.fn().mockResolvedValueOnce([payment]).mockResolvedValueOnce([{ id: 'pay' }]));
      throw Error('commit failed');
    });
    await expect(settle(session, 'event', 'checkout.session.completed')).rejects.toThrow('commit failed');
    expect(schedule).not.toHaveBeenCalled();
  });

  it('ignores unpaid sessions and rejects mismatched amounts', async () => {
    await settle({ ...session, payment_status: 'unpaid' }, 'event', 'checkout.session.completed');
    await expect(settle({ ...session, amount_total: 200 }, 'event', 'checkout.session.completed'))
      .rejects.toThrow('invalid_payment');
    expect(schedule).not.toHaveBeenCalled();
  });
});
