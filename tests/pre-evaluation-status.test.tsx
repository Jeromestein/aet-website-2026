import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import { ApplicationResult } from '@/components/preeval/customer';
import { PreEvaluationStatus, type PreEvaluationRecord } from '@/components/preeval/status';
import messages from '@/messages/en.json';
import type { Locale } from '@/i18n/routing';
import { copy } from '@/lib/preeval/copy';
import { pathFor } from '@/lib/preeval/domain';
import { resultTitleCase } from '@/lib/preeval/result-title';

const assessment = { result: 'Released equivalency', reasoning: 'Released explanation' };
const displayedResult = 'Released Equivalency';
const sample: PreEvaluationRecord = {
  id: '264b791e-b806-4b52-b79e-5229b7224df0', status: 'processing', payment_status: 'unpaid',
  email: 'example@example.com', first_name: 'Alex', last_name: 'Lee', created_at: '2026-01-10T11:00:00Z',
  base_cents: 1800, checkout_cents: 1885, ai_status: 'completed', can_checkout: true,
  education: { degree_obtained: 'Sample degree', school_name: 'Sample University', country_of_study: 'CN',
    start_date: '2016-09', end_date: '2020-06' },
};

function render(changes: Partial<PreEvaluationRecord>, locale: Locale = 'en', readOnly = false) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={{}} timeZone="UTC">
      <PreEvaluationStatus locale={locale} app={{ ...sample, ...changes }} busy="" error=""
        cancelledCheckout={false} readOnly={readOnly} showCancel onAction={() => {}}>
        <span>Uploaded files</span>
      </PreEvaluationStatus>
    </NextIntlClientProvider>
  );
}

describe('English result headings', () => {
  it.each([
    ["a BACHELOR'S DEGREE in arts AND sciences", "A Bachelor's Degree in Arts and Sciences"],
    ['non-degree certificate in design/animation in the united states.', 'Non-Degree Certificate in Design/Animation in the United States.'],
    ['master’s degree with a concentration in law', 'Master’s Degree with a Concentration in Law'],
    ['a u.s. phd or MSc in engineering (STEM)', 'A U.S. PhD or MSc in Engineering (STEM)'],
    ['b.a. in english: an introduction to art', 'B.A. in English: An Introduction to Art'],
    ['IN THE FIELD OF', 'In the Field Of'],
  ])('formats %s', (input, expected) => {
    expect(resultTitleCase(input)).toBe(expected);
    expect(resultTitleCase(expected)).toBe(expected);
  });
});

describe('Pre-evaluation in the shared Status layout', () => {
  it('uses one payment destination even when no checkout is available', () => {
    const payable = render({});
    expect(payable.match(/id="status-payment"/g)).toHaveLength(1);
    expect(payable).toContain('href="#status-payment"');
    const paid = render({payment_status: 'paid', can_checkout: false});
    expect(paid.match(/id="status-payment"/g)).toHaveLength(1);
    expect(paid).not.toContain('href="#status-payment"');
    expect(paid).not.toContain('id="payment-heading"');
  });

  it('offers temporary uploads and shared Stripe and Zelle controls for a local application', () => {
    const file = {id:'file',name:'Degree.pdf',size:100,uploadedAt:'2026-11-20T23:00:00Z'};
    const snapshot = {...sample, office:'Miami', can_checkout:false, files:[file]};
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <ApplicationResult locale="en" id={sample.id} showCancel readOnlyApplication={snapshot}
          local={{kind:'pre-evaluation',source:'live',id:sample.id,amount:1800,office:'Miami',
            readOnlyApplication:snapshot,localTest:{payment:{stripe:true,total:1885,
              recipient:{memo:'AET-123456789ABC',test:true,email:'transfer@example.invalid',businessName:'AET Test'}},
              files:[{...file,id:'test',name:'Test.png'}]}}} />
      </NextIntlClientProvider>
    );
    for (const text of ['Local testing', 'Open Stripe test checkout', '$18.85', 'Degree.pdf', 'Test.png',
      'accept=".pdf,.jpg,.jpeg,.png"', messages.documents.clearLocal, copy('en').uploadLimits]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('value="stripe"');
    expect(html).toContain('value="zelle"');
    for (const text of ['Read only', '/api/pre-evaluation/files/', 'Pay &amp; unlock result', copy('en').cancel]) {
      expect(html).not.toContain(text);
    }
  });

  it('keeps reported transfers locked until staff confirmation and blocks duplicate checkout', () => {
    const html = render({office:'Miami',can_checkout:false,payment_status:'pending',result:assessment,
      zelle:{state:'reported',memo:'AET-123456789ABC'}});
    expect(html).toContain('Awaiting office confirmation');
    expect(html).toContain('AET-123456789ABC');
    expect(html).not.toMatch(/Released Equivalency|Released explanation|value="stripe"|Pay &amp; unlock result/);
    expect(html).not.toContain(copy('en').cancel);
  });

  it('uses the shared payment selector and preserves the saved pre-evaluation label', () => {
    const html = render({office:'Miami',zelle:{state:'ready',memo:'AET-123456789ABC'}},'zh');
    for (const term of ['在线付款','Zelle 银行转账','学历预评估','US$18.85','id="status-payment"']) expect(html).toContain(term);
  });

  it('uses the same summary and released result for a saved, read-only application', () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <ApplicationResult locale="en" id={sample.id} showCancel readOnlyApplication={{
          ...sample, payment_status: 'paid', status: 'completed', result: assessment,
          files: [{ id: 'file', name: 'Degree.pdf' }],
        }} />
      </NextIntlClientProvider>
    );
    expect(html).toContain('id="status-summary-heading"');
    expect(html).toContain(assessment.reasoning);
    expect(html).toContain('Degree.pdf');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('/api/pre-evaluation/files/');
  });

  it.each(['en', 'zh', 'es'] as const)('presents legacy customer records without local controls in %s', locale => {
    const view = (result: typeof assessment | null) => renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
        <ApplicationResult locale={locale} id={sample.id} showCancel readOnlyApplication={{
          ...sample, historical:true, files:null, payment_status:'paid', status:'completed', result,
        }} />
      </NextIntlClientProvider>
    );
    const missing = view(null);
    const hint = {en:'original result email',zh:'原预评估结果邮件',es:'correo original'}[locale];
    expect(missing).toContain(hint);
    const released = view(assessment);
    expect(released).not.toContain(hint);
    expect(released).toContain(displayedResult);
    for (const html of [missing,released]) {
      expect(html).not.toMatch(/this local view|Production application|type="file"|本地预览|vista local/);
      expect(html).not.toContain(copy(locale).cancel);
      expect(html).not.toContain(copy(locale).pay.replace('&', '&amp;'));
    }
  });

  it('shows a legacy title without an empty reasoning heading or a misleading empty file list', () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <ApplicationResult locale="en" id={sample.id} showCancel readOnlyApplication={{
          ...sample, payment_status: 'paid', status: 'completed',
          result: {result: 'Saved degree', reasoning: ''}, files: null,
        }} />
      </NextIntlClientProvider>
    );
    expect(html).toContain('Saved Degree');
    expect(html).toContain('Files from the previous system');
    expect(html).not.toContain(messages.documents.empty);
    expect(html).not.toContain(copy('en').reasoning);
    expect(html).not.toContain('type="file"');
  });

  it('places the saved quote before documents, withholds the assessment and retains the application details', () => {
    const html = render({ result: assessment });
    for (const text of [sample.id, 'Sample University', '2016-09', '2020-06', 'example@example.com',
      'Result ready', '$18.00', '$0.85', '$18.85', 'Pay &amp; unlock result', '<aside', 'id="documents"']) {
      expect(html).toContain(text);
    }
    expect(html.indexOf('$18.85')).toBeLessThan(html.indexOf('Uploaded files'));
    expect(html).not.toContain(assessment.result);
    expect(html).not.toContain(displayedResult);
    expect(html).not.toContain(assessment.reasoning);
    expect(html).not.toContain('Zelle');
  });

  it.each(['en', 'zh', 'es'] as const)('shows the released outcome first and localizes both follow-up links in %s', locale => {
    const html = render({ status: 'completed', payment_status: 'paid', result: assessment }, locale);
    expect(html).toContain(displayedResult);
    expect(html).not.toContain(assessment.result);
    expect(html).toContain(assessment.reasoning);
    expect(html.match(/<a [^>]*data-glass-host=/g)).toHaveLength(2);
    expect(html.indexOf(assessment.reasoning)).toBeLessThan(html.indexOf('Uploaded files'));
    expect(html).toContain('href="' + pathFor(locale, '/application') + '?service=evaluation"');
    expect(html).toContain('href="' + pathFor(locale, '/evaluation') + '"');
    expect(html).not.toContain('$18.85');
    expect(html).not.toContain(copy(locale).pay.replace('&', '&amp;'));
  });

  it('separates a staff request from internal review and keeps the upload anchor', () => {
    const requested = render({ status: 'needs_information', customer_message: 'Page 1\nPage 2' });
    expect(requested).toContain('Page 1\nPage 2');
    expect(requested).toContain('href="#documents"');
    expect(requested).not.toContain('$18.85');
    const review = render({ requires_review: true, customer_message: 'Do not show' });
    expect(review).toContain(copy('en').reviewHint);
    expect(review).not.toContain('Do not show');
    expect(review).not.toContain('$18.85');
  });

  it('keeps a previous release distinct during reassessment', () => {
    const html = render({ payment_status: 'paid', previous_result: assessment, ai_status: 'running',
      result: { result: 'New draft', reasoning: 'Private draft' } });
    expect(html).toContain(copy('en').previousHeading);
    expect(html).toContain(displayedResult);
    expect(html).not.toMatch(/New draft/i);
    expect(html).not.toContain('$18.85');
  });

  it.each(['refunded', 'partially_refunded', 'cancelled'])('hides result and checkout when %s', state => {
    const html = render({ payment_status: state === 'cancelled' ? 'paid' : state,
      status: state === 'cancelled' ? state : 'completed', result: assessment, previous_result: assessment });
    expect(html).not.toContain(assessment.result);
    expect(html).not.toContain(displayedResult);
    expect(html).not.toContain('$18.85');
    expect(html).not.toContain('?service=evaluation');
  });

  it('offers recovery only where allowed and never offers checkout without readiness', () => {
    const failed = { can_checkout: false, ai_status: 'failed' };
    expect(render(failed)).toContain(copy('en').retryAnalysis);
    const pending = render({ ...failed, uploads_pending: true });
    expect(pending).toContain(copy('en').analysisUploads);
    expect(pending).not.toContain(copy('en').retryAnalysis);
    expect(pending).not.toContain('$18.85');
    expect(render({ ...failed, uploads_pending: true, can_skip_documents: true })).toContain(copy('en').analysisChoice);
    const readOnly = render({}, 'en', true);
    expect(readOnly).toContain('Read only');
    expect(readOnly).not.toContain('$18.85');
    expect(readOnly).not.toContain(copy('en').cancel);
  });
});
