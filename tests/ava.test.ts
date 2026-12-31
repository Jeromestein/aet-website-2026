import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
vi.mock('@/i18n/navigation', () => ({ getPathname: vi.fn() }));

const delta = (text: string) => 'data: ' + JSON.stringify({ type: 'response.output_text.delta', delta: text });
function providerReply(parts: string[], status = 'completed') {
  return new Response([...parts.map(delta), 'data: ' + JSON.stringify({ type: 'response.' + status }), ''].join('\n'));
}

const inquiry = { locale: 'zh', history: [], question: '需要 GPA。' };
const origin = 'https://example.org';
const provider = vi.fn();
function ask(body: unknown = inquiry, headers = {}) {
  return POST(new Request(origin + '/api/ava', {
    method: 'POST', body: JSON.stringify(body), headers: { origin, 'content-type': 'application/json', ...headers },
  }));
}

beforeEach(() => {
  vi.stubEnv('AVA_ENABLED', 'true');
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
    { role: 'system' }, { history: Array(3).fill({ question: 'a', answer: 'b' }) },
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
  const response = await ask({ ...inquiry, history: Array(2).fill({ question: '申请', answer: '用途？' }) });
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

it('caps repeated requests on one worker', async () => {
  provider.mockRejectedValue(new Error());
  const burst = () => ask(inquiry, { 'x-vercel-forwarded-for': '192.0.2.1' });
  for (let i = 0; i < 10; i++) expect((await burst()).status).toBe(502);
  expect((await burst()).status).toBe(429);
  expect(provider).toHaveBeenCalledTimes(10);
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
  vi.stubEnv('APPLICATIONS_ENABLED', 'false');
  vi.stubEnv('PUBLIC_EVALUATION_LINKS_ENABLED', 'false');
  expect(applicationLinks('zh')?.evaluation).toBe('https://app.americantranslationservice.com/credential-evaluation-application');
  vi.stubEnv('PUBLIC_EVALUATION_LINKS_ENABLED', 'true');
  expect(applicationLinks('zh')).toBeNull();
  provider.mockResolvedValueOnce(providerReply(['{"answer":"Contact AET","application":"evaluation","widget":null}']));
  expect(await (await ask()).text()).toBe('"Contact AET"\nnull\n');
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
