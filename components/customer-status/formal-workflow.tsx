'use client';
import {FileDown,Upload} from 'lucide-react';
import type {Locale} from '@/i18n/routing';
import type {CustomerStatus} from '@/lib/customer-status/model';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { sectionsCopy } from '@/lib/customer-status/sections-copy';
import { StatusSection } from './status-section';
import s from './status.module.css';

const copy={
 en:{request:'Message from your office',report:'Your Evaluation Report',download:'Download PDF report',waiting:'Your report will appear here after our team completes and publishes it.'},
 zh:{request:'办公室留言',report:'您的评估报告',download:'下载 PDF 报告',waiting:'工作人员完成并发布后，您可以在这里下载报告。'},
 es:{request:'Mensaje de su oficina',report:'Su informe de evaluación',download:'Descargar informe PDF',waiting:'Su informe aparecerá aquí cuando nuestro equipo lo complete y publique.'},
};
type WorkflowProps = {record:CustomerStatus; locale:Locale; part:'message'|'report'};

export function FormalWorkflow({record,locale,part}:WorkflowProps) {
 const t=copy[locale],w=record.workflow;
 if(!w)return null;
 if (part === 'message') {
  if (record.status !== 'needs_information') return null;
  const canUpload = !!record.localTest || (record.documents?.state === 'ready' && record.documents.canUpload);
  if (!w.message && !canUpload) return null;
  return <div className={s.officeRequest} data-status-glass="">
   {w.message && <><h3>{t.request}</h3><p>{w.message}</p></>}
   {canUpload && <GlassButton asChild size="lg" material="tinted" className={s.primaryGlass} icon={<Upload />} iconPosition="start">
    <a href="#status-upload">{sectionsCopy[locale].upload}</a>
   </GlassButton>}
  </div>;
 }
 return <StatusSection><div className={s.sectionHeading}><FileDown size={24}/><h2>{t.report}</h2></div>{w.report?<><p>{w.report.name}</p>{!w.readOnly && <a className={s.portal} href={`/api/evaluation/applications/${record.id}/files/${w.report.id}`}>{t.download}</a>}</>:<p>{t.waiting}</p>}</StatusSection>;
}
