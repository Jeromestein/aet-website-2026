import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FormalReviewForms, InternalNotesForm } from '@/components/crm/review-forms';
import { staffSchema } from '@/lib/evaluation-application/workflow';

type RecordProps = React.ComponentProps<typeof FormalReviewForms>['record'];

function render(overrides: Partial<RecordProps> = {}) {
  return renderToStaticMarkup(<FormalReviewForms record={{
    status: 'reviewing', customer_message: 'Public message', staff_notes: 'Private memo', ...overrides,
  }} onSave={() => {}} />);
}

describe('CRM service forms', () => {
  it('uses the CRM status names and keeps the applicant message and staff notes in separate forms', () => {
    const [status, notes] = render().split('</form>');
    for (const label of ['In review', 'Needs information', 'In progress']) {
      expect(status).toContain('>' + label + '</option>');
    }
    expect(status).toContain('Public message');
    expect(status).not.toContain('Private memo');
    expect(status).toMatch(/maxLength="2000"/i);
    expect(notes).toContain('Private memo');
    expect(notes).not.toContain('Public message');
    expect(notes).toMatch(/maxLength="10000"/i);
    expect(notes).toContain('Visible to staff only');
  });

  it('only describes email delivery when an information request has a known recipient mode', () => {
    const request = { status: 'needs_information' } as const;
    const preview = render({ ...request, informationEmail: 'test' });
    expect(preview).toContain('test inbox only');
    expect(preview).toMatch(/minLength="3"/i);
    expect(render({ ...request, informationEmail: 'applicant' })).toContain('emails the applicant');
    expect(render(request)).not.toContain('email');
    expect(render({ informationEmail: 'test' })).not.toContain('test inbox');
  });

  it('shows the processing and reopening requirements and locks cancelled records', () => {
    expect(render({ status: 'processing' })).toContain('payment and supporting documents');
    expect(render({ status: 'completed' })).toContain('hides the released report');
    const cancelled = render({ status: 'cancelled' });
    expect(cancelled).toContain('Cancelled applications are read-only');
    const controls = cancelled.match(/<(?:select|textarea|button)\b[^>]*>/g) ?? [];
    expect(controls).toHaveLength(5);
    for (const control of controls) expect(control).toContain(' disabled=""');
  });

  it('preserves the shorter pre-evaluation note limit', () => {
    const html = renderToStaticMarkup(<InternalNotesForm preEvaluation notes="Private" onSave={() => {}} />);
    expect(html).toMatch(/maxLength="5000"/i);
    expect(html).not.toContain('Save status');
  });

  it('rejects mixing the two save actions or exceeding the formal limits', () => {
    const status = { action: 'status', status: 'reviewing', message: 'A'.repeat(2000), version: 1 };
    const notes = { action: 'notes', notes: 'B'.repeat(10000), version: 1 };
    expect(staffSchema.safeParse(status).success).toBe(true);
    expect(staffSchema.safeParse(notes).success).toBe(true);
    expect(staffSchema.safeParse({ ...status, notes: 'Private' }).success).toBe(false);
    expect(staffSchema.safeParse({ ...notes, message: 'Public' }).success).toBe(false);
    expect(staffSchema.safeParse({ ...status, message: status.message + 'A' }).success).toBe(false);
    expect(staffSchema.safeParse({ ...notes, notes: notes.notes + 'B' }).success).toBe(false);
  });
});

it('opens an information request from Documents without editing staff notes', () => {
  const html = renderToStaticMarkup(<FormalReviewForms requestInfo record={{
    status: 'submitted', customer_message: '', staff_notes: '', informationEmail: 'test',
  }} onSave={() => {}} />);
  const [request, internal] = html.split('</details>');
  expect(request).toContain('open=""');
  expect(request).toMatch(/value="needs_information" selected=""/);
  expect(request).toContain('Save information request');
  expect(request).toContain('test inbox only');
  expect(internal).toContain('Internal Notes');
  expect(internal).not.toContain('open=""');
});
