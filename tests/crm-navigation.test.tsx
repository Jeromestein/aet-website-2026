import { applicationTabs, drawerTabs } from '@/lib/crm/history-section';
import { CaseDetailTabs } from '@/components/crm/case-navigation';
import HistoryDrawer from '@/components/crm/history-drawer';
import type { WorkspaceRow } from '@/lib/crm/contracts';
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
  expect(html).not.toContain('/admin/ava');
});

it('shows Ava and Email Templates in both navigation surfaces only when granted', () => {
  const allowed = renderToStaticMarkup(<CRMWorkspace canAccessTechTools />);
  expect(allowed.match(/href="\/admin\/ava"/g)).toHaveLength(2);
  expect(allowed.match(/href="\/admin\/email-preview"/g)).toHaveLength(2);
  const restricted = renderToStaticMarkup(<CRMWorkspace canAccessTest />);
  expect(restricted).not.toContain('/admin/ava');
  expect(restricted).not.toContain('/admin/email-preview');
});

it('keeps Test separate from the credential list for authorized staff', () => {
  const html = renderToStaticMarkup(<CRMWorkspace canAccessTest initialView="formal" />);
  expect(html).toContain('>Credential Evaluation</h1>');
  expect(html).toContain('href="/admin/CRM?source=preview"');
});

it('keeps search separate from the three application filter tabs', () => {
  const html = renderToStaticMarkup(<CRMWorkspace />);
  expect(html).toContain('aria-label="Application filter"');
  expect(html.match(/role="tab"/g)).toHaveLength(3);
  expect(html).toMatch(/>All<.*>Paid<.*>Completed<.*aria-label="Search applications"/);
});

it('uses the same five detail tabs for formal and pre-evaluation applications', () => {
  const expected = ['overview', 'education', 'service', 'payment', 'documents'];
  expect(applicationTabs).toEqual(expected);
  expect(drawerTabs('formal')).toBe(applicationTabs);
  expect(drawerTabs('preeval')).toBe(applicationTabs);
  expect(drawerTabs('payment')).toEqual(['overview', 'payment']);
  expect(drawerTabs('external')).toEqual(['overview', 'service', 'payment']);
  const html = renderToStaticMarkup(<CaseDetailTabs tab="service" onTab={() => {}} />);
  expect(html.match(/role="radio"/g)).toHaveLength(5);
  expect(html).toMatch(/Overview.*Education.*Service.*Payment.*Documents/);
});

it('links supported historical pre-evaluations to the same Status page as formal cases', () => {
  const id = 'eeeeeeee-2354-4abc-8def-123456789000';
  function drawer(overrides: Partial<WorkspaceRow>, legacyStatusLinks = false) {
    const row: WorkspaceRow = {
      id, kind: 'preeval', localCurrent: false, name: 'Test Applicant', email: '', office: null,
      service: 'Pre-Evaluation', purpose: '', country: '', educations: [], status: 'completed',
      payment_status: 'paid', amount: 1900, created_at: '', updated_at: '', files: [], payments: [],
      attention: false, ...overrides,
    };
    return renderToStaticMarkup(
      <HistoryDrawer row={row} legacyStatusLinks={legacyStatusLinks} initialTab="overview" onClose={() => {}} onRefresh={() => {}} />,
    );
  }
  const link = `href="/status?applicationId=${id}" target="_blank" rel="noopener noreferrer"`;
  expect(drawer({})).toContain(link);
  expect(drawer({ status: 'submitted', payment_status: 'unpaid' })).toContain(link);
  expect(drawer({ localCurrent: true })).toContain(link);
  expect(drawer({ kind: 'formal' })).toContain(link);
  expect(drawer({ kind: 'formal', localCurrent: true })).toContain(link);
  expect(drawer({ kind: 'formal', localCurrent: undefined })).toContain(link);
  expect(drawer({ kind: 'formal', localCurrent: undefined }, true))
    .toContain(`href="https://app.americantranslationservice.com/status?applicationId=${id}"`);
  expect(drawer({ kind: 'formal', localCurrent: false }, true)).toContain(link);
  expect(drawer({ kind: 'formal', localCurrent: true }, true)).toContain(link);
  expect(drawer({ localCurrent: undefined }, true)).not.toContain('/status?applicationId=');
  expect(drawer({ status: 'draft' })).not.toContain('/status?applicationId=');
  expect(drawer({ localCurrent: undefined })).not.toContain('/status?applicationId=');
  expect(drawer({ kind: 'external' })).not.toContain('/status?applicationId=');
  expect(drawer({ kind: 'payment' })).not.toContain('/status?applicationId=');
});
