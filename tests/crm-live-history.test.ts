import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { liveHistory } from '../lib/crm/live-history';
import { liveRow } from '../lib/crm/live-server';

describe('read-only records in the shared history drawer', () => {
  it('uses the same formal payment fields, including a missing reference and a zero fee', () => {
    const row = {
      id: 'formal', name: 'Contact', first_name: 'Evaluee', due_amount: '0',
      payment_id: null, paid_at: '2026-12-01T12:00:00Z', payment_status: 'expired',
    };
    const { summary, details } = liveHistory({ summary: liveRow('formal', row), row, educations: [], audit: [] });
    expect(summary.name).toBe('Evaluee');
    expect(details.overview.name).toBe('Contact');
    expect(details.payment).toEqual({ payment_id: null, paid_at: row.paid_at });
    expect(summary.amount).toBe(0);
    expect(details.service.details?.totalValue).toBe('$0.00');
  });

  it('keeps pre-evaluation attempts in cents and puts settled payments first', () => {
    const row = { id: 'pre', purpose: 'education' };
    const summary = liveRow('preeval', row, [], [
      { id: '1', payment_status: 'expired', due_amount: '21.09' },
      { id: '2', payment_status: 'paid', due_amount: '19.99', payment_id: 'ref', paid_at: '2026-12-01' },
    ]);
    const audit = [{ action: 'created', actor: 'staff', created_at: '2026-12-01' }];
    const { details, assessment, audit: events } = liveHistory({
      summary, row, audit,
      educations: [{
        id: '3', school_name: 'School', country_of_study: null, degree_obtained: null,
        study_start_date: null, study_end_date: null, ai_output: 'Assessment',
      }],
    });
    expect(details.payment.payments).toEqual([
      { id: '2', status: 'paid', amount_cents: 1999, payment_id: 'ref', paid_at: '2026-12-01' },
      { id: '1', status: 'expired', amount_cents: 2109, payment_id: null, paid_at: null },
    ]);
    expect(assessment?.results).toEqual([{ result: 'Assessment', reasoning: '', school: 'School' }]);
    expect(events).toEqual(audit);
    expect(summary.payments[0].id).toBe('1');
  });

  it('keeps imported order notes and dates without creating a service quote', () => {
    const row = { id: 'import', notes: 'Order notes', paid_at: '2026-12-01' };
    const { details } = liveHistory({ summary: liveRow('external', row), row, educations: [], audit: [] });
    expect(details.overview.notes).toBe(row.notes);
    expect(details.payment.paid_at).toBe(row.paid_at);
    expect(details.service.details).toBeUndefined();
  });
});
