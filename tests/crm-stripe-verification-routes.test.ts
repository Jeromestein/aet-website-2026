import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as formal from '@/app/api/evaluation/[...path]/route';
import * as pre from '@/app/api/pre-evaluation/[...path]/route';
import { AppError } from '@/lib/preeval/domain';

const m = vi.hoisted(() => ({
  access: vi.fn(), staffAccess: vi.fn(), authorize: vi.fn(), reconcile: vi.fn(), detail: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('next/server', async original => ({ ...await original<typeof import('next/server')>(), after: vi.fn() }));
vi.mock('@/lib/application-release', () => ({ applicationUnavailableResponse: () => null }));
vi.mock('@/lib/preeval/config', () => ({ configuration: () => ({ origin: 'http://localhost' }) }));
vi.mock('@/lib/preeval/auth', () => ({ authorize: m.authorize, sameOrigin: vi.fn(), limit: vi.fn() }));
vi.mock('@/lib/preeval/ai-scheduler', () => ({ scheduleAI: vi.fn() }));
vi.mock('@/lib/preeval/db', () => ({ db: () => () => [] }));
vi.mock('@/lib/application-core/formal-store', () => ({ formalCore: () => true, formalRows: () => 'applications' }));
vi.mock('@/lib/evaluation-application/service', () => ({
  access: m.access, staffAccess: m.staffAccess, application: m.detail,
}));
vi.mock('@/lib/preeval/service', () => ({ application: m.detail }));
vi.mock('@/lib/evaluation-application/payments', () => ({ reconcile: m.reconcile }));
vi.mock('@/lib/preeval/payments', () => ({ reconcile: m.reconcile }));

const id = '11111111-1111-4111-8111-111111111111';
const tech = 'tech@meiyugroup.org';
function login(email: string) {
  m.authorize.mockResolvedValue({ role: 'admin', email });
  m.staffAccess.mockResolvedValue({ admin: true, actor: email });
  m.access.mockResolvedValue({ admin: true, actor: email });
}
beforeEach(() => {
  vi.resetAllMocks();
  login(tech);
  m.detail.mockImplementation(async () => ({ id, payment_verification_enabled: true }));
});

for (const [service, api] of [['evaluation', formal], ['pre-evaluation', pre]] as const) {
  describe(service + ' staff Stripe verification', () => {
    function call(method: 'GET' | 'POST', ...tail: string[]) {
      const path = ['applications', id, ...tail];
      const request = new Request('http://localhost/api/' + service + '/' + path.join('/'), {
        method, headers: { origin: 'http://localhost', 'content-type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({ email: tech, payment_verification_enabled: true }) : undefined,
      });
      return api[method](request, { params: Promise.resolve({ path }) });
    }
    const detail = () => service === 'evaluation' ? call('GET', 'admin') : call('GET');

    it('uses the authenticated account for both the detail flag and staff action', async () => {
      login(' Tech@MeiyuGroup.org ');
      expect((await (await detail()).json()).payment_verification_enabled).toBe(true);
      expect((await call('POST', 'admin', 'reconcile')).status).toBe(200);
      expect(m.reconcile).toHaveBeenCalledWith(id, 'crm');
    });

    it('denies other staff on both the new and previous route even with forged form values', async () => {
      login('other@example.invalid');
      expect((await (await detail()).json()).payment_verification_enabled).toBe(false);
      expect((await call('POST', 'admin', 'reconcile')).status).toBe(403);
      expect((await call('POST', 'reconcile')).status).toBe(403);
      expect(m.reconcile).not.toHaveBeenCalled();
    });

    it('requires staff access for CRM even if a customer has the same email', async () => {
      m.staffAccess.mockRejectedValue(new AppError('access_denied', 403));
      m.access.mockResolvedValue({ admin: false, actor: 'customer' });
      m.authorize.mockResolvedValue({ role: 'customer', email: tech });
      expect((await call('POST', 'admin', 'reconcile')).status).toBe(403);
      expect(m.reconcile).not.toHaveBeenCalled();
      expect((await call('POST', 'reconcile')).status).toBe(200);
      expect(m.reconcile).toHaveBeenCalledWith(id, 'customer');
    });

    it('retains office restrictions and reports stale attempts', async () => {
      const auth = service === 'evaluation' ? m.staffAccess : m.authorize;
      auth.mockRejectedValueOnce(new AppError('access_denied', 403));
      expect((await call('POST', 'admin', 'reconcile')).status).toBe(403);
      expect(m.reconcile).not.toHaveBeenCalled();
      m.reconcile.mockRejectedValueOnce(new AppError('payment_changed', 409));
      expect((await call('POST', 'admin', 'reconcile')).status).toBe(409);
    });
  });
}

it('preserves the pre-evaluation Stripe configuration gate', async () => {
  m.detail.mockResolvedValue({ id, payment_verification_enabled: false });
  const response = await pre.GET(new Request('http://localhost/api/pre-evaluation/applications/' + id),
    { params: Promise.resolve({ path: ['applications', id] }) });
  expect((await response.json()).payment_verification_enabled).toBe(false);
});
