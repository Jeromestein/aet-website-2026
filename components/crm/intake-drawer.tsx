"use client";
import {useEffect,useState} from 'react';
import {ArrowRight,RotateCcw} from 'lucide-react';
import type {IntakeReceipt} from '@/lib/application/intake';
import {date,label,money,type WorkspaceRow} from '@/lib/crm/contracts';
import {intakeDetails} from '@/lib/crm/intake-details';
import {WorkspaceDialog,Badge,request,errorMessage} from './ui';
import {CaseDetailHeader} from './case-detail-header';
import {EducationHistory,SelectedServices} from './record-details';
import {CaseDocuments} from './documents';
import {SupportingDocuments} from './supporting-document-row';
import CaseDrawerSkeleton from './case-drawer-skeleton';
import s from './crm.module.css';
import {FormalOperations,type FormalRecord} from './formal-operations';

export default function IntakeDrawer({id,initial,initialTab='overview',onClose,onSaved}:{id:string;initial?:WorkspaceRow;initialTab?:string;onClose:()=>void;onSaved?:()=>void|Promise<void>}){
 const [workflow,setWorkflow]=useState<FormalRecord|null>(null);
 const [record,setRecord]=useState<IntakeReceipt|null>(null),[error,setError]=useState(''),[tab,setTab]=useState(initialTab),[busy,setBusy]=useState(false);
 async function reloadWorkflow(signal?:AbortSignal) {
   const value=await request<FormalRecord>('/api/evaluation/applications/'+id+'/admin',undefined,signal);
   setWorkflow(value);
   return value;
 }
 async function load(signal?:AbortSignal){const value=await request<IntakeReceipt>('/api/application-intake/'+id,undefined,signal);setRecord(value);if(value.workflowEnabled)await reloadWorkflow(signal);}
 useEffect(()=>{const controller=new AbortController();load(controller.signal).catch(e=>{if(e.name!=='AbortError')setError(errorMessage(e));});return()=>controller.abort();},[id]);
 const details=record?intakeDetails(record,initial):null;
 return <WorkspaceDialog open onClose={onClose} title={(details?.name||'Test')+' application details'} drawer>
  {error&&<p role="alert" className={s.formError}>{error}</p>}
  {!record && !error && <CaseDrawerSkeleton />}
  {!record && error && <div className={s.empty}><p>Application unavailable.</p></div>}
  {record && details && <>
   <CaseDetailHeader statusRow={workflow && !busy ? { kind: 'formal', updated_at: workflow.updated_at, files: workflow.files } : undefined}
     onStatusSaved={() => { void load().catch(e => setError(errorMessage(e))); }}
     statusHref={record.statusPath} id={record.id} name={details.name} office={details.office} service={details.service} status={record.status} paymentStatus={workflow?.payment_status||initial?.payment_status||'Not recorded'} caption="Test record. Stored separately from live applications." tabs={['overview','education','service','documents','payment','activity']} tab={tab} onTab={setTab}/>
   {tab==='overview'&&<div className={s.detailContent}>
    <section><h3>Client Information</h3><dl className={s.clientFields}>
     <div><dt>Email</dt><dd>{record.data.email||'Not recorded'}</dd></div><div><dt>Office</dt><dd>{details.office||'Unassigned'}</dd></div>
     <div><dt>Created At</dt><dd>{date(record.createdAt)}</dd></div><div><dt>Updated At</dt><dd>{date(workflow?.updated_at||initial?.updated_at||record.createdAt)}</dd></div>
     <div><dt>Phone</dt><dd>{record.data.phone||'Not recorded'}</dd></div><div><dt>Address</dt><dd>{details.address}</dd></div>
     <div><dt>Evaluee Name</dt><dd>{details.name}</dd></div>
    </dl></section>
    {!workflow&&<section><h3>Manage Application</h3><p className={s.helperText}>This test submission is currently read-only.</p></section>}
    <section><h3>Application Notes</h3><dl className={s.detailGrid}><div><dt>Applicant notes</dt><dd>{record.data.notes||'Not provided'}</dd></div></dl></section>
   </div>}
   {tab==='education'&&<div className={s.detailContent}><section><h3>Education History <span className={s.sectionCount}>{details.educations.length}</span></h3><EducationHistory educations={details.educations}/></section></div>}
   {tab==='service'&&<div className={s.detailContent}><h3 className={s.recordSectionTitle}>Service Details</h3><SelectedServices application={details.services}/>{details.educationLinks.length>0&&<section><h3>Selected Qualifications</h3><dl className={s.detailGrid}>{details.educationLinks.map(link=><div key={link.service}><dt>{link.service}</dt><dd>{link.degrees.join('; ')}</dd></div>)}</dl></section>}</div>}
   {tab==='documents' && (record.workflowEnabled
     ? <div className={s.detailContent}>{workflow && <SupportingDocuments key={workflow.updated_at} application={{kind:'formal',id}}
         files={workflow.files} reload={reloadWorkflow}/>}</div>
     : <CaseDocuments key={record.id} kind="formal" id={record.id} source="preview"/>)}
   {tab==='payment'&&!workflow&&<div className={s.detailContent}><div className={s.paymentSummary}><span>Recorded amount</span><strong>{initial?.amount==null?'Not recorded':money(initial.amount)}</strong><Badge>{label(initial?.payment_status||'Not recorded')}</Badge></div><section><h3>Payment Activity</h3><p className={s.helperText}>Payment processing is not enabled for this test submission.</p></section></div>}
   {tab==='activity'&&!workflow&&<div className={s.detailContent}><h3>Application Activity</h3><div className={s.activity}><div><span className={s.activityDot}/><strong>Application submitted</strong><small>{date(record.createdAt)}</small></div></div><section><h3>Email Delivery</h3><dl className={s.detailGrid}><div><dt>Confirmation email</dt><dd>{label(record.email.state)}</dd></div><div><dt>Recipient</dt><dd>{record.email.recipient}</dd></div></dl></section></div>}
   {workflow&&['overview','documents','payment','activity'].includes(tab)&&<FormalOperations reloadAmount={reloadWorkflow} record={workflow} tab={tab} onSaved={async()=>{await load();await onSaved?.();}}/>}
  </>}
  <div className={s.drawerFooter}><button className={s.textButton} disabled={busy} onClick={async()=>{setBusy(true);setError('');try{if(tab==='documents'&&workflow)await request('/api/evaluation/applications/'+id+'/admin/documents',{});await load();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}}><RotateCcw size={14}/>Refresh</button><button className={s.textButton} onClick={onClose}>Back to list<ArrowRight size={15}/></button></div>
 </WorkspaceDialog>;
}
