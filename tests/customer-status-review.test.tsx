import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { StatusSections } from '@/components/customer-status/sections';
import { projectStatus, projectIntakeStatus, type CustomerStatus } from '@/lib/customer-status/model';
import { initialDraft } from '@/lib/application/model';
import { selectEvaluationService } from '@/lib/application/evaluation';
import { intakeQuote } from '@/lib/application/intake';
import messages from '@/messages/en.json';

function render(record: CustomerStatus) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <StatusSections record={record} locale="en" expired={record.payment==='expired'} onRefreshPayment={async()=>{}}/>
    </NextIntlClientProvider>
  );
}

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
  expect(original).toContain('USPS First-Class');
  expect(original).not.toContain('app.americantranslationservice.com');
  expect(original).not.toContain('Continue to secure payment');
  expect(unified).toContain('$110.00');
  expect(unified).toContain('Continue to secure payment');
});
