import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entryPath, transcriptText, usageOf } from '@/lib/ava-data';
import { getLegalContent } from '@/lib/legal';
import { visitorIdentity } from '@/lib/ava-records';
import { avaEnabled } from '@/lib/ava-config';
import { GET } from '@/app/api/internal/ava/cleanup/route';

vi.mock('server-only', () => ({}));
afterEach(() => { vi.unstubAllEnvs(); });

describe('Ava data minimization', () => {
  beforeEach(() => { vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'true'); });
  it.each([
    ['Email áva+test@example.invalid', '[email]'],
    ['+1 (202) 555-0188', '[number]'],
    ['２０２－５５５－０１８８', '[number]'],
    ['SSN 123-45-6789', '[id]'],
    ['IOE1234567890', '[id]'],
    ['身份证号 11010119900101000X', '[id]'],
    ['pasaporte AB1234567', '[id]'],
    ['https://example.invalid/?email=private', '[link]'],
  ])('masks %s', (value, replacement) => {
    const result = transcriptText(value, 500);
    expect(result).toContain(replacement);
    expect(result).not.toMatch(/\d|example|private/);
  });
  it('retains service questions and bounds the normalized result', () => {
    const q = 'H-1B RFE, GPA 3.65, $180 in 8 business days';
    expect(transcriptText(q, 500)).toBe(q);
    expect(transcriptText('a'.repeat(499) + '😊', 500)).toHaveLength(499);
    expect(transcriptText('\u200b\u0000', 500)).toBe('');
  });
  it('never persists referrer data or arbitrary paths', () => {
    expect(entryPath('/es/pricing?a=hidden#other')).toBe('/es/pricing');
    expect(entryPath('/zh/blog/customer-123?test')).toBe('/zh/blog');
    expect(entryPath('/admin/CRM')).toBeNull();
    expect(entryPath('/status/private')).toBeNull();
    expect(entryPath('/es/application?order=secret#receipt')).toBe('/es/application');
    expect(entryPath('https://example.org/')).toBeNull();
  });
});

it('keeps test content bounded and separates unprotected sessions from protected ones', () => {
  vi.stubEnv('AVA_VISITOR_SECRET', 'x'.repeat(32));
  vi.stubEnv('VERCEL', undefined);
  vi.stubEnv('VERCEL_ENV', undefined);
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'false');
  const notice = () => getLegalContent('privacy').sections.find(section => section.id === 'ask-ava')?.html;
  const identity = (cookie = '') => visitorIdentity(new Request('http://localhost/api/ava', { headers: { cookie } }));
  const test = identity();
  const text = 'ava@example.invalid 202-555-0188 IOE1234567890';
  expect(transcriptText(text + '\0extra', text.length)).toBe(text);
  expect(transcriptText(text, 1600)).toBe(text);
  expect(notice()).toContain('no automatic deletion date');
  expect(notice()).toContain('IP addresses');
  expect(test.clientIp).toBe('127.0.0.1');
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'true');
  expect(notice()).toContain('90 days');
  expect(identity().clientIp).toBeNull();
  expect(identity(test.cookie).visitor).not.toBe(test.visitor);
  expect(identity(test.cookie).ipKey).toBe(test.ipKey);
  expect(transcriptText(text, 1600)).toBe('[email] [number] [id]');
});

it('accounts separately for regular, cached, short and long cache writes', () => {
  const usage = { input_tokens: 100, output_tokens: 20,
    input_tokens_details: { cached_tokens: 20, cache_write_tokens: 40, cache_write_tokens_details: { ttl_12h_tokens: 10 } } };
  expect(usageOf({ usage }).usd).toBeCloseTo(.000407, 9);
  expect(usageOf({ service_tier: 'priority', usage }).usd).toBeNull();
  expect(usageOf({ usage: { ...usage, input_tokens: 55 } }).usd).toBeNull();
  expect(usageOf({ usage: { input_tokens: 12, output_tokens: 1 } })).toMatchObject({ input: 12, output: 1, usd: null });
  expect(usageOf(undefined)).toMatchObject({ input: null, output: null, usd: null });
});

it('binds visitor identity to a signed cookie, ignoring spoofed proxy headers', () => {
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'true');
  vi.stubEnv('AVA_VISITOR_SECRET', 'a'.repeat(32));
  vi.stubEnv('VERCEL', '1');
  const identity = (cookie = '', ip = '192.0.2.1') => visitorIdentity(new Request('https://example.org/api/ava', {
    headers: { cookie, 'x-vercel-forwarded-for': ip, 'x-forwarded-for': '192.0.2.100' },
  }));
  const a = identity();
  expect(a.cookie).toMatch(/HttpOnly; SameSite=Strict; Max-Age=86400; Secure/);
  expect(JSON.stringify(a)).not.toContain('192.0.2.');
  expect(identity(a.cookie).visitor).toBe(a.visitor);
  expect(identity(a.cookie, '192.0.2.2').ipKey).not.toBe(a.ipKey);
  expect(identity(a.cookie.replace(a.visitor, crypto.randomUUID())).visitor).not.toBe(a.visitor);
  expect(() => identity('', '')).toThrow('Missing client address');
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'false');
  expect(identity().clientIp).toBe('192.0.2.1');
  expect(identity('', '2001:db8::1').clientIp).toBe('2001:db8::1');
  expect(identity().ipKey).toBe(a.ipKey);
  expect(identity().cookie).not.toContain('192.0.2.');
});

it('blocks hosted Preview even with credentials and a feature switch', () => {
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('AVA_VISITOR_SECRET', 'x'.repeat(32));
  vi.stubEnv('AVA_ENABLED', 'true');
  vi.stubEnv('OPENAI_API_KEY', 'synthetic');
  expect(avaEnabled()).toBe(false);
});

it('protects scheduled cleanup independently of the chat route', async () => {
  vi.stubEnv('CRON_SECRET', 's'.repeat(32));
  vi.stubEnv('VERCEL_ENV', 'preview');
  const url = 'https://example.org/api/internal/ava/cleanup';
  expect((await GET(new Request(url))).status).toBe(401);
  expect((await GET(new Request(url, { headers: { authorization: 'Bearer ' + 's'.repeat(32) } }))).status).toBe(404);
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED', 'false');
  expect((await GET(new Request(url, { headers: { authorization: 'Bearer ' + 's'.repeat(32) } }))).status).toBe(204);
});
