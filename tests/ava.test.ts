import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/ava/route';
import { avaEnabled } from '@/lib/ava-config';
import { courseEvaluation } from '@/lib/pricing';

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
  provider.mockResolvedValueOnce(new Response('data: {"type":"response.completed"}\n'));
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
    'data: {"type":"response.output_text.delta","delta":"你好"}', '',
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

it('caps repeated requests on one worker', async () => {
  provider.mockRejectedValue(new Error());
  const burst = () => ask(inquiry, { 'x-vercel-forwarded-for': '192.0.2.1' });
  for (let i = 0; i < 10; i++) expect((await burst()).status).toBe(502);
  expect((await burst()).status).toBe(429);
  expect(provider).toHaveBeenCalledTimes(10);
});
