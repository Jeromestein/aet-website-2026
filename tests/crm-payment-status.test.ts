import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../app/api/staff-workspace/payment-status/route';
import { legacyPaymentActions } from '../lib/crm/payment-status';
import { AppError } from '../lib/preeval/domain';

const mock = vi.hoisted(() => ({
  staff: vi.fn(),
  production: vi.fn(),
  access: vi.fn(),
  edit: vi.fn(),
  history: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('../lib/crm/payment-store', () => ({ editLegacyPayment: mock.edit, paymentHistory: mock.history }));
vi.mock('../lib/preeval/production', () => ({ productionMode: mock.production }));
vi.mock('../lib/crm/status-server', () => ({ statusAccess: mock.access }));
vi.mock('../lib/staff/session', () => ({
  requireStaff: mock.staff,
  canAccessOffice: (_: unknown, office: string) => office === 'Boston',
}));
vi.mock('../lib/preeval/auth', () => ({
  sameOrigin(request: Request) {
    if (request.headers.get('origin') !== 'http://localhost:3021') throw new AppError('access_denied', 403);
  },
}));

const row = {
  source: 'legacy',
  kind: 'formal',
  id: '3da06424-6636-48dd-854b-f89783ea109b',
  office: 'Boston',
  status: 'submitted',
  payment_status: 'pending',
  paid_at: null,
  amount: 15550,
  updated_at: '2026-12-21T12:00:00.123Z',
} as const;
const path = 'http://localhost:3021/api/staff-workspace/payment-status';
const change = (overrides: object = {}, origin = 'http://localhost:3021') =>
  POST(
    new Request(path, {
      method: 'POST',
      headers: { origin },
      body: JSON.stringify({ ...row, action: 'paypal', ...overrides }),
    }),
  );
const events = () => GET(new Request(path + '?id=' + row.id));

describe('Payment Status eligibility and authorization', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.staff.mockResolvedValue({ id: 'staff' });
    mock.access.mockResolvedValue({ legacyPayment: 'enabled' });
    mock.production.mockReturnValue(true);
  });
  it('uses the legacy receipt and refund rules, including the different application gates', () => {
    for (const status of ['submitted', 'processing', 'completed', 'cancelled']) {
      for (const payment_status of ['pending', 'expired'])
        expect(legacyPaymentActions({ ...row, status, payment_status })).toEqual(['manual', 'zelle', 'paypal']);
      expect(legacyPaymentActions({ ...row, status, payment_status: 'paid' })).toEqual(
        ['completed', 'cancelled'].includes(status) ? [] : ['refund'],
      );
    }
    for (const payment_status of ['refunded', 'failed', 'unknown', 'unpaid', ''])
      expect(legacyPaymentActions({ ...row, payment_status })).toEqual([]);
    for (const kind of ['payment', 'preeval', 'external'] as const)
      expect(legacyPaymentActions({ ...row, kind })).toEqual([]);
    for (const paid_at of [undefined, 'bad date']) expect(legacyPaymentActions({ ...row, paid_at })).toEqual([]);
  });
  it('denies cross-origin writes, unassigned staff, bad office, nonproduction and missing capabilities', async () => {
    expect((await change({}, 'https://example.invalid')).status).toBe(403);
    expect(mock.staff).not.toHaveBeenCalled();
    mock.staff.mockRejectedValueOnce(new AppError('unauthorized', 401));
    expect((await events()).status).toBe(401);
    expect((await change({ office: 'Miami' })).status).toBe(403);
    mock.production.mockReturnValue(false);
    expect((await change()).status).toBe(403);
    expect((await events()).status).toBe(403);
    mock.production.mockReturnValue(true);
    for (const legacyPayment of ['off', 'preview', undefined]) {
      mock.access.mockResolvedValue({ legacy: 'enabled', legacyPaidAt: 'enabled', legacyPayment });
      expect((await change()).status).toBe(403);
      expect((await events()).status).toBe(403);
    }
    expect(mock.edit).not.toHaveBeenCalled();
    expect(mock.history).not.toHaveBeenCalled();
  });
  it('requires a payment note, accepts an optional reference and rejects extra fields', async () => {
    for (const receipt of [undefined, { notes: ' ', paymentId: '' }, { notes: 'Cash', paymentId: '1'.repeat(129) },
      { notes: 'PayPal', paymentId: '', amount: 5 }]) {
      expect((await change({ action: 'manual', receipt })).status).toBe(400);
    }
    expect(mock.edit).not.toHaveBeenCalled();
    mock.edit.mockResolvedValue({ ...row, paid_at: row.updated_at });
    expect((await change({ action: 'manual', receipt: { notes: ' Cash ', paymentId: '' } })).status).toBe(200);
    expect(mock.edit.mock.calls[0][2].receipt).toEqual({ notes: 'Cash', paymentId: '' });
  });
  it('keeps the projected deadline and filters private fields out of the response', async () => {
    mock.edit.mockResolvedValue({
      ...row,
      payment_status: 'paid',
      paid_at: row.updated_at,
      service_type: { coursebyCourse: { firstDegree: { speed: '3day' } } },
      payment_id: 'test-only',
    });
    const result = await change();
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toContain('no-store');
    expect(await result.json()).toEqual({
      payment_status: 'paid',
      amount: 15550,
      paid_at: row.updated_at,
      updated_at: row.updated_at,
      completion: expect.objectContaining({ dueDate: '2026-12-23' }),
    });
  });
});
