import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../app/api/staff-workspace/due-amount/route';
import { canEditLegacyAmount, dueLabel, parseAmount } from '../lib/crm/due-amount';
import { AppError } from '../lib/preeval/domain';

const mock = vi.hoisted(() => ({ staff: vi.fn(), production: vi.fn(), access: vi.fn(), db: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../lib/staff/session', () => ({
  requireStaff: mock.staff,
  canAccessOffice: (_: unknown, office: string) => office === 'Boston',
}));
vi.mock('../lib/preeval/db', () => ({ db: () => mock.db }));
vi.mock('../lib/preeval/production', () => ({ productionMode: mock.production }));
vi.mock('../lib/crm/status-server', () => ({ statusAccess: mock.access }));
vi.mock('../lib/preeval/auth', () => ({
  sameOrigin(request: Request) {
    if (request.headers.get('origin') !== 'http://localhost:3021') throw new AppError('access_denied', 403);
  },
}));

const target = {
  id: '3da06424-6636-48dd-854b-f89783ea109b',
  kind: 'formal' as const,
  source: 'legacy',
  status: 'submitted',
  payment_status: 'pending',
  office: 'Boston',
  updated_at: '2026-12-21T12:00:00.123Z',
  previous: 10000,
};
const post = (data: object, origin = 'http://localhost:3021') =>
  POST(
    new Request('http://localhost:3021/api/staff-workspace/due-amount', {
      method: 'POST',
      headers: { origin },
      body: JSON.stringify({ ...target, action: 'set', amount: 9550, ...data }),
    }),
  );

describe('Due Amount editor', () => {
  it('uses integer cents, including zero, with separate legacy and current minimums', () => {
    expect(['0', '0.01', '0.1', '95.50', '9999.99'].map((value) => parseAmount(value))).toEqual([
      0, 1, 10, 9550, 999999,
    ]);
    expect(parseAmount('0.49', 50)).toBeNull();
    expect(parseAmount('0.50', 50)).toBe(50);
    expect(dueLabel(0, true)).toBe('$0.00');
    expect(dueLabel(null, true)).toBe('N/A');
    expect(dueLabel(null, false)).toBe('Quote needed');
    for (const value of ['', ' ', '-1', '10000', '1.234', '1.', '1e2', '4,50', 'NaN'])
      expect(parseAmount(value)).toBeNull();
  });
  it('offers a legacy fee only on an eligible formal submission', () => {
    expect(canEditLegacyAmount(target)).toBe(true);
    for (const kind of ['preeval', 'payment', 'external'] as const)
      expect(canEditLegacyAmount({ ...target, kind })).toBe(false);
    for (const payment_status of ['paid', 'refunded', 'completed', 'processing'])
      expect(canEditLegacyAmount({ ...target, payment_status })).toBe(false);
  });
});

describe('Legacy fee endpoint', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.staff.mockResolvedValue({ id: 'staff' });
    mock.production.mockReturnValue(true);
    mock.access.mockResolvedValue({ legacyAmount: 'enabled' });
  });
  it('rejects a foreign origin and missing staff session before reading capabilities', async () => {
    expect((await post({}, 'https://other.invalid')).status).toBe(403);
    expect(mock.staff).not.toHaveBeenCalled();
    mock.staff.mockRejectedValue(new AppError('unauthorized', 401));
    expect((await post({})).status).toBe(401);
    expect(mock.access).not.toHaveBeenCalled();
  });
  it('never enables a live reader, missing migration or different office', async () => {
    mock.production.mockReturnValueOnce(false);
    expect((await post({})).status).toBe(403);
    mock.access.mockResolvedValueOnce({ legacy: 'enabled', legacyAmount: 'off' });
    expect((await post({})).status).toBe(403);
    expect((await post({ office: 'Miami' })).status).toBe(403);
    expect((await post({ payment_status: 'paid' })).status).toBe(409);
    expect(mock.db).not.toHaveBeenCalled();
  });
  it('rejects forged fields and keeps clear distinct from set', async () => {
    for (const data of [
      { source: 'current' },
      { kind: 'external' },
      { kind: 'preeval' },
      { status: 'processing' },
      { action: 'clear' },
      { amount: null },
      { amount: '' },
      { amount: 0.01 },
      { email: 'other@example.invalid' },
      { updated_at: undefined },
    ])
      expect((await post(data)).status).toBe(400);
    expect(mock.db).not.toHaveBeenCalled();
  });
});
