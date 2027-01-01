import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/preeval/domain';
vi.mock('server-only', () => ({}));
vi.mock('../components/staff/unavailable', () => ({default: () => null}));
const auth = vi.hoisted(() => ({ session: vi.fn(), redirect: vi.fn((url: string) => { throw new Error('redirect:' + url); }) }));
vi.mock('../lib/staff/session', () => ({ staffSession: auth.session }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), redirect: auth.redirect }));
import { emailPreviewTemplates, sampleEmail } from '../lib/email/preview';
import Page from '../app/[locale]/admin/email-preview/page';
import Unavailable from '../components/staff/unavailable';
import { GET as legacyPreview } from '../app/api/email-template-preview/route';
const assets = 'https://www.americantranslationservice.com';
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());
describe('staff email gallery', () => {
  it.each(['staff@example.invalid', 'other@meiyugroup.org', 'tech@meiyugroup.org.invalid', undefined])(
    'redirects other staff (%s) even when opening a template directly', async email => {
      auth.session.mockResolvedValue({ role: 'admin', staffRole: 'admin', email });
      await expect(Page({ searchParams: Promise.resolve({ kind: 'report' }) })).rejects.toThrow('redirect:/admin/CRM');
    },
  );
  it.each(['development', 'preview', 'production'])('allows Tech in %s', async env => {
    vi.stubEnv('VERCEL_ENV', env);
    auth.session.mockResolvedValue({ role: 'admin', email: 'Tech@meiyugroup.org' });
    const page = await Page({ searchParams: Promise.resolve({ kind: 'fee_update', view: 'mobile', scenario: 'pending' }) });
    const html = renderToStaticMarkup(page);
    expect(html).toContain('aria-label="Workspace shortcuts"');
    expect(html).toMatch(/<a[^>]*aria-label="Email Templates"[^>]*aria-current="page"/);
    expect(html).toContain('href="/admin/CRM?view=applications"');
    expect(html).toContain('aria-label="Test"');
    expect(html).toContain('aria-label="Ava Dashboard"');
    expect(html).toContain('kind=payment&amp;view=mobile&amp;scenario=pending');
    expect(html).toContain('title="Service fee update email"');
  });
  it('requires employee membership before accessing any preview variant', async () => {
    auth.session.mockResolvedValue(null);
    await expect(Page({ searchParams: Promise.resolve({kind:'report'}) })).rejects.toThrow('redirect:/admin/login?redirect=/admin/email-preview');
    auth.session.mockResolvedValue({role:'customer',email:'tech@meiyugroup.org'});
    await expect(Page({ searchParams: Promise.resolve({kind:'information',service:'evaluation'}) })).rejects.toThrow('redirect:/admin/login?redirect=/admin/email-preview');
  });
  it('shows a recoverable state if staff verification is unavailable', async () => {
    auth.session.mockRejectedValue(new AppError('service_unavailable', 503));
    const page = await Page({searchParams: Promise.resolve({})});
    expect(page.type).toBe(Unavailable);
  });
  it('renders all eight categories with fictional application destinations', async () => {
    expect(new Set(emailPreviewTemplates.map(t => t.id)).size).toBe(8);
    for (const template of emailPreviewTemplates) {
      const mail = await sampleEmail(template.id, assets);
      expect(mail.subject).toBeTruthy();
      expect(mail.html).toContain('Sample');
      const links = [...mail.html.matchAll(/href="([^"#]+)"/g)].map(match => match[1]);
      const applicationLinks = links.filter(link => link.includes('264b791e-b806-4b52-b79e-5229b7224df0'));
      const inlineReview = ['intake', 'payment', 'fee_update', 'confirmation'].includes(template.id);
      // Hero and footer, plus the closing button and inline review link where applicable.
      expect(applicationLinks).toHaveLength(template.id === 'access' ? 2 : inlineReview ? 4 : 3);
      expect(new Set(applicationLinks).size).toBe(1);
      const buttons = mail.html.match(/<a\b[^>]*background-color:[^>]*>/g) ?? [];
      expect(buttons).toHaveLength(template.id === 'access' ? 1 : 2);
      for (const button of buttons) expect(button).toContain('background-color:#C7471D');
      expect(mail.html.includes('Review your application</a>')).toBe(inlineReview);
      expect(mail.html.includes('Reply All')).toBe(template.category === 'Credential evaluation');
      expect(mail.html.includes('Have questions?')).toBe(template.id !== 'access');
      expect(links.filter(link => !link.startsWith(assets) && new URL(link).origin !== 'https://preview.example.invalid')).toEqual([]);
    }
  });
  it('shows the four customer steps in order without test payment instructions', async () => {
    const {html} = await sampleEmail('intake', assets);
    const steps = html.split('What Happens Next?')[1].replace(/<[^>]*>/g, '');
    expect(steps).toContain('01Review your application and confirm your details.02Upload all required documents.03Complete payment once your fee is confirmed.04We’ll email you when your report is ready.');
    expect(html).not.toContain('Payments are disabled');
  });
  it('uses the formal workflow renderer for report and information variants', async () => {
    expect((await sampleEmail('report', assets)).html).toContain('Your Evaluation Report Is Ready');
    const formal = await sampleEmail('information', assets, false, true);
    const preliminary = await sampleEmail('information', assets);
    expect(formal.html).toContain('CREDENTIAL EVALUATION');
    expect(formal.html).toContain('final academic transcript');
    expect(formal.html).toContain('Reply All');
    expect(preliminary.html).toContain('>Reply</strong>');
    expect(preliminary.html).toContain('DEGREE EQUIVALENCY');
  });
  it('shows a pending quote without requesting payment', async () => {
    const pending = await sampleEmail('fee_update', assets, true);
    expect(pending.html).toContain('No payment is requested');
    expect(pending.html).not.toContain('View Fees');
  });
});

describe('legacy email preview bookmark', () => {
  it.each(['production', 'test'] as const)('returns 404 in %s without exposing templates', async mode => {
    vi.stubEnv('NODE_ENV', mode);
    const response = await legacyPreview(new Request('https://example.invalid/api/email-template-preview?raw=1'));
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
    expect(response.headers.get('location')).toBeNull();
    expect(auth.session).not.toHaveBeenCalled();
  });
  it('redirects local bookmarks into the protected gallery and strips raw mode', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const response = await legacyPreview(new Request('http://localhost:3021/api/email-template-preview?raw=1&kind=report'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost:3021/admin/email-preview?kind=report');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
  });
});
