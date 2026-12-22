import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import CRMWorkspace from '@/components/crm/workspace';

vi.mock('server-only', () => ({}));

it('shows all three application views and omits Test by default', () => {
  const html = renderToStaticMarkup(<CRMWorkspace />);
  expect(html).toContain('aria-label="All Applications"');
  expect(html).toContain('aria-label="Credential Evaluation"');
  expect(html).toContain('aria-label="Pre-Evaluation"');
  expect(html).toContain('href="/admin/gpa-calculator"');
  expect(html).not.toMatch(/<a[^>]*href="\/admin\/gpa-calculator"[^>]*target="_blank"/);
  expect(html).not.toContain('source=preview');
  expect(html).not.toContain('aria-label="Test"');
});

it('keeps Test separate from the credential list for authorized staff', () => {
  const html = renderToStaticMarkup(<CRMWorkspace canAccessTest initialView="formal" />);
  expect(html).toContain('>Credential Evaluation</h1>');
  expect(html).toContain('href="/admin/CRM?source=preview"');
});
