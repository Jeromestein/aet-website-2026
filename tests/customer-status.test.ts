import { describe, expect, it } from 'vitest';
import {projectStatus,statusLookup} from '@/lib/customer-status/model';
describe('customer formal status',()=>{
 const row={id:'1cb802d3-00ee-4242-a905-bbaad7e73480',status:'submitted',payment_status:'pending',created_at:'2026-10-10T10:00:00Z',submitted_at:'2026-10-15T16:29:32Z',paid_at:null,office:'Miami',due_amount:'340',service_type:{translation:{required:true}},email:'private@example.com',staff_notes:'private',report:'unreleased'};
 it('accepts trimmed uppercase UUIDs and rejects incomplete IDs and extra fields',()=>{expect(statusLookup.parse({applicationId:' '+row.id.toUpperCase()+' '}).applicationId).toBe(row.id);expect(statusLookup.safeParse({applicationId:'123'}).success).toBe(false);expect(statusLookup.safeParse({applicationId:row.id,office:'Miami'}).success).toBe(false);});
 it('projects only customer status fields and preserves saved amounts',()=>{const result=projectStatus(row);expect(result.amount).toBe(34000);expect(result.deadline).toBe('2026-10-17T16:29:32.000Z');expect(result).not.toHaveProperty('email');expect(result).not.toHaveProperty('staff_notes');expect(result).not.toHaveProperty('report');});
 it('does not count down for paid, failed or refunded payments',()=>{for(const payment_status of ['paid','failed','refunded'])expect(projectStatus({...row,payment_status}).deadline).toBeNull();});
 it('retains the legacy window for pending cancelled applications',()=>{expect(projectStatus({...row,status:'cancelled'}).deadline).toBe('2026-10-17T16:29:32.000Z');});
 it('uses only submitted_at and never falls back to created_at',()=>{expect(projectStatus(row).submitted).toBe(row.submitted_at);for(const submitted_at of [null,'','invalid'])expect(projectStatus({...row,submitted_at}).deadline).toBeNull();});
 it('does not invent amounts, dates or completion timing',()=>{const result=projectStatus({...row,due_amount:null,submitted_at:null});expect(result.amount).toBeNull();expect(result.deadline).toBeNull();expect(result.completion).toBeNull();});
});

describe('authorized customer details projection',()=>{
 it('maps only the requested client, evaluee and linked education fields',()=>{
  const result=projectStatus({id:'test',name:'Test Client',country:'US',street_address:'1 Test St',street_address2:'Suite 2',city:'Test City',region:'CA',zip_code:'90000',email:'test@example.com',phone:'123',fax:null,purpose:'evaluation-education',purpose_other:'Customer note',first_name:'Test',middle_name:null,last_name:'Person',date_of_birth:new Date('1990-02-03T00:00:00Z'),pronouns:'mx',staff_notes:'secret',service_type:{},status:'submitted'},[{id:'edu',country_of_study:'HT',school_name:'Test School',degree_obtained:'Diploma',study_start_date:{year:'2010',month:'9'},study_end_date:{year:2012,month:6},ai_output:'private',staff_notes:'secret'}]);
  expect(result.client).toEqual({name:'Test Client',country:'US',street:'1 Test St, Suite 2',city:'Test City, CA, 90000',phone:'123',fax:'',email:'test@example.com',purpose:'evaluation-education',notes:'Customer note'});
  expect(result.evaluee).toEqual({first:'Test',middle:'',last:'Person',birth:'1990-02-03',pronouns:'mx'});
  expect(result.educations).toEqual([{id:'edu',country:'HT',degree:'Diploma',school:'Test School',start:'2010-09',end:'2012-06'}]);
  expect(JSON.stringify(result)).not.toContain('secret');expect(JSON.stringify(result)).not.toContain('ai_output');
 });
 it('preserves empty fields, empty education and date-only births without inventing data',()=>{
  const result=projectStatus({date_of_birth:'1990-02-03',service_type:{}});
  expect(result.client.email).toBe('');expect(result.evaluee.birth).toBe('1990-02-03');expect(result.educations).toEqual([]);
 });
});

import {projectIntakeStatus} from '@/lib/customer-status/model';
import {initialDraft} from '@/lib/application/model';
import {selectEvaluationService} from '@/lib/application/evaluation';
import {intakeQuote,type IntakeReceipt} from '@/lib/application/intake';
const intakeFixture=():IntakeReceipt=>{
 const data={...initialDraft('evaluation'),contactName:'Synthetic Client',office:'miami',purpose:'education',firstName:'Test',lastName:'Person',email:'test@example.com',notes:'Customer note',educations:[{degree:'Bachelor',school:'Synthetic University',country:'GB',start:'2014-09',end:'2018-06'}]};
 data.evaluationRequest=selectEvaluationService(data.evaluationRequest,'document',1);
 return {id:'11111111-1111-4111-8111-111111111111',locale:'en',status:'submitted',createdAt:'2026-10-17T12:00:00Z',data,quote:intakeQuote(data),email:{state:'failed',attempts:1,recipient:'errplusone@gmail.com'},statusPath:'/status?source=preview'};
};
describe('shared status source adapters',()=>{
 it('projects saved intake into the common customer sections',()=>{
  const receipt=intakeFixture(),result=projectIntakeStatus(receipt);
  expect(result).toMatchObject({id:receipt.id,source:'preview',status:'submitted',office:'Miami',services:'Document by Document',amount:11000,client:{name:'Synthetic Client',purpose:'evaluation-education',notes:'Customer note'},evaluee:{first:'Test',last:'Person'},educations:[{degree:'Bachelor',school:'Synthetic University'}],email:{state:'failed'}});
  expect(result).not.toHaveProperty('data');expect(result).not.toHaveProperty('intake');
 });
 it('preserves frozen prices, delivery and qualification selection without repricing',()=>{
  const receipt=intakeFixture();receipt.quote={...receipt.quote,min:12345,max:15000,needsQuote:true};
  receipt.data.evaluationDelivery={report:'paper',extraCopies:2,shipping:'internationalFirst',address:{name:'Different Recipient',country:'GB',street:'1 Test Road',street2:'',city:'Test City',region:'',postal:'TEST'}};
  const result=projectIntakeStatus(receipt);
  expect(result.amount).toBeNull();expect(result.details?.quote.min).toBe(12345);expect(result.details?.quote.max).toBe(15000);
  expect(result.details?.delivery.address.name).toBe('Different Recipient');expect(result.client.street).toBe('');
  expect(result.details?.request.services.document.educationIndexes).toEqual([0]);
 });
 it('never sends isolated IDs to the live portal or invents payment deadlines',()=>{
  const result=projectIntakeStatus(intakeFixture());expect(result.isLegacyFormal).toBe(false);expect(result.deadline).toBeNull();expect(result.completion).toBeNull();
  const legacy=projectStatus({id:result.id,status:'submitted',created_at:'2026-10-17T12:00:00Z',service_type:{}},[],'preview');expect(legacy.isLegacyFormal).toBe(false);expect(legacy.deadline).toBeNull();
 });
 it('does not expose extra receipt or internal email metadata',()=>{
  const receipt={...intakeFixture(),access_hash:'secret',staff_notes:'secret'};Object.assign(receipt.email,{providerId:'private'});
  expect(JSON.stringify(projectIntakeStatus(receipt))).not.toMatch(/secret|private|providerId|access_hash|staff_notes/);
 });
});

describe('historical services in the common application review', () => {
  const service = { coursebyCourse: { firstDegree: {speed:'8day'}, secondDegrees:2 } };
  it('keeps extra degrees, paper copies and shipping separate from office charges', () => {
    const result = projectStatus({
      service_type: service, due_amount: '381.25', delivery_method:'ups_express_domestic',
      additional_services:['pdf_with_hard_copy','extra_copy'], additional_services_quantity:{extra_copy:2},
    });
    expect(result.amount).toBe(38125);
    expect(result.details).toMatchObject({
      delivery: { report:'paper', extraCopies:2, shipping:'domesticUps' },
      quote: { min:41800, max:41800, lines:[
        {id:'course',min:18000}, {id:'courseAdditional',quantity:2,min:12000},
        {id:'paper',min:2000}, {id:'extraCopy',quantity:2,min:4000}, {id:'domesticUps',min:5800},
      ] },
    });
  });
  it('uses a valid saved quote and its education links without repricing or inferring links', () => {
    const websiteQuote = {version:2,currency:'USD',min:12345,max:12345,needsQuote:false,
      lines:[{id:'course',quantity:1,min:12345,max:12345}],selectedEducationIds:{course:['second']}};
    const result = projectStatus({service_type:{...service,websiteQuote}}, [{id:'first'},{id:'second'}]);
    expect(result.details?.quote?.min).toBe(12345);
    expect(result.details?.request.services.course.educationIndexes).toEqual([1]);
    expect(result.amount).toBeNull();
    expect(projectStatus({service_type:service},[{id:'first'}]).details?.request.services.course.educationIndexes).toEqual([]);
    expect(projectStatus({service_type:{...service,websiteQuote:{...websiteQuote,min:1}}}).details?.quote).toBeNull();
  });
  it('preserves a standalone extra copy without adding a PDF or inventing a quantity', () => {
    const result = projectStatus({ service_type:service, additional_services:['extra_copy'],delivery_method:'no_delivery_needed' });
    expect(result.details?.delivery).toMatchObject({report:'extraCopy', extraCopies:null, shipping:'noDelivery'});
    expect(result.details?.quote?.needsQuote).toBe(true);
  });
  it('does not turn incomplete choices or unpriced services into a balance', () => {
    for (const row of [
      {service_type:{...service,translation:{required:true}}},
      {service_type:{...service,customizedService:{required:true}}},
      {service_type:service,delivery_method:'unknown'},
      {service_type:service,additional_services:['extra_copy']},
    ]) {
      const result=projectStatus(row);
      expect(result.amount).toBeNull();
      expect(result.details?.quote?.needsQuote).toBe(true);
    }
    expect(projectStatus({service_type:{}}).details).toMatchObject({delivery:null,quote:null});
  });
});
