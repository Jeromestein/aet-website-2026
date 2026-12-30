"use client";
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Clock3 } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import type { ReadOnlyPreEvaluation } from '@/components/preeval/customer';
import { paymentWindow } from '@/lib/customer-status/payment-window';
import { statusCopy } from '@/lib/customer-status/copy';
import { statusLookup, type CustomerStatus, type LocalPreEvaluationStatus } from '@/lib/customer-status/model';
import { ApplicationIdField, LookupButton } from '@/components/ui/application-lookup';
import { PaymentContact, waitingForOffice } from './order-payment';
import { LocalTestNotice, ReadOnlyNotice, StatusFacts, StatusLayout, StatusSummary, statusDate } from './status-section';
import { FormalWorkflow } from './formal-workflow';
import '@/components/ui/glass-utilities.css';
import s from './status.module.css';
import { intakeCopy } from '@/lib/application/intake-copy';
import { savedTranslationLabel } from '@/lib/application/evaluation-copy';
import { StatusSections } from './sections';
const PreEvaluationResult = dynamic(() => import('../preeval/customer').then(module => module.ApplicationResult));
type PreEvaluationLookup = (LocalPreEvaluationStatus & {readOnlyApplication: ReadOnlyPreEvaluation})
 | { kind: 'pre-evaluation'; id: string; readOnlyApplication?: ReadOnlyPreEvaluation };
type LookupResult = CustomerStatus | PreEvaluationLookup;
async function readStatus(applicationId: string, preview: boolean, signal?: AbortSignal): Promise<LookupResult> {
 const response = await fetch('/api/customer-status'+(preview?'?source=preview':''), {
  method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({applicationId}), cache:'no-store', signal,
 });
 const data = await response.json();
 if(!response.ok) throw new Error(data.error);
 return data;
}
type StatusPageProps = {
 locale: Locale;
 initialId: string;
 preview?: boolean;
 showPreEvaluationCancel: boolean;
};
export function StatusPage({locale, initialId, preview=false, showPreEvaluationCancel}: StatusPageProps) {
 const pricing = useTranslations('pricing');
 const navigation = useTranslations('navigation');
 const t = statusCopy[locale]; const [id,setId] = useState(initialId); const [record,setRecord] = useState<CustomerStatus|null>(null);
 const [preEvaluation,setPreEvaluation] = useState<PreEvaluationLookup|null>(null);
 const [uploadArrival, setUploadArrival] = useState(false);
 const [lookup,setLookup] = useState<'initial'|'manual'|'idle'>(initialId ? 'initial' : 'idle');
 const [error,setError] = useState(''); const [now,setNow] = useState(0);
 const checkedReturn = useRef<'new'|'checking'|'done'>('new');
 const [returnCheck,setReturnCheck] = useState<'idle'|'checking'|'error'>('idle');
 const active = useRef<AbortController|null>(null); const prefix = locale === 'en' ? '' : '/' + locale;
 async function check(value: string, updateUrl = false) {
  checkedReturn.current = 'new';
  setReturnCheck('idle');
  active.current?.abort(); setPreEvaluation(null); setRecord(null); setError('');
  const parsed = statusLookup.safeParse({applicationId:value});
  if(!parsed.success) {setLookup('idle');setError(t.invalid);return;}
  const controller = new AbortController(); active.current = controller;
  setLookup(updateUrl ? 'manual' : 'initial');
  if(updateUrl) {const url = new URL(prefix+'/status', location.origin);if(preview) url.searchParams.set('source','preview');url.searchParams.set('applicationId',parsed.data.applicationId);history.replaceState(null,'',url);}
  try {
   const data = await readStatus(parsed.data.applicationId,preview,controller.signal);
   if(!controller.signal.aborted) {
    if ('kind' in data) setPreEvaluation(data);
    else {
     setUploadArrival(location.hash === '#status-upload' && !updateUrl);
     setRecord(data);setNow(Date.now());
    }
   }
  } catch(e) {
   if (!controller.signal.aborted) {
    const code = (e as Error).message;
    const staffRequired = {en:'Sign in with a staff account that has access to this office.',
     zh:'请先登录有该办公室权限的员工账号。',es:'Inicie sesión con una cuenta de personal con acceso a esta oficina.'}[locale];
    setError(code==='access_denied'?staffRequired:code==='not_found'?t.missing:code==='too_many_requests'?t.limited:t.failed);
   }
  }
  finally {if(!controller.signal.aborted) setLookup('idle');}
 }
 useEffect(()=>{setId(initialId); if(initialId) void check(initialId); return ()=>active.current?.abort();},[initialId,locale,preview]);
 useEffect(()=>{if(!record?.deadline || record.payment !== 'pending')return;const end=Date.parse(record.deadline);if(end<=Date.now())return;const timer=setInterval(()=>{const time=Date.now();setNow(time);if(time>=end)clearInterval(timer);},1000);return ()=>clearInterval(timer);},[record?.deadline,record?.payment]);
 const uploadId = uploadArrival ? record?.id : undefined;
 const lastUploadAnchor = useRef('');
 useEffect(() => {
  if (!uploadId || location.hash !== '#status-upload' || lastUploadAnchor.current === uploadId) return;
  const panel = document.getElementById('status-upload');
  if (!panel) return;
  lastUploadAnchor.current = uploadId;
  const chooser = panel.querySelector<HTMLButtonElement>('[data-choose-files]:not(:disabled)');
  (chooser ?? panel).focus({preventScroll: true});
  panel.scrollIntoView({block: 'start', behavior: 'instant'});
  // Keep the two choices above the floating guide on short screens.
  panel.querySelector('a[href="#status-summary-heading"]')?.scrollIntoView({block:'nearest', behavior:'instant'});
 }, [uploadId]);
 const remaining=record?.deadline?Math.max(0,Math.floor((new Date(record.deadline).getTime()-now)/1000)):0;
 const serviceLabel = record?.services.split(', ').map(name => {
  if (name === 'Translation') return savedTranslationLabel(locale, record.details?.request, navigation('translation'));
  if (name === 'Customized Evaluation') return {en:name, zh:'定制评估', es:'Evaluación personalizada'}[locale];
  const key = ({'Course by Course':'course', 'Document by Document':'document', 'Expert Opinion Letter':'expert',
    'Position Evaluation':'position'} as Record<string,string>)[name];
  return key ? pricing('services.' + key) : name;
 }).join(locale === 'zh' ? '、' : ', ');
 const hideCountdown=record?.zelle?.state==='reported' || record?.legacyPayment && record.payment==='pending' &&
   (record.amount===0 || record.amount===null || record.legacyPayment==='review' ||
    !['submitted','processing'].includes(record.status));
 const windowState=record && !hideCountdown ? paymentWindow(record,now) : 'none';
 const timer=[Math.floor(remaining/3600),Math.floor(remaining/60)%60,remaining%60].map(n=>String(n).padStart(2,'0')).join(' : ');
 const label=(map:Record<string,string>,key:string)=>map[key]||t.unknown;
 async function refreshPayment() {
  if(!record) return;
  const signal = active.current?.signal;
  const legacy = record.legacyPayment === 'active' && !preview;
  if (legacy || (record.workflow && !record.workflow.readOnly && record.zelle?.state!=='reported' && record.payment === 'pending')) {
   const response = await fetch(legacy ? '/api/customer-status/payment' : '/api/evaluation/applications/'+record.id+'/reconcile', {
    method:'POST', headers:{'Content-Type':'application/json'}, signal,
    body:legacy ? JSON.stringify({action:'reconcile',applicationId:record.id}) : '{}',
   });
   if (!response.ok) throw new Error();
  }
  const latest = await readStatus(record.id,preview,signal);
  if ('kind' in latest) throw new Error();
  // Update payment fields in place so an active document upload keeps its session.
  setRecord(current => current !== record ? current : {
   ...current, payment:latest.payment, paid:latest.paid, amount:latest.amount, deadline:latest.deadline,
   status:latest.status, completion:latest.completion, workflow:latest.workflow, localTest:latest.localTest,
   legacyPayment:latest.legacyPayment, zelle:latest.zelle, office:latest.office,
  });
  setNow(Date.now());
  setReturnCheck('idle');
 }
 async function verifyReturn() {
  const signal = active.current?.signal;
  checkedReturn.current = 'checking';
  setReturnCheck('checking');
  try { await refreshPayment(); }
  catch { if (!signal?.aborted) setReturnCheck('error'); }
 }
 useEffect(() => {
  if (!record || record.id !== initialId) return;
  const panel = document.getElementById('status-payment');
  if (checkedReturn.current === 'checking') {
   // Confirmation removes the countdown above the payment section.
   if (returnCheck !== 'checking') {
    panel?.scrollIntoView({block:'start',behavior:'instant'});
    checkedReturn.current = 'done';
   }
   return;
  }
  if (checkedReturn.current === 'done') return;
  const result = new URLSearchParams(location.search).get('checkout');
  if (result !== 'success' && result !== 'cancelled') return;
  checkedReturn.current = 'done';
  panel?.scrollIntoView({block:'start',behavior:'instant'});
  // Only the server can confirm a payment. The return parameter is a prompt to recheck.
  if (result !== 'success' || !(record.legacyPayment === 'active' ||
      (record.workflow && !record.workflow.readOnly && record.zelle?.state!=='reported' && record.payment === 'pending'))) return;
  void verifyReturn();
 },[record,initialId,returnCheck]);
 function submit(e:FormEvent){e.preventDefault();if(lookup==='idle') void check(id,true);}
 if (preEvaluation) return <PreEvaluationResult key={preEvaluation.id} locale={locale} id={preEvaluation.id}
  local={'localTest' in preEvaluation ? preEvaluation : undefined}
  onRefreshLocal={async () => {
    const latest = await readStatus(preEvaluation.id, preview, active.current?.signal);
    if (!('kind' in latest) || !latest.readOnlyApplication) throw new Error('refresh_failed');
    setPreEvaluation(current => current === preEvaluation ? latest : current);
  }}
  readOnlyApplication={preEvaluation.readOnlyApplication} showCancel={showPreEvaluationCancel}/>;
 if (!record) return <main className={`${s.main} ${s.lookupPage}`} id="main-content">
  <header id="status-payment" tabIndex={-1} className={s.intro}><h1>{t.title}</h1><p>{t.intro}</p></header>
  <div className={s.lookupOnly}>
   <div className={s.content}>
    {lookup !== 'initial' && <form onSubmit={submit} data-status-glass="">
      <div className={s.lookupControls}>
       <ApplicationIdField id="applicationId" value={id} maxLength={64}
        onValueChange={value => { active.current?.abort(); setLookup('idle'); setId(value); setError(''); }}
        aria-invalid={!!error}
        aria-describedby={error ? 'status-error' : undefined} />
       <LookupButton busy={lookup === 'manual'} label={t.check} loadingLabel={t.loading} />
      </div>
      {error && <p id="status-error" role="alert" className={s.lookupError}>{error}</p>}
    </form>}
    {lookup === 'initial' && <div className={s.lookupSkeleton} role="status" aria-label={t.loading}><i /><i /><i /></div>}
   </div>
  </div>
 </main>;
 return <StatusLayout locale={locale}>
    <StatusSummary title={t.heading} status={record.status} label={label(t.status, record.status)} notice={<>
      {record.localTest && <LocalTestNotice locale={locale} source={record.source} />}
      {!record.localTest && record.source==='live' && record.workflow?.readOnly && <ReadOnlyNotice locale={locale}/>}
      {!record.localTest && record.source==='preview'&&!record.workflow?.production&&<p className={s.sectionNotice}>{intakeCopy[locale].test}{record.workflow?.readOnly && ' · ' + ({en:'Read only', zh:'仅供查看', es:'Solo lectura'}[locale])}</p>}
    </>}>
      {windowState!=='none'&&<div className={s.warning}><strong><Clock3 size={18}/>{windowState==='expired'?t.payments.expired:t.paymentRequired}</strong><p>{windowState==='pending'?t.remaining:t.expired}{windowState==='expired' && <> <PaymentContact locale={locale} office={record.office}/></>}</p>{windowState==='pending'&&<div role="timer" aria-live="off" className={s.timer} aria-label={t.remaining}>{timer}</div>}</div>}
      <FormalWorkflow record={record} locale={locale} part="message" />
      <StatusFacts locale={locale} paid={record.payment==='paid'}
        payment={record.zelle?.state==='reported' ? waitingForOffice(locale) : label(t.payments, record.payment)}>
       <div><dt>{t.submitted}</dt><dd>{statusDate(record.submitted, locale)}</dd></div>
       <div><dt>{t.office}</dt><dd>{record.office || t.unknown}</dd></div>
       {(record.payment==='paid' || (record.paid && ['refunded','partially_refunded'].includes(record.payment))) &&
        <div><dt>{t.paid}</dt><dd>{record.paid ? statusDate(record.paid, locale) : t.unknown}</dd></div>}
       <div><dt>{t.service}</dt><dd>{serviceLabel}</dd></div>
       {record.amount!==null && record.payment!=='paid' && <div><dt>{t.amount}</dt>
        <dd>{new Intl.NumberFormat(locale,{style:'currency',currency:'USD'}).format(record.amount/100)}</dd></div>}
      </StatusFacts>
      {record.completion&&<div className={s.estimate}><strong>{t.due}: {record.completion.dueDate}</strong><p>{t.estimate}</p></div>}
    </StatusSummary>
     <StatusSections uploadArrival={uploadArrival} now={now} returnCheck={returnCheck} serviceLabel={serviceLabel} expired={windowState==='expired'} key={record.source+record.id} record={record} locale={locale} onRefreshPayment={returnCheck==='error' ? verifyReturn : refreshPayment}/>
 </StatusLayout>;
}
