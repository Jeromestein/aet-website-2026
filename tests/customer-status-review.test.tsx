import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ZelleInstructions } from '@/components/payment/zelle-offices';
import { StatusSections } from '@/components/customer-status/sections';
import { IntakeSummary } from '@/components/application/intake-receipt';
import { projectStatus, projectIntakeStatus, type CustomerStatus } from '@/lib/customer-status/model';
import { initialDraft } from '@/lib/application/model';
import { submissionDestination } from '@/lib/application/submission';
import { selectEvaluationService } from '@/lib/application/evaluation';
import { intakeQuote, type IntakeReceipt } from '@/lib/application/intake';
import messages from '@/messages/en.json';
import { checkoutTotal } from '@/lib/application/checkout-pricing';
import type { Locale } from '@/i18n/routing';

function render(record: CustomerStatus, locale: Locale = 'en', uploadArrival = false) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <StatusSections record={record} locale={locale} uploadArrival={uploadArrival} expired={record.payment==='expired'} onRefreshPayment={async()=>{}}/>
    </NextIntlClientProvider>
  );
}

it.each([
  ['nyc','纽约','nyc@aet21.com'],
  ['boston','波士顿','boston@aet21.com'],
  ['la','洛杉矶','ca2@aet21.com'],
  ['sf','旧金山','ca@aet21.com'],
  ['miami','迈阿密','info@americantranslationservice.com'],
])('shows only the handling office for %s upload help', (office, label, email) => {
  const data = initialDraft('evaluation');
  data.office = office;
  data.evaluationRequest = selectEvaluationService(data.evaluationRequest,'document',1);
  const record = projectIntakeStatus({id:'synthetic-id',locale:'en',status:'submitted',createdAt:'',data,
    quote:intakeQuote(data),email:{state:'queued',recipient:'test@example.invalid',attempts:0},statusPath:'/status'});
  record.documents = {state:'ready',canUpload:true,token:'test'};
  const help = (locale: Locale) => render(record, locale, true).split(messages.documents.retryHelp)[1]?.split('</aside>')[0];
  expect(help('zh')).toContain(`<b>${label}</b>`);
  expect(help('en')?.match(/mailto:[^"]+/g)).toEqual(['mailto:' + email]);
  if (office === 'nyc') expect(help('es')).toContain('Nueva York');
  record.office = null;
  expect(help('en')).toContain(messages.documents.otherOffices);
});

it('opens the saved formal application at its uploader without changing other links', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  for (const [locale, prefix] of [['en',''],['zh','/zh'],['es','/es']] as const) {
    expect(submissionDestination({service:'evaluation',id},locale))
      .toBe(prefix + '/status?source=preview&applicationId=' + id + '#status-upload');
    expect(submissionDestination({service:'pre-evaluation',id},locale))
      .toBe(prefix + '/status?applicationId=' + id + '#documents');
  }
});

it('offers a non-submitting way back to the summary only on arrival for a new formal application', () => {
  const data = initialDraft('evaluation');
  data.evaluationRequest = selectEvaluationService(data.evaluationRequest,'document',1);
  const record = projectIntakeStatus({id:'synthetic-id',locale:'en',status:'submitted',createdAt:'',data,
    quote:intakeQuote(data),email:{state:'queued',recipient:'test@example.invalid',attempts:0},statusPath:'/status'});
  record.documents = {state:'ready',canUpload:true,token:'test'};
  const html = render(record, 'en', true);
  expect(html.match(/id="status-upload"/g)).toHaveLength(1);
  for (const term of ['Application saved','synthetic-id','Copy application ID','Choose files',
      'href="#status-summary-heading"','I’ll upload my documents later','Payment']) expect(html).toContain(term);
  expect(html.indexOf('Choose files')).toBeLessThan(html.indexOf('Uploaded Files'));
  expect(html).not.toContain('Upload complete');
  expect(render(record)).not.toContain('href="#status-summary-heading"');
  expect(render({...record,status:'reviewing'},'en',true)).not.toContain('href="#status-summary-heading"');
  expect(render({...record,email:undefined},'en',true)).not.toContain('Application saved');
  const unavailable = render({...record,documents:{state:'unavailable'}},'en',true);
  expect(unavailable).toContain('href="#status-summary-heading"');
  expect(unavailable).not.toContain('Choose files');
});

it('shows the localized licensure purpose in the receipt and Status', () => {
  const data = {...initialDraft('evaluation'), purpose:'licensure', notes:'CSLB application'};
  data.evaluationRequest = selectEvaluationService(data.evaluationRequest,'document',1);
  const receipt: IntakeReceipt = {id:'new',locale:'en',createdAt:'2026-12-20T12:00:00Z',status:'submitted',data,
    quote:intakeQuote(data),email:{recipient:'test@example.invalid',state:'sent',attempts:1},statusPath:'/status'};
  const current = projectIntakeStatus(receipt);
  for (const [locale, label] of [
    ['en','Licensure / Exam Eligibility'], ['zh','执照申请／考试资格'], ['es','Licencia / Acceso al examen'],
  ] as const) {
    const summary = renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
        <IntakeSummary record={receipt} locale={locale}/>
      </NextIntlClientProvider>
    );
    for (const html of [summary, render(current, locale)]) {
      expect(html).toContain(label);
      expect(html).toContain(data.notes);
      expect(html).not.toContain('evaluation-licensure');
    }
  }
});

it('renders the same full review for historical and unified applications', () => {
  const data = {...initialDraft('evaluation'), contactName:'Client Example', email:'client@example.invalid',
    firstName:'Example', lastName:'Person', notes:'Review note',
    educations:[{school:'Example University',country:'US',degree:'Bachelor',start:'2018-09',end:'2022-06'}]};
  data.evaluationRequest = selectEvaluationService(data.evaluationRequest,'document',1);
  const current = projectIntakeStatus({id:'new',locale:'en',createdAt:'',status:'submitted',data,
    quote:intakeQuote(data),email:{recipient:data.email,state:'sent',attempts:1},statusPath:'/status'});
  current.workflow = {message:'',canPay:true,confirmedQuote:null,report:null};
  const old = projectStatus({id:'old',name:data.contactName,first_name:data.firstName,last_name:data.lastName,
    email:data.email,purpose_other:data.notes,status:'submitted',payment_status:'expired',due_amount:null,
    service_type:{coursebyCourse:{firstDegree:{speed:'8day'}}},delivery_method:'usps_first_class_domestic',
    additional_services:['pdf_with_hard_copy']},[{id:'e1',school_name:'Example University',degree_obtained:'Bachelor'}]);
  old.documents = {state:'ready',token:'synthetic',canUpload:true};
  const original = render(old), unified = render(current);
  for (const html of [original,unified]) {
    for (const value of ['Client Example','Example Person','Example University','Bachelor','Review note','Estimated fees','Upload Documents','Payment']) {
      expect(html).toContain(value);
    }
  }
  expect(original).toContain('$210.00');
  const quoted = render({ ...old, amount: 12550 });
  expect(quoted).toContain('$210.00');
  expect(quoted).toContain('$125.50');
  expect(original).toContain('USPS First-Class');
  expect(original).not.toContain('app.americantranslationservice.com');
  expect(original).not.toContain('Continue to secure payment');
  expect(unified).toContain('$110.00');
  expect(unified).toContain('Continue to secure payment');
});

it('offers historical checkout only for a confirmed balance and a valid payment window', () => {
  const record = projectStatus({id:'old',office:'Boston',status:'submitted',payment_status:'pending',
    due_amount:125.50, submitted_at:new Date(Date.now()-3600000).toISOString()});
  record.documents = {state:'indexed',files:[]};
  for (const payment of ['pending', 'failed', 'unpaid']) {
    const unavailable = render({ ...record, payment, documents: { state: 'unavailable' } });
    expect(unavailable).toContain('Online payment is unavailable');
    expect(unavailable).toContain('/contact#boston');
    expect(unavailable).toContain('Refresh');
    expect(unavailable).not.toMatch(/app\.americantranslationservice\.com|href="[^"]*\/status\?|name="payment-method"/);
  }
  record.legacyPayment = 'ready';
  const html = render(record);
  for (const text of ['Stripe', 'Zelle', '$125.50', '$'+(checkoutTotal(12550)/100).toFixed(2), 'Continue to online payment'])
    expect(html).toContain(text);
  expect(html).not.toContain('Open existing application portal');
  expect(render({...record,legacyPayment:'active'})).toContain('Close Stripe checkout and use Zelle');
  expect(render({...record,legacyPayment:'review'})).toContain('Please do not pay again');
  for (const change of [{amount:null},{amount:0},{source:'preview'},{payment:'paid'},{payment:'expired'},
    {payment:'partially_refunded'},{payment:'refunded'},{status:'cancelled'},{legacyPayment:'review'}] as const) {
    expect(render({...record,...change})).not.toContain('name="payment-method"');
  }
  expect(render({...record,payment:'expired'})).toContain('/contact#boston');
});

it('uses the same order payment controls and blocks both methods during office review', () => {
  const record = projectStatus({
    id: 'test',
    office: 'Boston',
    status: 'submitted',
    payment_status: 'pending',
    due_amount: 125.5,
    submitted_at: new Date(Date.now() - 600000).toISOString(),
  });
  const memo = 'AET-0123456789AB';
  for (const app of [
    { ...record, legacyPayment: 'ready' as const },
    {
      ...record,
      source: 'preview' as const,
      payment: 'unpaid',
      isLegacyFormal: false,
      workflow: { canPay: true, message: '', confirmedQuote: null, report: null, production: true },
      zelle: { state: 'ready' as const, memo },
    },
  ]) {
    const ready = render(app);
    expect(ready.match(/id="status-payment"/g)).toHaveLength(1);
    expect(ready).not.toMatch(/href="[^"]*\/payment"/);
    expect(ready).toContain('value="stripe"');
    expect(ready).toContain('value="zelle"');
    expect(ready).toContain('Zelle bank transfer');
    const chinese = render(app, 'zh');
    expect(chinese).toContain('在线付款');
    expect(chinese).toContain('Zelle 银行转账');
    expect(render(app, 'es')).toContain('Transferencia bancaria con Zelle');
    const reported = render({ ...app, payment: 'pending', zelle: { state: 'reported', memo } });
    expect(reported.match(/id="status-payment"/g)).toHaveLength(1);
    expect(reported).toContain('Awaiting office confirmation');
    expect(reported).toContain(memo);
    expect(reported).not.toContain('name="payment-method"');
    expect(reported).not.toContain('$129.56');
    expect(reported).not.toContain('Open existing application portal');
  }
});

it('shares the localized six steps and limits the QR code to the matching recipient', () => {
  const officeGuide = (office: 'miami' | 'california' | 'boston' | 'nyc') =>
    renderToStaticMarkup(<ZelleInstructions office={office} locale="zh" />);
  for (const office of ['miami', 'california', 'boston', 'nyc'] as const) {
    const html = officeGuide(office);
    expect(html).not.toContain('aria-pressed');
    const qr = office === 'miami' || office === 'california';
    expect(html.includes('zelle-info.png')).toBe(qr);
    expect(html).not.toContain('download=');
    expect(html).not.toContain('保存二维码');
    expect(html).not.toContain('应付金额');
    expect(html).toContain(qr ? 'info@aet21.com' : 'boston@aet21.com');
    expect(html).toContain('Bank of America');
    expect(html).not.toContain('Chase');
    expect(html.match(/<li>/g)).toHaveLength(qr ? 9 : 6);
    expect(html).toContain('https://www.zellepay.com/get-started');
  }
  for (const locale of ['en', 'zh', 'es'] as const) {
    const test = renderToStaticMarkup(
      <ZelleInstructions
        locale={locale}
        office="miami"
        amountDue="$125.50"
        order={{
          memo: 'AET-0123456789AB',
          email: 'transfer@example.invalid',
          businessName: 'AET Test',
          test: true,
        }}
      />,
    );
    expect(test).toContain('AET-0123456789AB');
    expect(test).toContain('$125.50');
    expect(test).not.toContain('zelle-info.png');
    expect(test).not.toContain('download=');
    expect(test).not.toContain('@aet21.com');
    expect(test).not.toContain('aria-pressed');
    expect(test.match(/<li>/g)).toHaveLength(6);
  }
});

it('shows the locked Zelle amount and memo, with a QR only for the verified office and recipient', () => {
  const info = 'info@aet21.com';
  const boston = 'boston@aet21.com';
  for (const [office, email, test, showQr] of [
    ['miami', info, false, true],
    ['california', info, false, true],
    ['boston', boston, false, false],
    ['nyc', boston, false, false],
    ['nyc', info, false, false],
    ['boston', info, false, false],
    ['miami', boston, false, false],
    ['california', info, true, false],
  ] as const) {
    const html = renderToStaticMarkup(
      <ZelleInstructions
        office={office}
        locale="en"
        order={{ email, test, memo: 'AET-0123456789AB', businessName: 'American Education and Translation Services' }}
        amountDue="$125.50"
      />,
    );
    expect(html).toContain('Amount due');
    expect(html).toContain('$125.50');
    expect(html).toContain('AET-0123456789AB');
    expect(html).toContain('Copy Payment memo');
    expect(html).not.toContain('aria-pressed');
    expect(html.includes('src="/payment/zelle-info.png"')).toBe(showQr);
    expect(html).not.toContain('href="/payment/zelle-info.png"');
    expect(html).not.toContain('download=');
    expect(html.includes('add the payment memo')).toBe(showQr);
  }
});

it('renders local uploads and test payments without enabling the real checkout workflow', () => {
  const local: CustomerStatus = {
    ...projectStatus({id:'test',office:'Boston',status:'reviewing',payment_status:'unpaid',due_amount:110}),
    workflow:{readOnly:true,production:true,canPay:false,message:'',confirmedQuote:null,report:null},
    documents:{state:'indexed',files:[{id:'old',name:'original.pdf',size:5,uploadedAt:''}]},
    isLegacyFormal:false,localTest:{
      files:[{id:'new',name:'sample.png',size:6,uploadedAt:''}],
      payment:{stripe:true,recipient:{test:true,email:'transfer@example.invalid',businessName:'AET Test',memo:'AET-0123456789AB'}},
    },
  };
  const html=render(local);
  for (const term of ['original.pdf','sample.png','Clear test files','status-upload','Stripe test checkout','Zelle','$113.59']) {
    expect(html).toContain(term);
  }
  expect(html).not.toContain('app.americantranslationservice.com');
  expect(render({...local,localTest:undefined})).not.toContain('status-upload');
  expect(render({...local,payment:'paid'})).not.toContain('Stripe test checkout');
});
