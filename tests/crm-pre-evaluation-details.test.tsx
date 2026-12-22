import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { PreEvaluationAssessment, PreEvaluationPayment } from '@/components/crm/pre-evaluation-details';
import { SupportingDocumentRow } from '@/components/crm/supporting-document-row';
import { legacyAssessment } from '@/lib/preeval/legacy-assessment';

vi.mock('server-only', () => ({}));

const result = { result: 'bachelor of science', reasoning: 'Four years of study.' };
const record = { status: 'completed', payment_status: 'paid', result };

it('leads with the same title for new and historical cases and keeps details in Service', () => {
  const overview = renderToStaticMarkup(<PreEvaluationAssessment record={record} onView={() => {}} />);
  expect(overview).toContain('Bachelor of Science');
  expect(overview).not.toContain(result.reasoning);
  for (const data of [record, { ...record, result: null, results: [result] }]) {
    const service = renderToStaticMarkup(<PreEvaluationAssessment record={data} />);
    expect(service).toContain('Bachelor of Science');
    expect(service).toContain(result.reasoning);
    expect(service).not.toContain('Edit result');
  }
  const editable = renderToStaticMarkup(<PreEvaluationAssessment record={record} editor={<input />} />);
  expect(editable).toContain('Edit result');
  expect(editable).not.toContain('<input');
});

it('distinguishes the previous release from a new assessment and does not surface it for a cancelled case', () => {
  const data = { ...record, status: 'needs_information', previous_result: result, result: null };
  const html = renderToStaticMarkup(<PreEvaluationAssessment record={data} />);
  expect(html).toContain('Previously issued result');
  expect(html).toContain(result.reasoning);
  expect(
    renderToStaticMarkup(<PreEvaluationAssessment record={{ ...data, status: 'cancelled' }} />),
  ).not.toContain(result.reasoning);
});

it('reads only assessment fields and omits old processing placeholders', () => {
  expect(legacyAssessment({ ...result, model: 'internal' })).toEqual(result);
  expect(legacyAssessment(' Diploma ')).toEqual({ result: 'Diploma', reasoning: '' });
  for (const value of [
    'Evaluate degree equivalency',
    'Unable to determine.',
    { ...result, basis: 'insufficient' },
    4,
  ])
    expect(legacyAssessment(value)).toBeNull();
});

it('does not calculate a processing fee for an older payment without a base amount', () => {
  const saved = renderToStaticMarkup(<PreEvaluationPayment status="paid" total={1900} />);
  expect(saved).toContain('$19.00');
  expect(saved).not.toContain('processing fee');
  const fees = renderToStaticMarkup(<PreEvaluationPayment status="paid" base={1900} total={1988} />);
  expect(fees).toContain('$0.88');
  expect(fees).toContain('$19.88');
});

it('exposes only available preview links and only timestamps recorded for that file', () => {
  const file = { id: 'one', name: 'Transcript.pdf', kind: 'document', bytes: 1024 };
  const fileRow = renderToStaticMarkup(
    <SupportingDocumentRow
      file={{ ...file, created_at: '2026-12-10T16:00:00Z' }}
      endpoint="/authorized"
      timestampLabel="Uploaded"
    />,
  );
  expect(fileRow).toContain('href="/authorized"');
  expect(fileRow).toContain('target="_blank"');
  expect(fileRow).toContain('Uploaded <time');
  expect(fileRow).toContain('1 KB');
  expect(renderToStaticMarkup(<SupportingDocumentRow file={file} />)).not.toMatch(/href=|<time/);
});
