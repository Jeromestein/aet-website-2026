import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listenForPhoneClicks, trackSubmission } from '../lib/ga4-browser';
import { checkoutAnalytics, schedulePurchase } from '../lib/ga4-purchase';
import { ga4Id, isGa4ProductionHost } from '../lib/ga4';

const { jar, jobs } = vi.hoisted(() => ({
  jar: new Map<string, { value: string }>(),
  jobs: [] as Array<() => Promise<void>>,
}));
vi.mock('server-only', () => ({}));
vi.mock('@/i18n/navigation', () => ({ getPathname: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('next/server', () => ({ after: (job: () => Promise<void>) => jobs.push(job) }));

const origin = 'https://www.americantranslationservice.com';
const client = '123.456';
const session = '1700000000';
const payment = { paymentId: 'internal-payment', cents: 1884, analytics: { client, session } };

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'production');
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('GA4_API_SECRET', 'synthetic');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  jar.clear();
  jobs.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function browserAt(path: string) {
  const saved = new Map<string, string>();
  const browser = {
    location: new URL(path, origin), gtag: vi.fn(),
    sessionStorage: { getItem: saved.get.bind(saved), setItem: saved.set.bind(saved) },
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  };
  vi.stubGlobal('window', browser);
  return browser;
}

describe('GA4 public events', () => {
  it('only enables the Google tag on live AET hosts in production', () => {
    const host = new URL(origin).hostname;
    expect(isGa4ProductionHost(host)).toBe(true);
    expect(isGa4ProductionHost('americantranslationservice.com')).toBe(true);
    expect(isGa4ProductionHost('localhost')).toBe(false);
    expect(isGa4ProductionHost('aet-website-2026.vercel.app')).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'preview');
    expect(isGa4ProductionHost(host)).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'production');
    vi.stubEnv('NODE_ENV', 'development');
    expect(isGa4ProductionHost(host)).toBe(false);
  });

  it('sends one event per submission without URL parameters or request IDs', () => {
    const browser = browserAt('/zh/application?applicationId=private#token');
    trackSubmission('evaluation', 'request1');
    trackSubmission('evaluation', 'request1');
    trackSubmission('pre-evaluation', 'request2');
    trackSubmission('evaluation', 'request3');
    const params = { send_to: ga4Id, page_location: origin + '/zh/application', page_referrer: '' };
    expect(browser.gtag.mock.calls).toEqual([
      ['event', 'evaluation_submitted', params], ['event', 'pre_evaluation_submitted', params],
      ['event', 'evaluation_submitted', params],
    ]);
  });

  it.each([
    ['/zh/privacy/', 'footer', '', 'floating', 'la'],
    ['/es/terms', 'footer', '', 'footer', 'la'],
    ['/certified-translation', 'header', '', 'hero', 'la'],
    ['/fce-google/', '[data-phone-placement]', 'hero', 'hero', 'la'],
    ['/fce-google/', '[data-phone-placement]', 'office_card', 'office_card', 'la'],
    ['/contact', '[data-phone-office]', 'sf', 'office_card', 'sf'],
    ['/zh/certified-translation', '[data-phone-office]', 'miami', 'office_card', 'la'],
    ['/blog/guide', 'article', '', 'article', 'la'],
    ['/es/application', '[data-phone-placement]', 'private', 'inline', 'la'],
  ])('classifies a %s phone click inside %s (%s)', (path, selector, value, placement, office) => {
    const browser = browserAt(path + '?applicationId=private#secret');
    listenForPhoneClicks(window);
    const handler = browser.addEventListener.mock.calls[0][1];
    const link = {
      getAttribute: (key: string) => key === 'href' ? 'tel:+19499547996' :
        key === 'data-contact-action' && placement === 'floating' ? 'floating' : null,
      closest: (query: string) => query === selector ? { getAttribute: () => value } : null,
      hasAttribute: () => false,
    };
    handler({ button: 0, target: { closest: (query: string) => query === 'a[href]' ? link : null } });
    expect(browser.gtag).toHaveBeenCalledExactlyOnceWith('event', 'phone_click', {
      send_to: ga4Id, placement, office, page_location: origin + path, page_referrer: '',
    });
  });

  it('leaves native phone links alone and rechecks the page on every click', () => {
    const browser = browserAt('/fce-google/?gclid=private');
    const cleanup = listenForPhoneClicks(window);
    const handler = browser.addEventListener.mock.calls[0][1];
    const link = { getAttribute: () => 'tel:+19499547996', closest: () => null, hasAttribute: () => false };
    const event = { button: 0, target: { closest: () => link }, preventDefault: vi.fn() };
    handler(event);
    handler({ ...event, defaultPrevented: true });
    handler({ ...event, button: 2 });
    for (const path of [
      '/status', '/zh/status/', '/es/documents', '/admin/CRM', '/pay/secret', '/payment',
      '/es/payment/result', '/gpa-calculator', '/application/private', '/unknown',
      'http://localhost:3021/contact', 'https://example.vercel.app/privacy',
    ]) {
      browser.location = new URL(path, origin);
      handler(event);
    }
    browser.location = new URL('/contact', origin);
    handler({ ...event, target: { closest: () => ({ ...link, hasAttribute: () => true }) } });
    link.getAttribute = () => 'mailto:test@example.invalid';
    handler(event);
    expect(browser.gtag).toHaveBeenCalledExactlyOnceWith('event', 'phone_click', {
      send_to: ga4Id, office: 'la', placement: 'inline', page_location: origin + '/fce-google/', page_referrer: '',
    });
    expect(event.preventDefault).not.toHaveBeenCalled();
    cleanup();
    expect(browser.removeEventListener).toHaveBeenCalledWith('click', handler);
  });

  it.each(['http://localhost:3021/application','https://example.vercel.app/application','/status'])(
    'skips %s', url => {
      const browser = browserAt(url);
      trackSubmission('evaluation','request');
      expect(browser.gtag).not.toHaveBeenCalled();
    },
  );
  it('tolerates blocked storage and analytics errors', () => {
    const browser = browserAt('/application');
    browser.sessionStorage.getItem = () => { throw Error(); };
    browser.gtag.mockImplementation(() => { throw Error(); });
    expect(() => trackSubmission('evaluation', 'request')).not.toThrow();
    expect(browser.gtag).toHaveBeenCalledOnce();
  });
});

describe('GA4 Stripe purchase', () => {
  it.each(['GS1.1.1700000000.1.1', 'GS2.1.s1700000000$o2$g1'])('uses only existing stream identifiers from %s', async value => {
    jar.set('_ga', { value: 'GA1.1.' + client });
    jar.set('_ga_7SF10M7GBE', { value });
    expect(await checkoutAnalytics(true)).toEqual({ ga4: { client, session } });
    expect(await checkoutAnalytics(false)).toBeNull();
    jar.set('_ga', { value: 'unexpected' });
    expect(await checkoutAnalytics(true)).toBeNull();
  });
  it('sends the exact total after commit with a stable, non-identifying transaction ID', async () => {
    schedulePurchase('pre-evaluation', payment, true);
    schedulePurchase('pre-evaluation', payment, true);
    expect(fetch).not.toHaveBeenCalled();
    await Promise.all(jobs.map(job => job()));
    const [[url, init], [, replay]] = vi.mocked(fetch).mock.calls;
    expect(new URL(String(url)).searchParams.get('measurement_id')).toBe(ga4Id);
    expect(init?.body).toEqual(replay?.body);
    expect(String(init?.body)).not.toMatch(/internal-payment|synthetic/);
    expect(JSON.parse(String(init?.body))).toEqual({
      client_id: client,
      events: [{ name: 'purchase', params: {
        transaction_id: expect.stringMatching(/^[0-9a-f]{64}$/), currency: 'USD', value: 18.84,
        session_id: Number(session), engagement_time_msec: 1,
        items: [{ item_id: 'pre-evaluation', item_name: 'Pre-Evaluation', price: 18.84, quantity: 1 }],
      } }],
    });
  });
  it('skips missing attribution, malformed cookies, non-live payments, preview and missing credentials', async () => {
    expect(await checkoutAnalytics(true)).toBeNull();
    schedulePurchase('evaluation', { ...payment, analytics: null }, true);
    schedulePurchase('evaluation', { ...payment, analytics: { client: 'x@y.example', session } }, true);
    schedulePurchase('evaluation', payment, false);
    vi.stubEnv('VERCEL_ENV', 'preview');
    schedulePurchase('evaluation', payment, true);
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('GA4_API_SECRET', '');
    schedulePurchase('evaluation', payment, true);
    expect(jobs).toHaveLength(0);
  });
  it('isolates network failure and keeps secrets out of diagnostics', async () => {
    vi.mocked(fetch).mockRejectedValue(Error('synthetic'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    schedulePurchase('evaluation', payment, true);
    await expect(jobs[0]()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledExactlyOnceWith('GA4 purchase delivery failed');
  });
});
