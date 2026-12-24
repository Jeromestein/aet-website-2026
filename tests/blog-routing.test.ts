import { describe, expect, it, vi } from 'vitest';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { config } from '../proxy';

vi.mock('next-intl/middleware', () => ({ default: () => vi.fn() }));
vi.mock('../lib/staff/proxy', () => ({ refreshStaff: vi.fn() }));

describe('routing middleware', () => {
  it.each(['/blog', '/blog/', '/blog/a-guide?ref=search', '/en/blog', '/zh/blog/guide', '/es/blog/guide'])(
    'skips the English blog and its aliases at %s', url => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );

  it.each(['/ads/credential-evaluation', '/ads/credential-evaluation/', '/ads/credential-evaluation?utm_source=google&gclid=test'])(
    'keeps the English campaign destination independent of locale detection at %s', url => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );

  it.each(['/', '/zh/evaluation', '/es/contact', '/admin/CRM', '/status', '/blogger', '/ads/credential-evaluation-other'])(
    'still handles %s', url => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    },
  );
});
