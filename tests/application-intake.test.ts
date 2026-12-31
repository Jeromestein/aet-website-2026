import { describe,it,expect } from 'vitest';
import { initialDraft, restoreDraft, validateStep } from '../lib/application/model';
import { applicationCopy } from '../lib/application/copy';
import { evaluationPurposeOptions } from '../lib/application/purpose';
import { selectEvaluationService } from '../lib/application/evaluation';
import { intakeSchema,intakeQuote,intakeFingerprint,normalizeIntake,TEST_RECIPIENT,statusPath } from '../lib/application/intake';
import { confirmationEmail } from '../lib/application/intake-template';
const fixture=()=>{
 const data={...initialDraft('evaluation'),evaluationTerms:true, dateOfBirth:'1994-06-12',contactName:'Synthetic Applicant',email:TEST_RECIPIENT,phone:'+44 20 7946 0000',office:'miami',pronouns:'mx',firstName:'Test',lastName:'Applicant',purpose:'other',educations:[{school:'Test University',country:'GB',degree:'Test Bachelor',start:'2014-09',end:'2018-06'}]};
 data.evaluationRequest=selectEvaluationService(data.evaluationRequest,'document',1);
 return {requestId:'11111111-1111-4111-8111-111111111111',locale:'en',data};
};
describe('credential intake contract',()=>{
 it('preserves the original formal fingerprint across shared-form upgrades',()=>{
   const f=fixture();const {residenceCountry:_,preevaluationTerms:__,evaluationTerms:___,...legacyData}=normalizeIntake(f.data);
   const before=JSON.stringify({...f,data:legacyData});
   expect(intakeFingerprint({...f,data:{...f.data,residenceCountry:'US',preevaluationTerms:true}})).toBe(before);
   expect(intakeFingerprint({...f,data:{...f.data,phone:'+44 20 7946 0001'}})).not.toBe(before);
 });
 it.each([false,undefined])('requires explicit formal terms acceptance (%s)',evaluationTerms=>{
   const f=fixture();
   expect(intakeSchema.safeParse({...f,data:{...f.data,preevaluationTerms:true,evaluationTerms}}).success).toBe(false);
 });
 it('accepts a valid birth date, international phone and other purpose',()=>expect(intakeSchema.safeParse(fixture()).success).toBe(true));
 it('accepts every displayed purpose without requiring notes or changing the quote',()=>{
   const f=fixture();
   const values=evaluationPurposeOptions(applicationCopy.en).map(option=>option.value);
   expect(values).toEqual(['uscis','education','employment','licensure','other']);
   for(const purpose of values){
     const data={...f.data,purpose};
     expect(validateStep(data,1)).toEqual({});
     expect(intakeSchema.parse({...f,data}).data.purpose).toBe(purpose);
     expect(intakeQuote(data)).toEqual(intakeQuote(f.data));
   }
 });
 it('restores licensure notes at review and requires reselection for unknown purposes',()=>{
   const f=fixture(), data={...f.data,purpose:'licensure',notes:'CSLB application'};
   const saved={version:1,updatedAt:Date.now(),step:2,data};
   expect(restoreDraft(JSON.stringify(saved))).toMatchObject({step:2,data:{purpose:'licensure',notes:data.notes}});
   for(const purpose of ['','evaluation-licensure','unlisted']){
     const invalid={...data,purpose};
     expect(restoreDraft(JSON.stringify({...saved,data:invalid}))).toMatchObject({step:1,data:{notes:data.notes}});
     expect(intakeSchema.safeParse({...f,data:invalid}).error?.issues).toContainEqual(
       expect.objectContaining({path:['data','purpose'],message:'invalid_purpose'}));
   }
 });
 it.each([undefined, '', '2001-02-29', '9999-01-01'])('rejects a missing or invalid formal birth date (%s)', dateOfBirth=>{
   const f=fixture();
   const result=intakeSchema.safeParse({...f,data:{...f.data,dateOfBirth}});
   expect(result.error?.issues).toContainEqual(expect.objectContaining({path:['data','dateOfBirth']}));
 });
 it.each([['boston','Boston'],['nyc','New York']])('accepts %s and shows its office name in the confirmation',async(office,name)=>{
   const f=fixture();
   f.data.office=office;
   const {data}=intakeSchema.parse(f);
   const mail=await confirmationEmail(f.requestId,'en',data,intakeQuote(data),'http://localhost:3022');
   expect(mail.html).toContain(name);
 });
 it.each(['New York','bos/nyc','bj'])('rejects unsupported office IDs such as %s',office=>{
   const f=fixture();
   f.data.office=office;
   expect(intakeSchema.safeParse(f).success).toBe(false);
 });
 it.each(['translation','pre-evaluation'])('rejects unsupported service %s',service=>expect(intakeSchema.safeParse({...fixture(),data:{...fixture().data,service}}).success).toBe(false));
 it('rejects injected client totals and invalid purpose',()=>{expect(intakeSchema.safeParse({...fixture(),quote:{min:1}}).success).toBe(false);expect(intakeSchema.safeParse({...fixture(),data:{...fixture().data,purpose:'unknown'}}).success).toBe(false);});
 it('rejects invalid or duplicate selected education indexes',()=>{const f=fixture();f.data.evaluationRequest.services.document.educationIndexes=[0,0];expect(intakeSchema.safeParse(f).success).toBe(false);f.data.evaluationRequest.services.document.educationIndexes=[1];expect(intakeSchema.safeParse(f).success).toBe(false);});
 it('calculates the server PDF price and clears inactive delivery data',()=>{const data=fixture().data;data.evaluationDelivery.address.street='inactive';data.evaluationDelivery.extraCopies=2;const clean=normalizeIntake(data);expect(clean.evaluationDelivery.address.street).toBe('');expect(intakeQuote(clean)).toMatchObject({min:11000,max:11000,needsQuote:false});});
 it('retains ranges for paper copies and quotes translation separately',()=>{const f=fixture();f.data.evaluationDelivery={report:'paper',extraCopies:2,shipping:'internationalFirst',address:{name:'Synthetic',country:'GB',street:'1 Test Road',street2:'',city:'Test City',region:'',postal:'TEST'}};f.data.evaluationRequest.translation=true;expect(intakeSchema.safeParse(f).success).toBe(true);const q=intakeQuote(f.data);expect(q.max-q.min).toBe(4000);expect(q.needsQuote).toBe(true);expect(q.lines.find(l=>l.id==='extraCopy')?.quantity).toBe(2);});
 it('prices only selected qualifications including same-day course',()=>{const f=fixture();f.data.educations.push({...f.data.educations[0],degree:'Test Master'});f.data.evaluationRequest=selectEvaluationService(f.data.evaluationRequest,'course',2);f.data.evaluationRequest.services.course={selected:true,tier:'sameDay',educationIndexes:[1]};expect(intakeSchema.safeParse(f).success).toBe(true);expect(intakeQuote(f.data).min).toBe(46000);});
 it('escapes email content and includes the same status ID',async()=>{const f=fixture();f.data.contactName='<script>alert(1)</script>';const mail=await confirmationEmail(f.requestId,'zh',f.data,intakeQuote(f.data),'http://localhost:3022');expect(mail.html).not.toContain('<script>');expect(mail.html).toContain('&lt;script&gt;');expect(mail.html).toContain(statusPath(f.requestId,'zh').replace('&','&amp;'));expect(mail.html).toContain('$110.00');});
});
