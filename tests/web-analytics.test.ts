import { describe, expect, it } from 'vitest';
import { filterWebAnalytics } from '@/lib/web-analytics';

const origin = 'https://americantranslationservice.com';

describe('Vercel Web Analytics', () => {
  it.each(['/', '/zh/evaluation', '/es/contact', '/blog', '/blog/example', '/offices/boston'])(
    'keeps the public path without query parameters or fragments on %s', path => {
      const url = origin + path + '?applicationId=private&session_id=secret#token';
      expect(filterWebAnalytics({ type: 'pageview', url })).toEqual({ type: 'pageview', url: origin + path });
    },
  );

  it.each(['/admin/CRM', '/en/admin/login', '/application', '/zh/status', '/es/documents',
    '/payment', '/payment/result', '/access', '/degree-equivalency-tool', '/unknown'])(
    'drops events on %s even after navigation from a public page', path => {
      const url = origin + path + '?applicationId=private';
      expect(filterWebAnalytics({ type: 'pageview', url })).toBeNull();
      expect(filterWebAnalytics({ type: 'event', url })).toBeNull();
    },
  );
});
