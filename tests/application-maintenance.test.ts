import { afterEach, expect, it, vi } from 'vitest';
import { ApplicationUnavailable } from '@/components/application/unavailable';
import Application from '@/app/[locale]/application/page';
import Status from '@/app/[locale]/status/page';
import Documents from '@/app/[locale]/documents/page';
import Access from '@/app/[locale]/access/page';
import EvaluationAccess from '@/app/[locale]/evaluation-access/page';
import Receipt from '@/app/[locale]/credential-evaluation-application/success/page';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/navigation', () => ({ getPathname: ({ href }: { href: string }) => href }));
afterEach(() => vi.unstubAllEnvs());

it.each(['en', 'zh', 'es'] as const)('keeps closed pages on site without exposing private query values (%s)', async locale => {
  vi.stubEnv('APPLICATIONS_ENABLED', 'false');
  const params = Promise.resolve({ locale });
  const searchParams = Promise.resolve({ applicationId: 'private-id', id: 'private-id', service: 'pre-evaluation' });
  const pages = await Promise.all([
    Application({ params, searchParams }), Status({ params, searchParams }), Receipt({ params, searchParams }),
    Documents({ params }), Access({ params }), EvaluationAccess({ params }),
  ]);
  for (const page of pages) {
    expect(page.type).toBe(ApplicationUnavailable);
    expect(page.props).toEqual({ locale });
  }
});
