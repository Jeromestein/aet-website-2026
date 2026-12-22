import { describe, expect, it, vi, beforeEach } from 'vitest';
import { statusActions } from '../lib/crm/application-status';
import { AppError } from '../lib/preeval/domain';
import { POST } from '../app/api/staff-workspace/status/route';

const mock = vi.hoisted(() => ({
  db: vi.fn(),
  read: vi.fn(),
  staff: vi.fn(),
  perform: vi.fn(),
  cancel: vi.fn(),
  live: vi.fn(),
  enabled: vi.fn(),
  production: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('../lib/staff/session', () => ({
  requireStaff: mock.staff,
  canAccessOffice: (staff: { offices: string[] }, office: string) => staff.offices.includes(office),
}));
vi.mock('../lib/preeval/auth', () => ({
  sameOrigin(request: Request) {
    if (request.headers.get('origin') !== 'http://localhost:3021') throw new AppError('access_denied', 403);
  },
}));
vi.mock('../lib/preeval/db', () => ({ db: () => mock.db }));
vi.mock('../lib/preeval/production', () => ({ productionMode: mock.production }));
vi.mock('../lib/application/intake-server', () => ({ requireIntakePreview: vi.fn() }));
vi.mock('../lib/crm/live-db', () => ({ liveEnabled: mock.live }));
vi.mock('../lib/application-release', () => ({ applicationsEnabled: mock.enabled }));
vi.mock('../lib/application-core/formal-store', () => ({ formalCore: () => true, readFormal: mock.read }));
vi.mock('../lib/application-core/formal-actions', () => ({ formalStaffAction: mock.perform }));
vi.mock('../lib/application-core/formal-payments', () => ({ cancelFormalCore: mock.cancel }));

const base = {
  kind: 'formal' as const,
  source: 'legacy',
  id: 'ca63bda3-bdef-4579-9761-300b2cb7d98b',
  status: 'submitted',
  payment_status: 'paid',
  office: 'Boston',
  updated_at: '2026-12-21T09:00:00+00:00',
  next: 'processing',
  preview: false,
};
const member = { id: '714f64fc-6def-4c9f-8814-ea76d1451f84', email: 'staff@example.invalid', offices: ['Boston'] };
const post = (overrides = {}, origin = 'http://localhost:3021') =>
  POST(
    new Request('http://localhost:3021/api/staff-workspace/status', {
      method: 'POST',
      headers: { origin },
      body: JSON.stringify({ ...base, ...overrides }),
    }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  mock.staff.mockResolvedValue({ ...member, email: 'tech@meiyugroup.org' });
  mock.live.mockReturnValue(false);
  mock.enabled.mockReturnValue(true);
  mock.production.mockReturnValue(false);
});

describe('Status menu', () => {
  it.each([
    ['submitted', 'paid', ['processing', 'cancelled']],
    ['submitted', 'pending', ['cancelled']],
    ['submitted', 'unknown', ['cancelled']],
    ['processing', 'paid', ['completed']],
    ['processing', 'expired', ['cancelled']],
    ['draft', 'paid', []],
    ['completed', 'paid', []],
    ['cancelled', 'unpaid', []],
  ] as const)('%s and %s', (status, payment_status, expected) => {
    expect(statusActions({ ...base, status, payment_status }, 'legacy', false)).toEqual(expected);
  });
  it('keeps import defaults, reports, pre-evaluation and payment records separate', () => {
    expect(
      statusActions(
        { ...base, kind: 'external', status: 'processing', payment_status: 'completed' },
        'legacy',
        false,
      ),
    ).toEqual(['completed']);
    expect(
      statusActions(
        { ...base, kind: 'external', status: 'processing', payment_status: 'expired' },
        'legacy',
        false,
      ),
    ).toEqual(['cancelled']);
    for (const kind of ['preeval', 'payment'] as const) {
      expect(statusActions({ ...base, kind }, 'legacy', true)).toEqual([]);
      expect(statusActions({ ...base, kind }, 'current', true)).toEqual([]);
    }
    expect(statusActions(base, 'current', false)).toEqual(['documents']);
    expect(statusActions(base, 'current', true)).toEqual(['processing']);
    expect(statusActions({ ...base, status: 'processing' }, 'current', true)).toEqual(['report']);
  });
});
describe('status-only staff endpoint', () => {
  it('rejects explicit and default Test writes from other staff', async () => {
    mock.staff.mockResolvedValue(member);
    expect((await post({source: 'current', preview: true})).status).toBe(403);
    expect((await post({source: 'current'})).status).toBe(403);
    expect(mock.read).not.toHaveBeenCalled();
    expect(mock.perform).not.toHaveBeenCalled();
  });
  it('requires a staff session, same origin, office access and a bounded payload', async () => {
    expect((await post({}, 'https://example.invalid')).status).toBe(403);
    mock.staff.mockRejectedValueOnce(new AppError('access_denied', 401));
    expect((await post()).status).toBe(401);
    expect((await post({ office: 'Miami' })).status).toBe(403);
    for (const change of [
      { amount: 0 },
      { kind: 'preeval' },
      { next: 'paid' },
      { updated_at: '' },
      { id: 'invalid' },
    ])
      expect((await post(change)).status).toBe(400);
    expect(mock.db).not.toHaveBeenCalled();
  });
  it('rejects live preview writes, cross-source changes and closed release gates', async () => {
    mock.live.mockReturnValue(true);
    expect((await post()).status).toBe(403);
    expect((await post({ source: 'current' })).status).toBe(403);
    mock.live.mockReturnValue(false);
    mock.enabled.mockReturnValue(false);
    expect((await post({ source: 'current' })).status).toBe(403);
    expect((await post({ source: 'current', next: 'completed', status: 'processing' })).status).toBe(409);
    expect((await post({ source: 'current', next: 'cancelled' })).status).toBe(409);
    expect(mock.read).not.toHaveBeenCalled();
    expect(mock.cancel).not.toHaveBeenCalled();
  });
  it('uses the expected version and preserves the existing message for current applications', async () => {
    mock.read
      .mockResolvedValueOnce({ ...base, version: 7, customer_message: 'Keep me' })
      .mockResolvedValueOnce({ ...base, status: 'processing' });
    expect((await post({ source: 'current' })).status).toBe(200);
    expect(mock.perform).toHaveBeenCalledWith(
      base.id,
      { action: 'status', status: 'processing', message: 'Keep me', version: 7 },
      expect.any(Function),
    );
  });
  it('checks the locked state before expiring a checkout', async () => {
    mock.cancel.mockImplementationOnce(async (_id, _actor, check) => check(base));
    expect((await post({ source: 'current', next: 'cancelled', payment_status: 'pending' })).status).toBe(409);
    expect(mock.cancel).toHaveBeenCalledOnce();
  });
  it('checks installation, uses the server employee ID, and rejects stale changes', async () => {
    mock.staff.mockResolvedValue(member);
    mock.production.mockReturnValue(true);
    mock.db.mockResolvedValueOnce([{ enabled: false }]);
    expect((await post()).status).toBe(403);
    mock.db.mockResolvedValueOnce([{ enabled: true }]).mockResolvedValueOnce([{ updated_at: new Date() }]);
    const response = await post();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'processing', payment_status: 'paid' });
    expect(mock.db.mock.calls.at(-1)?.slice(1)).toEqual([
      member.id,
      base.kind,
      base.id,
      base.status,
      base.payment_status,
      base.office,
      base.updated_at,
      base.next,
    ]);
    mock.db.mockResolvedValueOnce([{ enabled: true }]).mockRejectedValueOnce({ code: '40001' });
    expect((await post()).status).toBe(409);
  });
});
