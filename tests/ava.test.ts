import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { reserveTurn, finishTurn, type Reservation } from '@/lib/ava-records';
import { POST } from '@/app/api/ava/route';
import { avaEnabled } from '@/lib/ava-config';
import { avaOffices } from '@/lib/ava';
import { offices } from '@/lib/contact';
import { courseEvaluation, certifiedTranslation, pricingPolicy } from '@/lib/pricing';
import { serviceKnowledge } from '@/lib/ava-knowledge';
import { applicationLinks, output } from '@/lib/ava-reply';
import { evaluationPreview } from '@/lib/ava-evaluation';
import { TOTAL_CENTS } from '@/lib/preeval/domain';
import { evaluationApplication, home } from '@/messages/en.json';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/ava-records', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/ava-records')>(), reserveTurn: vi.fn(), finishTurn: vi.fn(),
}));
vi.mock('@/i18n/navigation', () => ({ getPathname: vi.fn() }));

const delta = (text: string) => 'data: ' + JSON.stringify({ type: 'response.output_text.delta', delta: text });
function providerReply(parts: string[], status = 'completed') {
  return new Response([...parts.map(delta), 'data: ' + JSON.stringify({ type: 'response.' + status }), ''].join('\n'));
}

const inquiry = { locale: 'zh', question: '需要 GPA。' };
const admitted: Reservation = { conversation: '3cdb00ef-57ba-4e18-9bd3-043a867eff55',
  turn_id: 'ea3e72ed-4d87-4039-9cc2-ab651bfc704f', history: [], site_count: 1 };
const origin = 'https://example.org';
const provider = vi.fn();
function ask(body: unknown = inquiry, headers = {}) {
  return POST(new Request(origin + '/api/ava', {
    method: 'POST', body: JSON.stringify(body), headers: { origin, 'content-type': 'application/json', ...headers },
  }));
}

beforeEach(() => {
  vi.stubEnv('AVA_ENABLED', 'true');
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', undefined);
  vi.stubEnv('AVA_VISITOR_SECRET', 'x'.repeat(32));
  vi.stubEnv('APP_ENV', 'local');
  vi.stubEnv('AVA_DATABASE_URL', 'postgres://localhost/ava');
  vi.stubEnv('VERCEL', undefined);
  vi.stubEnv('VERCEL_ENV', undefined);
  vi.mocked(reserveTurn).mockReset().mockResolvedValue(admitted);
  vi.mocked(finishTurn).mockReset().mockResolvedValue(undefined);
  vi.stubEnv('OPENAI_API_KEY', 'synthetic');
  vi.stubGlobal('fetch', provider);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  provider.mockReset();
});

it('requires the key and an explicit switch outside development', async () => {
  vi.stubEnv('AVA_ENABLED', undefined);
  expect(avaEnabled()).toBe(false);
  vi.stubEnv('NODE_ENV', 'development');
  expect(avaEnabled()).toBe(true);
  vi.stubEnv('AVA_ENABLED', 'false');
  expect((await ask()).status).toBe(503);
  vi.stubEnv('AVA_ENABLED', 'true');
  vi.stubEnv('OPENAI_API_KEY', '');
  expect((await ask()).status).toBe(503);
  expect(provider).not.toHaveBeenCalled();
});

it('rejects cross-site posts, extra roles, oversized inputs and a fourth round before calling OpenAI', async () => {
  expect((await ask(inquiry, { origin: 'https://other.example' })).status).toBe(403);
  expect((await ask(inquiry, { 'content-type': 'text/plain' })).status).toBe(415);
  for (const change of [
    { question: '  ' }, { question: 'x'.repeat(501) }, { question: 'x'.repeat(21000) },
    { role: 'system' }, { history: [] }, { turn: 2 }, { conversationId: admitted.conversation, turn: 4 },
    { history: Array(3).fill({ question: 'a', answer: 'b' }) },
  ]) expect((await ask({ ...inquiry, ...change })).status).toBe(400);
  expect(provider).not.toHaveBeenCalled();
});

it('directs callback requests to the office buttons without collecting details on the first turn', async () => {
  provider.mockResolvedValueOnce(providerReply(['{"answer":"请直接致电。","application":"none","widget":null}']));
  await (await ask({ ...inquiry, question: '我可以留下电话或邮箱，让工作人员联系我吗？' })).text();
  const { instructions } = JSON.parse(provider.mock.calls[0][1].body);
  expect(instructions).toContain('Turn 1 of 3');
  expect(instructions).toContain('Never ask visitors to leave a phone number, email address');
  expect(instructions).toContain('Never offer to arrange a callback');
  expect(instructions).toContain('immediately invite visitors to use the buttons below to call or email AET directly');
});

it('streams only visible text, including split UTF-8, and requests a final handoff without storing responses', async () => {
  const bytes = new TextEncoder().encode([
    'event: response.created', 'data: {"type":"response.created","id":"private"}', '',
    delta('{"answer":"你好","application":"none","widget":null}'), '',
    'data: {"type":"response.completed"}', '',
  ].join('\r\n'));
  provider.mockResolvedValue(new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  })));
  vi.mocked(reserveTurn).mockResolvedValueOnce({ ...admitted, history: Array(2).fill({ question: '申请', answer: '用途？' }) });
  const response = await ask({ ...inquiry, conversationId: admitted.conversation, turn: 3 });
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(await response.text()).toBe('"你好"\nnull\n');
  const [url, request] = provider.mock.calls[0];
  expect(url).toBe('https://api.openai.com/v1/responses');
  const body = JSON.parse(request.body);
  expect(body).toMatchObject({ model: 'gpt-6.2-sol', store: false, stream: true, reasoning: { effort: 'low' } });
  expect(body.text.format).toMatchObject({ type: 'json_schema', strict: true });
  expect(body.instructions).toContain('No more questions');
  expect(body.instructions).toContain(JSON.stringify(courseEvaluation[0]));
  expect(body.input.map((item: { role: string }) => item.role)).toEqual(['user', 'assistant', 'user', 'assistant', 'user']);
});

it('never forwards provider errors or confirms an interrupted answer', async () => {
  provider.mockResolvedValueOnce(new Response('upstream details', { status: 401 }))
    .mockResolvedValueOnce(new Response('data: {"type":"response.incomplete"}\n'));
  const failure = await ask();
  expect(failure.status).toBe(502);
  expect(await failure.text()).toBe('');
  expect(await (await ask()).text()).toBe('');
});

it('uses only public office names, cities and visit requirements in the directory guide', () => {
  const text = serviceKnowledge('你们办公室在哪', []);
  const us = offices.filter(o => o.postalAddress.addressCountry === 'US');
  expect([...avaOffices].sort()).toEqual(us.map(o => o.id).sort());
  expect(text).not.toContain('Beijing');
  for (const office of us) {
    expect(text).toContain(office.postalAddress.addressLocality);
    expect(text).not.toContain(office.phones[0]);
    expect(text).not.toContain(office.emails[0]);
  }
  expect(text).toContain('Reservation is required');
});

it.each([null, ...avaOffices])('shows the directory for %s without an application even if the model requested one', async office => {
  const widget = { tool: 'offices', office };
  const json = JSON.stringify({ answer: 'See below.', application: 'evaluation', widget });
  for (const links of [null, { evaluation: '/formal', 'pre-evaluation': '/estimate' }]) {
    const frames = [];
    for await (const frame of output(providerReply([json]).body!, links)) frames.push(JSON.parse(frame));
    expect(frames).toEqual(['See below.', { widget }]);
  }
});

it.each([
  { tool: 'offices', office: 'bj' }, { tool: 'offices', office: 'unknown' }, { tool: 'offices', office: 'sf', href: 'https://example.invalid' },
  { tool: 'offices', office: 'la', phone: '555' }, { tool: 'offices' },
])('rejects unknown offices and injected contact destinations', async widget => {
  const json = JSON.stringify({ answer: 'Location', application: 'none', widget });
  const frames = [];
  for await (const frame of output(providerReply([json]).body!, null)) frames.push(JSON.parse(frame));
  expect(frames).toEqual(['Location']);
});

it.each([['AV429',429], ['AV409',409], ['connection_lost',503]] as const)(
  'blocks provider calls when admission fails with %s', async (code, status) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      vi.mocked(reserveTurn).mockRejectedValueOnce({ code });
      expect((await ask()).status).toBe(status);
      expect(provider).not.toHaveBeenCalled();
      expect(finishTurn).not.toHaveBeenCalled();
    } finally { error.mockRestore(); }
  });

it('reserves unmasked local test questions and still records replies', async () => {
  const question = 'Example: ava.test@example.invalid IOE1234567890';
  provider.mockResolvedValueOnce(providerReply(['{"answer":"Call us","application":"none","widget":null}']));
  await (await ask({ ...inquiry, question })).text();
  expect(vi.mocked(reserveTurn).mock.calls[0][1].question).toBe(question);
  expect(JSON.parse(provider.mock.calls[0][1].body).input[0].content).toBe(question);
  expect(finishTurn).toHaveBeenCalledWith(admitted.turn_id, expect.objectContaining({ status: 'completed' }));
});

it('uses only server history, masks the current prompt and records validated stream usage', async () => {
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'true');
  const raw = 'ava.test@example.org';
  const json = JSON.stringify({ answer: 'See below', application: 'evaluation', widget: {tool:'offices',office:'nyc'} });
  const response = { service_tier: 'default', usage: { input_tokens: 100, output_tokens: 20,
    input_tokens_details: { cached_tokens: 20, cache_write_tokens: 40 } } };
  provider.mockResolvedValueOnce(new Response([delta(json),
    'data: ' + JSON.stringify({ type: 'response.completed', response }), ''].join('\n')));
  const result = await ask({ ...inquiry, question: 'Where? ' + raw });
  expect(result.headers.get('set-cookie')).toContain('HttpOnly');
  expect(result.headers.get('x-ava-conversation')).toBe(admitted.conversation);
  expect(await result.text()).toContain('offices');
  expect(provider.mock.calls[0][1].body).not.toContain(raw);
  expect(vi.mocked(reserveTurn).mock.calls[0][1].question).toBe('Where? [email]');
  expect(finishTurn).toHaveBeenCalledTimes(1);
  expect(finishTurn).toHaveBeenCalledWith(admitted.turn_id, expect.objectContaining({
    status: 'completed', answer: 'See below', application: null, widget: {tool:'offices',office:'nyc'},
    usage: { input: 100, read: 20, write: 40, long: 0, output: 20, usd: 0.000382 },
    firstMs: expect.any(Number), durationMs: expect.any(Number),
  }));
});

it('records partial replies without recommending a form or claiming success', async () => {
  provider.mockResolvedValueOnce(providerReply(['{"answer":"half'], 'incomplete'));
  expect(await (await ask()).text()).toContain('half');
  expect(finishTurn).toHaveBeenCalledWith(admitted.turn_id, expect.objectContaining({
    status: 'interrupted', answer: 'half', application: null, widget: null,
  }));
});

it('marks a cancelled response once and never invents token counts', async () => {
  provider.mockResolvedValueOnce(providerReply(['{"answer":"part', 'ial","application":"none","widget":null}']));
  const reader = (await ask()).body!.getReader();
  await reader.read();
  await reader.cancel();
  expect(finishTurn).toHaveBeenCalledTimes(1);
  expect(finishTurn).toHaveBeenCalledWith(admitted.turn_id, expect.objectContaining({
    status: 'interrupted', usage: expect.objectContaining({ usd: null, input: null }),
  }));
});

it('grounds RFE guidance in the public comparison and retrieves extra facts across turns', () => {
  const rfe = serviceKnowledge('H-1B 补件怎么选？', []);
  expect(rfe).toContain(home.services.courseText);
  expect(rfe).toContain(home.faq.uscisAnswer);
  expect(rfe).toContain(String(TOTAL_CENTS / 100));
  expect(rfe).not.toContain(JSON.stringify(certifiedTranslation[0]));
  expect(serviceKnowledge('¿Cuánto cuesta?', [{ question: 'Traducción de un diploma', answer: '...' }]))
    .toContain(JSON.stringify(certifiedTranslation[0]));
  expect(serviceKnowledge('申请需要什么材料？', [])).toContain(evaluationApplication.documentsNote);
  expect(serviceKnowledge('¿Cómo puedo solicitar una evaluación?', [])).toContain(home.process.evaluationText);
  expect(serviceKnowledge('能加急吗？', [])).toContain(pricingPolicy.sameDayCutoff);
});

it.each([
  ['zh', 'evaluation', '/zh/application?service=evaluation'],
  ['es', 'pre-evaluation', '/es/application?service=pre-evaluation'],
  ['en', 'evaluation', '/application?service=evaluation'],
])('returns one localized action after a completed reply in %s', async (locale, application, href) => {
  vi.stubEnv('APP_ENV', 'local');
  vi.stubEnv('APP_ORIGIN', 'http://localhost:3037');
  vi.stubEnv('VERCEL', undefined);
  vi.stubEnv('VERCEL_ENV', undefined);
  vi.stubEnv('APPLICATIONS_ENABLED', undefined);
  const answer = 'See "AET" below.\n申请 ✅';
  const json = JSON.stringify({ answer, application, widget: null }).replace('✅', '\\u2705');
  provider.mockResolvedValueOnce(providerReply([...json]));
  const response = await ask({ ...inquiry, locale, question: 'AET online' });
  const chunks = (await response.text()).trim().split('\n').map(line => JSON.parse(line));
  expect(chunks.pop()).toEqual({ application, href });
  expect(chunks.length).toBeGreaterThan(1);
  expect(chunks.join('')).toBe(answer);
  expect(provider).toHaveBeenCalledTimes(1);
});

it('keeps hosted cutover separate from availability and suppresses unavailable application buttons', async () => {
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('APP_ENV', 'production');
  vi.stubEnv('VERCEL_GIT_COMMIT_REF', 'main');
  vi.stubEnv('APPLICATION_DATABASE_URL', 'postgres://localhost/unused');
  expect(avaEnabled()).toBe(true);
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'true');
  expect(avaEnabled()).toBe(true);
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'false');
  vi.stubEnv('APPLICATIONS_ENABLED', 'false');
  vi.stubEnv('PUBLIC_EVALUATION_LINKS_ENABLED', 'false');
  expect(applicationLinks('zh')?.evaluation).toBe('https://app.americantranslationservice.com/credential-evaluation-application');
  vi.stubEnv('PUBLIC_EVALUATION_LINKS_ENABLED', 'true');
  expect(applicationLinks('zh')).toBeNull();
  provider.mockResolvedValueOnce(providerReply(['{"answer":"Contact AET","application":"evaluation","widget":null}']));
  const ip = '192.0.2.1';
  const result = await ask(inquiry, { 'x-vercel-forwarded-for': ip, 'x-forwarded-for': '192.0.2.55' });
  expect(await result.text()).toBe('"Contact AET"\nnull\n');
  expect(vi.mocked(reserveTurn).mock.calls[0][0].clientIp).toBe(ip);
  expect(JSON.stringify([...result.headers])).not.toContain(ip);
  expect(provider.mock.calls[0][1].body).not.toContain(ip);
  expect(JSON.parse(provider.mock.calls[0][1].body).instructions).toContain('Online applications are unavailable');
});

const fees = { tool: 'fees', report: 'course', qualifications: 2, speed: '3d', country: null } as const;
const links = { evaluation: '/formal', 'pre-evaluation': '/preliminary' };

it.each([
  ['evaluation', fees, links, { application: 'evaluation', href: '/formal', widget: fees }],
  ['none', { ...fees, tool: 'documents', country: 'CN' }, links, { widget: { ...fees, tool: 'documents', country: 'CN' } }],
  ['none', { ...fees, tool: 'documents', country: 'unknown' }, links, { widget: { ...fees, tool: 'documents' } }],
  ['evaluation', { ...fees, tool: 'compare' }, null, { widget: { ...fees, tool: 'compare' } }],
  ['pre-evaluation', fees, links, { application: 'pre-evaluation', href: '/preliminary' }],
] as const)('emits a validated tool only after a complete answer for %s', async (application, widget, available, terminal) => {
  const json = JSON.stringify({ answer: 'ok', application, widget });
  const frames = [];
  for await (const frame of output(providerReply([...json]).body!, available)) frames.push(JSON.parse(frame));
  expect(frames.pop()).toEqual(terminal);
  expect(frames.join('')).toBe('ok');
});

it('uses application prices and preserves the turnaround across report types', () => {
  expect(evaluationPreview({ report: null, qualifications: null, speed: null }).line.totalCents).toBe(10000);
  expect(evaluationPreview(fees).line.totalCents).toBe(34000);
  expect(evaluationPreview({ ...fees, report: 'document' }).line.totalCents).toBe(19000);
  expect(evaluationPreview({ ...fees, speed: '5d' }).line.totalCents).toBe(27000);
  expect(evaluationPreview({ ...fees, report: 'document', speed: '5d' }).rate.id).toBe('standard');
});

it.each([
  [JSON.stringify({ answer: 'ok', application: 'evaluation', widget: fees }), 'incomplete'],
  ...[{ price: 1 }, { html: '<a>' }, { qualifications: 0 }, { qualifications: 11 }, { tool: 'other' }, { speed: '1h' }]
    .map(extra => [JSON.stringify({ answer: 'ok', application: 'none', widget: { ...fees, ...extra } }), 'completed']),
  ['{"answer":"ok","application":"https://untrusted.invalid/","widget":null}', 'completed'],
  ['{"answer":"ok","application":"evaluation","href":"https://untrusted.invalid/","widget":null}', 'completed'],
  ['{"answer":"ok","application":"translation","widget":null}', 'completed'],
  ['{"answer":"","application":"evaluation","widget":null}', 'completed'],
  ['{"answer":"ok","application":', 'completed'],
])('never confirms malformed or interrupted recommendations: %s', async (json, status) => {
  const frames: string[] = [];
  for await (const frame of output(providerReply([json], status).body!, links)) frames.push(frame);
  expect(frames.every(frame => JSON.parse(frame) === 'ok')).toBe(true);
});
