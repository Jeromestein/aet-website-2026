"use client";
import type {Quote} from '@/lib/evaluation-application/domain';
import type {ConfirmedQuote} from '@/lib/evaluation-application/workflow';
import type {EvaluationRequest} from '@/lib/application/evaluation';
import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {Mail} from 'lucide-react';
import type {Locale} from '@/i18n/routing';
import type {CustomerStatus} from '@/lib/customer-status/model';
import {intakeCopy} from '@/lib/application/intake-copy';
import {evaluationCopy, savedTranslationLabel} from '@/lib/application/evaluation-copy';
import {evaluationReports,shipping} from '@/lib/pricing';
import {formatTurnaround} from '@/lib/pricing-format';
import { FeeHeading, FeeTotal } from '@/components/application/review-fees';
import review from '@/components/application/application.module.css';
import { StatusSection } from './status-section';
import s from './status.module.css';

// Render the supplied amounts without repricing from current rates.
export function SavedServiceDetails({record,locale}:{record:CustomerStatus;locale:Locale}) {
 const details=record.details;
 if(!details?.quote)return null;
 const {request,quote}=details;
 const confirmed=record.workflow?.confirmedQuote;
 const originalAmount = record.portalUrl && record.amount !== null ? record.amount : null;
 return <SavedQuote locale={locale} quote={quote} confirmed={confirmed} originalAmount={originalAmount}
   request={request} educations={record.educations} />;
}

export function SavedQuote({locale,quote,confirmed,originalAmount=null,request,educations=[]}:{
 locale:Locale;
 quote:Quote;
 confirmed?:ConfirmedQuote|null;
 originalAmount?:number|null;
 request?:EvaluationRequest;
 educations?:{degree:string;school:string}[];
}) {
 const p=useTranslations('pricing'),ec=evaluationCopy[locale],t=intakeCopy[locale];
 const fees=useTranslations('evaluationWorkflow');
 const navigation=useTranslations('navigation');
 const exactEstimate=quote.min===quote.max && !quote.needsQuote;
 const adjustment=confirmed?.kind==='adjusted' && exactEstimate ? confirmed.total-quote.min : null;
 const money=(value:number,signed=false)=>new Intl.NumberFormat(locale,{style:'currency',currency:'USD',signDisplay:signed?'exceptZero':'auto'}).format(value/100);
 const range=(min:number,max:number)=><><span className={s.currency}>{money(min)}</span>{min!==max&&<> – <span className={s.currency}>{money(max)}</span></>}</>;
 const lineName=(id:string)=>{
  const key = 'services.' + ([...evaluationReports,...shipping].find(rate=>rate.id===id)?.label || id);
  return p.has(key) ? p(key) : ec.additionalFees;
 };
 return <div className={s.savedDetails}>
  <ul className={review.feeLines}>{quote.lines.map(line => {
    const indexes = line.id === 'course' || line.id === 'document' ? request?.services[line.id].educationIndexes ?? [] : [];
    return <li key={line.id}>
      <FeeHeading label={lineName(line.id) + (line.quantity > 1 ? ' × ' + line.quantity : '')} amount={range(line.min, line.max)} />
      {line.turnaround && <p>{formatTurnaround(line.turnaround, p)}{indexes.length > 0 && ' · ' + ec.count.replace('{count}', String(indexes.length))}</p>}
      {indexes.length > 0 && <div className={review.linkedEducation}><span>{ec.linkedEducation}</span><ul>{indexes.map(index => {
        const entry = educations[index];
        return entry && <li key={index}>{entry.degree}<small>{entry.school}</small></li>;
      })}</ul></div>}
    </li>;
  })}</ul>
  <dl className={s.feeLines}>
   {confirmed?.kind==='adjusted' && !exactEstimate && <div><dt>{t.total}</dt><dd>{range(quote.min,quote.max)}</dd></div>}
   {adjustment!==null && adjustment!==0 && <div><dt>{fees('officeAdjustment')}</dt><dd>{money(adjustment,true)}</dd></div>}
   {confirmed && confirmed.kind!=='adjusted' && <>
    {quote.min!==quote.max && <div><dt>{fees('baseAmount')}</dt><dd>{money(confirmed.base)}</dd></div>}
    {confirmed.additional>0 && <div><dt>{fees('additionalAmount')}</dt><dd>{money(confirmed.additional)}</dd></div>}
   </>}
  </dl>
  <FeeTotal label={confirmed ? fees(confirmed.kind==='adjusted'?'adjustedTotal':'confirmedTotal') : t.total}
    amount={confirmed ? money(confirmed.total) : range(quote.min,quote.max)} />
  {originalAmount !== null && <FeeTotal label={fees('confirmedTotal')} amount={money(originalAmount)} />}
  {confirmed?.explanation && <p className={s.feeExplanation}>{confirmed.explanation}</p>}
  {request && <p>{ec.feeScope}</p>}{request?.translation&&<p>{savedTranslationLabel(locale, request, navigation('translation'))}{!confirmed&&originalAmount===null&&<> · {ec.awaitingQuote}</>}</p>}{quote.needsQuote&&!confirmed&&originalAmount===null&&<p>{t.pending}</p>}
 </div>;
}

export function ConfirmationEmail({id,email:initialEmail,locale,readOnly}:{readOnly?:boolean;id:string;email:NonNullable<CustomerStatus['email']>;locale:Locale}) {
 const t=intakeCopy[locale];
 const [email,setEmail]=useState(initialEmail),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function retry(){setBusy(true);setError('');try{const response=await fetch('/api/application-intake/'+id,{method:'POST'});if(!response.ok)throw new Error();setEmail((await response.json()).email);}catch{setError(t.retryError);}finally{setBusy(false);}}
 return <StatusSection aria-labelledby="email-heading"><div className={s.sectionHeading}><Mail size={24}/><h2 id="email-heading">{t.email}</h2></div><p role="status">{({queued:t.queued,sending:t.sendingEmail,sent:t.sent,failed:t.failedEmail})[email.state]}</p><p>{email.recipient}</p>{!readOnly&&email.state!=='sent'&&<><button type="button" className={s.portal} disabled={busy} onClick={retry}>{busy?t.sendingEmail:t.retry}</button><p>{t.retryNote}</p></>}{error&&<p role="alert" className={s.error}>{error}</p>}</StatusSection>;
}
