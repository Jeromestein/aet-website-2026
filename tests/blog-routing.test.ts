import { describe, expect, it, vi } from 'vitest';
import {
  getRedirectUrl, unstable_doesMiddlewareMatch, unstable_getResponseFromNextConfig,
} from 'next/experimental/testing/server';
import nextConfig from '../next.config';
import { config } from '../proxy';

vi.mock('next-intl/middleware', () => ({ default: () => vi.fn() }));
vi.mock('../lib/staff/proxy', () => ({ refreshStaff: vi.fn() }));

describe('routing middleware', () => {
  it.each(['/blog', '/blog/', '/blog/a-guide?ref=search', '/en/blog', '/zh/blog/guide', '/es/blog/guide'])(
    'skips the English blog and its aliases at %s', url => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );

  it.each(['/fce-google', '/fce-google/', '/fce-google/?utm_source=google&gclid=test'])(
    'keeps the English campaign destination independent of locale detection at %s', url => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );

  it.each(['/', '/zh/evaluation', '/es/contact', '/admin/CRM', '/status', '/blogger', '/fce-google-other', '/fce-google/other'])(
    'still handles %s', url => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    },
  );
});

describe('Google Ads campaign redirects', () => {
  const origin = 'https://www.americantranslationservice.com';
  const query = '?utm_source=google&gclid=test';
  const request = (path: string) => unstable_getResponseFromNextConfig({ nextConfig, url: origin + path + query });

  it('serves the exact advertising URL without a redirect', async () => {
    const response = await request('/fce-google/');
    expect(response.status).toBe(200);
    expect(getRedirectUrl(response)).toBeNull();
  });

  it.each(['/fce-google', '/ads/credential-evaluation', '/ads/credential-evaluation/'])(
    'preserves campaign parameters when redirecting %s', async path => {
      const response = await request(path);
      expect(response.status).toBe(308);
      expect(getRedirectUrl(response)).toBe(origin + '/fce-google/' + query);
    },
  );

  it.each(['/contact/', '/zh/evaluation/', '/blog/example/', '/api/example/', '/fce-google-other/'])(
    'keeps stripping the trailing slash on %s', async path => {
      const response = await request(path);
      expect(response.status).toBe(308);
      expect(getRedirectUrl(response)).toBe(origin + path.slice(0, -1) + query);
    },
  );
});
