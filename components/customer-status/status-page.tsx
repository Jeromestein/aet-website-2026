"use client";
import dynamic from 'next/dynamic';
import preeval from '../preeval/preeval.module.css';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Search, Clock3 } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { paymentWindow } from '@/lib/customer-status/payment-window';
import { statusCopy } from '@/lib/customer-status/copy';
import { statusLookup, type CustomerStatus } from '@/lib/customer-status/model';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { StatusGuide } from './status-guide';
import { StatusSection } from './status-section';
import { FormInput } from '@/components/ui/form-input';
import { FormalWorkflow } from './formal-workflow';
import '@/components/ui/glass-utilities.css';
import s from './status.module.css';
import { intakeCopy } from '@/lib/application/intake-copy';
import { StatusSections } from './sections';
const PreEvaluationResult = dynamic(() => import('../preeval/customer').then(module => module.ApplicationResult));
type PreEvaluationLookup = { kind: 'pre-evaluation'; id: string; readOnlyApplication?: Record<string,unknown> };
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
 const [busy,setBusy] = useState(Boolean(initialId)); const [error,setError] = useState(''); const [now,setNow] = useState(0);
 const active = useRef<AbortController|null>(null); const prefix = locale === 'en' ? '' : '/' + locale;
 async function check(value: string, updateUrl = false) {
  active.current?.abort(); setPreEvaluation(null); setRecord(null); setError('');
  const parsed = statusLookup.safeParse({applicationId:value});
  if(!parsed.success) {setBusy(false);setError(t.invalid);return;}
  const controller = new AbortController(); active.current = controller; setBusy(true);
  if(updateUrl) {const url = new URL(prefix+'/status', location.origin);if(preview) url.searchParams.set('source','preview');url.searchParams.set('applicationId',parsed.data.applicationId);history.replaceState(null,'',url);}
  try {
   const data = await readStatus(parsed.data.applicationId,preview,controller.signal);
   if(!controller.signal.aborted) {
    if ('kind' in data) setPreEvaluation(data);
    else {setRecord(data);setNow(Date.now());}
   }
  } catch(e) {
   if (!controller.signal.aborted) {
    const code = (e as Error).message;
    const staffRequired = {en:'Sign in with a staff account that has access to this office.',
     zh:'请先登录有该办公室权限的员工账号。',es:'Inicie sesión con una cuenta de personal con acceso a esta oficina.'}[locale];
    setError(code==='access_denied'?staffRequired:code==='not_found'?t.missing:code==='too_many_requests'?t.limited:t.failed);
   }
  }
  finally {if(!controller.signal.aborted) setBusy(false);}
 }
 useEffect(()=>{setId(initialId); if(initialId) void check(initialId); return ()=>active.current?.abort();},[initialId,locale,preview]);
 useEffect(()=>{if(!record?.deadline || record.payment !== 'pending')return;const end=Date.parse(record.deadline);if(end<=Date.now())return;const timer=setInterval(()=>{const time=Date.now();setNow(time);if(time>=end)clearInterval(timer);},1000);return ()=>clearInterval(timer);},[record?.deadline,record?.payment]);
 const uploadId = record?.documents?.state === 'ready' && record.documents.canUpload ? record.id : undefined;
 const lastUploadAnchor = useRef('');
 useEffect(() => {
  if (!uploadId || location.hash !== '#status-upload' || lastUploadAnchor.current === uploadId) return;
  const panel = document.getElementById('status-upload');
  if (!panel) return;
  lastUploadAnchor.current = uploadId;
  const chooseFile = panel.querySelector<HTMLButtonElement>('button:not(:disabled)');
  (chooseFile ?? panel).focus({preventScroll: true});
  panel.scrollIntoView({block: 'start', behavior: 'instant'});
 }, [uploadId]);
 const date=(value:string)=>{const d=new Date(value);return value&&Number.isFinite(d.getTime())?new Intl.DateTimeFormat(locale==='zh'?'zh-CN':locale,{dateStyle:'medium',timeStyle:'short'}).format(d):t.unknown;};
 const remaining=record?.deadline?Math.max(0,Math.floor((new Date(record.deadline).getTime()-now)/1000)):0;
 const serviceLabel = record?.services.split(', ').map(name => {
  if (name === 'Translation') return navigation('translation');
  if (name === 'Customized Evaluation') return {en:name, zh:'定制评估', es:'Evaluación personalizada'}[locale];
  const key = ({'Course by Course':'course', 'Document by Document':'document', 'Expert Opinion Letter':'expert',
    'Position Evaluation':'position'} as Record<string,string>)[name];
  return key ? pricing('services.' + key) : name;
 }).join(locale === 'zh' ? '、' : ', ');
 const windowState=record?paymentWindow(record,now):'none';
 const timer=[Math.floor(remaining/3600),Math.floor(remaining/60)%60,remaining%60].map(n=>String(n).padStart(2,'0')).join(' : ');
 const label=(map:Record<string,string>,key:string)=>map[key]||t.unknown;
 async function refreshPayment() {
  if(!record) return;
  const latest = await readStatus(record.id,preview,active.current?.signal);
  if ('kind' in latest) return;
  // Update payment fields in place so an active document upload keeps its session.
  setRecord(current => current !== record ? current : {
   ...current, payment:latest.payment, paid:latest.paid, amount:latest.amount, deadline:latest.deadline,
   status:latest.status, completion:latest.completion, workflow:latest.workflow,
  });
  setNow(Date.now());
 }
 function submit(e:FormEvent){e.preventDefault();void check(id,true);}
 if (preEvaluation) return <div className={`${preeval.page} ${preeval.statusResult}`}>
  <main id="main-content" className={`${preeval.main} ${preeval.publicMain} ${preeval.narrow}`}>
   <PreEvaluationResult key={preEvaluation.id} locale={locale} id={preEvaluation.id} readOnlyApplication={preEvaluation.readOnlyApplication} showCancel={showPreEvaluationCancel}/>
  </main>
 </div>;
 return <main className={[s.main, record ? s.resultPage : s.lookupPage].join(' ')} id="main-content">
  {!record && <header className={s.intro}><h1>{t.title}</h1><p>{t.intro}</p></header>}
  <div className={record ? s.layout : s.lookupOnly}>
   <div className={s.content}>
    {!record && !(busy && initialId && id === initialId) && (
     <form className={s.lookupForm} onSubmit={submit} data-status-glass="">
      <label htmlFor="applicationId">{t.id}</label>
      <div className={s.lookupControls}>
       <FormInput id="applicationId" name="applicationId" value={id} className={s.idField}
        onValueChange={value => { active.current?.abort(); setBusy(false); setId(value); setError(''); }}
        autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={64}
        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" aria-invalid={!!error}
        aria-describedby={error ? 'status-error' : undefined} />
       <GlassButton type="submit" size="lg" material="tinted" className={s.primaryGlass}
        disabled={busy} icon={<Search />} iconPosition="start">{busy ? t.loading : t.check}</GlassButton>
      </div>
      {error && <p id="status-error" role="alert" className={s.lookupError}>{error}</p>}
     </form>
    )}
    {!record && busy && <div className={s.lookupSkeleton} role="status" aria-label={t.loading}><i /><i /><i /></div>}
    {record&&<>
     <StatusSection aria-labelledby="status-summary-heading" aria-live="polite">
      {record.source==='live' && record.workflow?.readOnly && <p className={s.sectionNotice}>{({en:'Production application · Read only',zh:'生产环境申请 · 仅供查看',es:'Solicitud de producción · Solo lectura'})[locale]}</p>}
      {record.source==='preview'&&!record.workflow?.production&&<p className={s.sectionNotice}>{intakeCopy[locale].test}{record.workflow?.readOnly && ' · ' + ({en:'Read only', zh:'仅供查看', es:'Solo lectura'}[locale])}</p>}<div className={s.sectionHeading}><h1 id="status-summary-heading">{t.heading}</h1><span className={s.badge} data-status={record.status}>{label(t.status,record.status)}</span></div>
      {windowState!=='none'&&<div className={s.warning}><strong><Clock3 size={18}/>{windowState==='expired'?t.payments.expired:t.paymentRequired}</strong><p>{windowState==='pending'?t.remaining:t.expired}</p>{windowState==='pending'&&<div role="timer" aria-live="off" className={s.timer} aria-label={t.remaining}>{timer}</div>}</div>}
      <FormalWorkflow record={record} locale={locale} part="message" />
      <dl className={s.facts}><div><dt>{t.payment}</dt><dd className={record.payment==='paid'?s.paid:s.pending}>{label(t.payments,record.payment)}</dd></div><div><dt>{t.submitted}</dt><dd>{date(record.submitted)}</dd></div><div><dt>{t.office}</dt><dd>{record.office||t.unknown}</dd></div>{(record.paid || record.payment === 'paid') && <div><dt>{t.paid}</dt><dd>{record.paid ? date(record.paid) : t.unknown}</dd></div>}<div><dt>{t.service}</dt><dd>{serviceLabel}</dd></div>{record.amount!==null&&record.payment!=='paid'&&<div><dt>{t.amount}</dt><dd>{new Intl.NumberFormat(locale,{style:'currency',currency:'USD'}).format(record.amount/100)}</dd></div>}</dl>
      {record.completion&&<div className={s.estimate}><strong>{t.due}: {record.completion.dueDate}</strong><p>{t.estimate}</p></div>}
     </StatusSection>
     <StatusSections serviceLabel={serviceLabel} expired={windowState==='expired'} key={record.source+record.id} record={record} locale={locale} onRefreshPayment={refreshPayment}/>
    </>}
   </div>
   {record && <StatusGuide locale={locale} />}
  </div>
 </main>;
}
