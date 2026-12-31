import { beforeEach, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/preeval/domain';
import { POST } from '@/app/api/staff-ava/route';

const mocks = vi.hoisted(() => ({ staff: vi.fn(), overview: vi.fn(), detail: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/staff/session', () => ({ requireStaff: mocks.staff }));
vi.mock('@/lib/ava-dashboard', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/ava-dashboard')>(),
  overview: mocks.overview, conversation: mocks.detail,
}));

const filters = { from: '2026-12-01', to: '2026-12-31', query: '', locale: '', status: '', page: 1 };
const detail = { id: crypto.randomUUID() };
const origin = 'http://localhost:3037';
const post = (body: unknown, source = origin) => POST(new Request(origin + '/api/staff-ava', {
  method: 'POST', headers: { origin: source, 'content-type': 'application/json' }, body: JSON.stringify(body),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.staff.mockResolvedValue({ email: 'tech@meiyugroup.org' });
});

it.each([filters, detail])('checks membership before any dashboard lookup', async input => {
  mocks.staff.mockRejectedValueOnce(new AppError('access_denied', 401));
  expect((await post(input)).status).toBe(401);
  mocks.staff.mockResolvedValue({ staffRole: 'admin', email: 'other@meiyugroup.org' });
  expect((await post(input)).status).toBe(403);
  expect((await post({ ...input, email: 'tech@meiyugroup.org' })).status).toBe(403);
  expect(mocks.overview).not.toHaveBeenCalled();
  expect(mocks.detail).not.toHaveBeenCalled();
});

it('rejects invalid ranges, pagination, extra fields and foreign origins', async () => {
  expect((await post(filters, 'https://example.org')).status).toBe(403);
  for (const change of [{ from: '2025-01-01' }, { to: '2026-11-30' }, { to: '2026-12-32' },
    { status: 'unknown' }, { page: 0 }, { query: 'a'.repeat(121) }, { ...detail }, { source: 'production' }]) {
    expect((await post({ ...filters, ...change })).status).toBe(400);
  }
  expect(mocks.overview).not.toHaveBeenCalled();
  expect(mocks.detail).not.toHaveBeenCalled();
});

it('separates the list and transcript requests and prevents caching', async () => {
  const query = { ...filters, locale: 'es', status: 'completed', query: '192.0.2.1' };
  mocks.overview.mockResolvedValue({ conversations: 1 });
  const list = await post(query);
  expect(await list.json()).toEqual({ conversations: 1 });
  expect(mocks.overview).toHaveBeenCalledWith(query);
  expect(mocks.detail).not.toHaveBeenCalled();
  mocks.detail.mockResolvedValue([{ ip: query.query }]);
  const result = await post(detail);
  expect(await result.json()).toEqual([{ ip: query.query }]);
  expect(mocks.detail).toHaveBeenCalledWith(detail.id);
  for (const response of [list, result]) expect(response.headers.get('cache-control')).toBe('private, no-store');
  mocks.detail.mockResolvedValue([]);
  expect((await post(detail)).status).toBe(404);
});

it('keeps database diagnostics out of error responses', async () => {
  mocks.detail.mockRejectedValue(new Error('private query'));
  const result = await post(detail);
  expect(result.status).toBe(503);
  expect(await result.json()).toEqual({ error: 'service_unavailable' });
});
