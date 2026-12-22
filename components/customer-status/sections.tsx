"use client";
import {useTranslations} from 'next-intl';
import {UploadedFileRow, UploadedFilesPanel} from '@/components/documents/upload-panel';
import fileStyles from '@/components/documents/documents.module.css';
import {FileManager} from '@/components/documents/file-manager';
import {Upload,Files,CreditCard,ArrowRight,CheckCircle2} from 'lucide-react';
import type {Locale} from '@/i18n/routing';
import type {CustomerStatus} from '@/lib/customer-status/model';
import {sectionsCopy} from '@/lib/customer-status/sections-copy';
import {statusCopy} from '@/lib/customer-status/copy';
import { GlassNotices } from '@/components/liquid-glass/glass-notices';
import { StatusSection } from './status-section';
import s from './status.module.css';
import { FormalWorkflow } from './formal-workflow';
import { SavedServiceDetails, ConfirmationEmail } from './saved-details';
import { ApplicationReviewTemplate } from '@/components/application/review-template';
import { FeeTotal } from '@/components/application/review-fees';
import { DeliveryReview } from '@/components/application/report-delivery';
import { applicationCopy } from '@/lib/application/copy';
import { countryLabel } from '@/lib/legacy-application/countries';
export function StatusSections({record,locale,serviceLabel,expired,onRefreshPayment}:{record:CustomerStatus;locale:Locale;serviceLabel?:string;expired:boolean;onRefreshPayment:()=>Promise<void>}) {
 const t=sectionsCopy[locale];
 const documents=useTranslations('documents');
 const portal = record.portalUrl;
 const readOnlyLive = record.source === 'live' && record.workflow?.readOnly;
 const DocumentsIcon = readOnlyLive ? Files : Upload;
 const documentsTitle = readOnlyLive
   ? {en:'Supporting documents',zh:'申请材料',es:'Documentos de respaldo'}[locale] : t.upload;
 const copy = statusCopy[locale];
 const canContinue = !expired && ['submitted', 'processing'].includes(record.status) &&
   ['pending', 'unpaid', 'failed'].includes(record.payment);
 const currency = new Intl.NumberFormat(locale, {style: 'currency', currency: 'USD'});
 const money = record.amount === null ? t.unknown : currency.format(record.amount / 100);
 const paymentLabel = copy.payments[record.payment as keyof typeof copy.payments] || copy.unknown;
 const c = applicationCopy[locale];
 const missing = {en:'Not provided',zh:'未提供',es:'No proporcionado'}[locale];
 const emptyEducation = {en:'No education information provided.',zh:'未提供教育信息。',es:'No se proporcionó información académica.'}[locale];
 const purposeLabels: Record<string, string> = { other: c.purposeOther, education: c.purposeEducation, employment: c.purposeEmployment, uscis: c.purposeUscis };
 const pronounLabels: Record<string, string> = { mr: c.pronounsMr, ms: c.pronounsMs, mx: c.pronounsMx };
 const { client, evaluee } = record;
 const legacyContact: [string, string][] = [
   [t.clientFields[1], countryLabel(client.country.toUpperCase(), locale)], [t.clientFields[2], client.street],
   [t.clientFields[3], client.city], [t.clientFields[5], client.fax],
 ];
 return <>
  {record.workflow?.report && <FormalWorkflow record={record} locale={locale} part="report"/>}
  <StatusSection aria-labelledby="documents-heading">
   <div className={s.sectionHeading}><DocumentsIcon size={24}/><h2 id="documents-heading">{documentsTitle}{record.office&&<> · {record.office}</>}</h2></div>
   {!readOnlyLive && <p>{t.intro}</p>}
   <div className={s.requirements}><strong>{t.requirements}</strong><ul><li>{t.degrees}</li><li>{t.translations}</li></ul></div>
   <div data-status-glass="" className={s.requirementsDisclosure}>
    <GlassNotices items={[{ value: 'official-records', label: t.requirementsLabel, title: t.licensure, body: t.licensureNote, closeLabel: t.closeRequirements }]} />
   </div>
   {record.documents?.state==='ready'
    ? <FileManager embedded uploadPanelId="status-upload" key={record.documents.token} token={record.documents.token} canUpload={record.documents.canUpload}/>
    : record.documents?.state === 'indexed'
    ? <UploadedFilesPanel disabled={false} onRefresh={() => location.reload()}>
       {record.documents.files.length ? <ul className={fileStyles.files}>{record.documents.files.map(file =>
         <UploadedFileRow key={file.id} name={file.name} size={file.size} uploadedAt={file.uploadedAt}/>)}</ul>
         : <p>{documents('empty')}</p>}
      </UploadedFilesPanel>
    : <><p className={s.sectionNotice} role="status">{documents('errors.unavailable')}</p>
       {portal && <a className={s.portal} href={portal} target="_blank" rel="noreferrer">{t.refresh}<ArrowRight size={17}/></a>}</>}

  </StatusSection>
  {record.workflow ? <FormalWorkflow record={record} locale={locale} part="payment" onRefreshPayment={onRefreshPayment}/> :
   <StatusSection aria-labelledby="payment-heading">
    <div className={s.sectionHeading}><CreditCard size={24}/><h2 id="payment-heading">{t.payment}</h2></div>
    {record.payment === 'paid'
      ? <div className={s.paidState}><CheckCircle2 size={26}/><div><strong>{t.paid}</strong><p>{t.paidNote}</p></div></div>
      : <>
        <div className={s.amountRow}><span>{copy.payment}</span><strong>{expired ? copy.payments.expired : paymentLabel}</strong></div>
        {record.amount !== null && <div className={s.amountRow}><span>{t.total}</span><strong>{money}</strong></div>}
        {expired && <p>{copy.expired}</p>}
        {canContinue && !portal && <p>{t.soon}</p>}
        {canContinue && portal && <>
          {record.amount === null && <p>{t.pendingQuote}</p>}
          <a className={s.portal} href={portal} target="_blank" rel="noreferrer">{t.portal}<ArrowRight size={17}/></a>
        </>}
      </>}
   </StatusSection>}
  {!record.workflow?.report && <FormalWorkflow record={record} locale={locale} part="report"/>}
  {record.email&&<ConfirmationEmail readOnly={record.workflow?.readOnly} key={record.id+record.email.state} id={record.id} email={record.email} locale={locale}/>}
  <ApplicationReviewTemplate locale={locale}
    contact={{ name: client.name, email: client.email, phone: client.phone, office: record.office }}
    extraContact={legacyContact.filter(([, value]) => value)}
    service={[
      [c.serviceLabel, serviceLabel || record.services || c.evaluation],
      [c.pronouns, pronounLabels[evaluee.pronouns] || evaluee.pronouns],
      [c.personHeading, [evaluee.first, evaluee.middle, evaluee.last].filter(Boolean).join(' ')],
      [c.dateOfBirth, evaluee.birth], [c.purpose, purposeLabels[client.purpose.replace(/^evaluation-/, '')] || client.purpose],
    ]}
    education={record.educations} emptyEducation={emptyEducation} notes={client.notes}
    delivery={record.details?.delivery
      ? <DeliveryReview locale={locale} value={record.details.delivery} email={client.email || missing} />
      : <p>{t.delivery} · {missing}</p>}
    fees={<>
      {record.details?.quote ? <SavedServiceDetails record={record} locale={locale} />
        : <FeeTotal label={t.total} amount={money} />}
      {!record.workflow?.confirmedQuote && record.payment !== 'paid' && (!portal || record.amount === null) && <p>{t.quote}</p>}
    </>}
  />
 </>;
}
