import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../app/api/staff-workspace/paid-at/route';
import { canEditLegacyPaidAt, settlementTime } from '../lib/crm/paid-at';
import { localMinute, paymentInstants } from '../lib/crm/paid-at-time';
import { AppError } from '../lib/preeval/domain';

const mock = vi.hoisted(() => ({ staff: vi.fn(), production: vi.fn(), access: vi.fn(), db: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../lib/preeval/db', () => ({ db: () => mock.db }));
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

describe('Paid At time conversion', () => {
  it('round-trips a local wall time around midnight without assuming the office zone', () => {
    const iso = '2026-12-19T07:58:00.000Z';
    expect(localMinute(iso, 'America/New_York')).toBe('2026-12-19T02:58');
    expect(localMinute(iso, 'America/Los_Angeles')).toBe('2026-12-18T23:58');
    expect(paymentInstants('2026-12-18T23:58', 'America/Los_Angeles')).toEqual([
      { instant: iso, offset: '-08:00' },
    ]);
    expect(paymentInstants('2026-12-19T00:00', 'Asia/Shanghai')[0].instant).toBe('2026-12-18T16:00:00.000Z');
  });
  it('rejects a nonexistent spring time and offers both offsets for a repeated fall time', () => {
    expect(paymentInstants('2026-03-08T02:30', 'America/New_York')).toEqual([]);
    expect(paymentInstants('2026-11-01T01:30', 'America/New_York')).toEqual([
      { instant: '2026-11-01T05:30:00.000Z', offset: '-04:00' },
      { instant: '2026-11-01T06:30:00.000Z', offset: '-05:00' },
    ]);
  });
  it('selects a recorded Stripe settlement without inventing a date from an attempt', () => {
    const iso = '2026-12-18T16:00:00Z';
    const abandoned = { status: 'expired', paid_at: '2026-12-19T01:02:03Z' };
    expect(settlementTime([abandoned, { status: 'pending' }, { status: 'paid', paid_at: null }])).toBeNull();
    for (const status of ['paid', 'refunded', 'partially_refunded']) {
      expect(settlementTime([abandoned, { status, paid_at: iso }])).toBe(iso);
    }
  });
  it('allows manual dates only for Pending or Expired legacy formal applications', () => {
    for (const payment_status of ['pending', 'expired']) {
      expect(canEditLegacyPaidAt({ kind: 'formal', payment_status })).toBe(true);
      for (const kind of ['preeval', 'external', 'payment'] as const)
        expect(canEditLegacyPaidAt({ kind, payment_status })).toBe(false);
    }
    for (const payment_status of ['paid', 'refunded', 'failed', 'unpaid', 'unknown', ''])
      expect(canEditLegacyPaidAt({ kind: 'formal', payment_status })).toBe(false);
  });
});

describe('Paid At request boundary', () => {
  const post = (overrides: object = {}, origin = 'http://localhost:3021') =>
    POST(
      new Request('http://localhost:3021/api/staff-workspace/paid-at', {
        method: 'POST',
        headers: { origin },
        body: JSON.stringify({
          id: '3da06424-6636-48dd-854b-f89783ea109b',
          kind: 'formal',
          source: 'legacy',
          office: 'Boston',
          status: 'processing',
          payment_status: 'expired',
          updated_at: '2026-12-18T20:00:00.000Z',
          previous: null,
          action: 'set',
          paid_at: '2026-12-18T20:45:00.000Z',
          ...overrides,
        }),
      }),
    );
  beforeEach(() => {
    vi.resetAllMocks();
    mock.staff.mockResolvedValue({ id: 'staff' });
    mock.production.mockReturnValue(true);
    mock.access.mockResolvedValue({ legacyPaidAt: 'enabled' });
  });
  it('blocks cross-origin, unauthorized, out-of-scope and preview writes', async () => {
    expect((await post({}, 'https://example.invalid')).status).toBe(403);
    expect(mock.staff).not.toHaveBeenCalled();
    mock.staff.mockRejectedValueOnce(new AppError('unauthorized', 401));
    expect((await post()).status).toBe(401);
    expect((await post({ office: 'Miami' })).status).toBe(403);
    mock.production.mockReturnValueOnce(false);
    expect((await post()).status).toBe(403);
    mock.access.mockResolvedValueOnce({ legacy: 'enabled', legacyAmount: 'enabled', legacyPaidAt: 'off' });
    expect((await post()).status).toBe(403);
    expect((await post({ payment_status: 'paid' })).status).toBe(409);
    expect(mock.db).not.toHaveBeenCalled();
  });
  it('rejects payment fields, other sources, invalid dates and accidental clears', async () => {
    for (const patch of [
      { source: 'current' },
      { kind: 'external' },
      { kind: 'preeval' },
      { action: 'clear' },
      { previous: undefined },
      { paid_at: null },
      { paid_at: '2026-12-21T12:34' },
      { paid_at: '2026-02-30T01:02:00.000Z' },
      { amount: 100 },
      { payment_id: 'stripe' },
    ])
      expect((await post(patch)).status).toBe(400);
    expect(mock.db).not.toHaveBeenCalled();
  });
});
