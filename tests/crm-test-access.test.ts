import { beforeEach, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/staff-workspace/route';

const m = vi.hoisted(() => ({
  staff: vi.fn(), production: vi.fn(), live: vi.fn(), batch: vi.fn(), snapshot: vi.fn(),
  liveBatch: vi.fn(), liveSnapshot: vi.fn(), preview: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/staff/session', () => ({ requireStaff: m.staff }));
vi.mock('@/lib/preeval/production', () => ({ productionMode: m.production }));
vi.mock('@/lib/crm/live-db', () => ({ liveEnabled: m.live }));
vi.mock('@/lib/crm/live-server', () => ({ liveBatch: m.liveBatch, liveSnapshot: m.liveSnapshot }));
vi.mock('@/lib/crm/workspace-server', () => ({ workspaceBatch: m.batch, workspaceSnapshot: m.snapshot }));
vi.mock('@/lib/crm/status-server', () => ({ statusAccess: vi.fn() }));
vi.mock('@/lib/application/intake-server', () => ({ requireIntakePreview: m.preview }));

const staff = { email: 'other@meiyugroup.org', offices: ['Miami'], staffRole: 'admin' };
const get = (query: string) => GET(new Request('http://localhost/api/staff-workspace?' + query));

beforeEach(() => {
  vi.resetAllMocks();
  m.staff.mockResolvedValue(staff);
  m.live.mockReturnValue(true);
  m.production.mockReturnValue(false);
  m.batch.mockResolvedValue({ rows: [] });
  m.liveBatch.mockResolvedValue({ rows: [] });
});

it.each(['', '&mode=scroll', '&mode=scroll&after=cursor', '&export=csv'])(
  'denies other staff before reading Test data for %s', async suffix => {
    const response = await get('source=preview' + suffix);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'access_denied' });
    expect(m.preview).not.toHaveBeenCalled();
    expect(m.batch).not.toHaveBeenCalled();
    expect(m.snapshot).not.toHaveBeenCalled();
    expect(m.liveBatch).not.toHaveBeenCalled();
    expect(m.liveSnapshot).not.toHaveBeenCalled();
  },
);

it('protects a preview-only store even without an explicit source', async () => {
  m.live.mockReturnValue(false);
  expect((await get('mode=scroll')).status).toBe(403);
  expect(m.batch).not.toHaveBeenCalled();
});

it('keeps normal live and production formal lists available with office scope', async () => {
  const query = 'view=formal&mode=scroll&filter=paid';
  expect((await get(query)).status).toBe(200);
  expect(m.liveBatch).toHaveBeenCalledWith({ view: 'formal', filter: 'paid' }, staff);
  m.production.mockReturnValue(true);
  expect((await get(query)).status).toBe(200);
  expect(m.batch).toHaveBeenCalledWith({ view: 'formal', filter: 'paid' }, staff, true);
  expect((await get(query + '&source=preview')).status).toBe(403);
});

it('preserves the authorized staff scope for Test', async () => {
  const tech = { ...staff, email: 'tech@meiyugroup.org' };
  m.staff.mockResolvedValue(tech);
  expect((await get('mode=scroll&source=preview')).status).toBe(200);
  expect(m.preview).toHaveBeenCalledOnce();
  expect(m.batch).toHaveBeenCalledWith({}, tech, false);
});
