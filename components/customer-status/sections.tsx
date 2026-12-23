"use client";
import {useTranslations} from 'next-intl';
import {UploadedFileRow, UploadedFilesPanel} from '@/components/documents/upload-panel';
import fileStyles from '@/components/documents/documents.module.css';
import {FileManager} from '@/components/documents/file-manager';
import { DocumentChecklist } from '@/components/document-requirements/checklist';
import {Upload,Files,ArrowRight} from 'lucide-react';
import type {Locale} from '@/i18n/routing';
import type {CustomerStatus} from '@/lib/customer-status/model';
import {sectionsCopy} from '@/lib/customer-status/sections-copy';
import { OrderPayment } from './order-payment';
import { GlassNotices } from '@/components/liquid-glass/glass-notices';
import { StatusSection } from './status-section';
import { UploadReceipt, UploadLater } from './upload-receipt';
import s from './status.module.css';
import { FormalWorkflow } from './formal-workflow';
import { SavedServiceDetails, ConfirmationEmail } from './saved-details';
import { ApplicationReviewTemplate } from '@/components/application/review-template';
import { FeeTotal } from '@/components/application/review-fees';
import { DeliveryReview } from '@/components/application/report-delivery';
import { applicationCopy } from '@/lib/application/copy';
import { evaluationPurposeLabel } from '@/lib/application/purpose';
import { countryLabel } from '@/lib/legacy-application/countries';
export function StatusSections({record,locale,serviceLabel,expired,now=Date.now(),returnCheck,onRefreshPayment,uploadArrival=false}:{record:CustomerStatus;locale:Locale;serviceLabel?:string;expired:boolean;now?:number;returnCheck?:'idle'|'checking'|'error';onRefreshPayment:()=>Promise<void>;uploadArrival?:boolean}) {
 const t=sectionsCopy[locale];
 const documents=useTranslations('documents');
 const portal = record.portalUrl;
 const readOnlyLive = record.source === 'live' && record.workflow?.readOnly && !record.localTest;
 const justSubmitted = uploadArrival && record.source === 'preview' && !!record.email && record.status === 'submitted'
   && (!record.workflow?.readOnly || !!record.localTest);
 const uploadProps = justSubmitted ? {uploadLater: <UploadLater/>} : {uploadPanelId:'status-upload'};
 const DocumentsIcon = readOnlyLive ? Files : Upload;
 const documentsTitle = readOnlyLive
   ? {en:'Supporting documents',zh:'申请材料',es:'Documentos de respaldo'}[locale] : t.upload;
 const currency = new Intl.NumberFormat(locale, {style: 'currency', currency: 'USD'});
 const money = record.amount === null ? t.unknown : currency.format(record.amount / 100);
 const c = applicationCopy[locale];
 const missing = {en:'Not provided',zh:'未提供',es:'No proporcionado'}[locale];
 const emptyEducation = {en:'No education information provided.',zh:'未提供教育信息。',es:'No se proporcionó información académica.'}[locale];
 const pronounLabels: Record<string, string> = { mr: c.pronounsMr, ms: c.pronounsMs, mx: c.pronounsMx };
 const { client, evaluee } = record;
 const legacyContact: [string, string][] = [
   [t.clientFields[1], countryLabel(client.country.toUpperCase(), locale)], [t.clientFields[2], client.street],
   [t.clientFields[3], client.city], [t.clientFields[5], client.fax],
 ];
 return <>
  {record.workflow?.report && <FormalWorkflow record={record} locale={locale} part="report"/>}
  <StatusSection aria-labelledby="documents-heading" id={justSubmitted ? 'status-upload' : undefined} tabIndex={justSubmitted ? -1 : undefined}>
   {justSubmitted && <UploadReceipt id={record.id} />}
   <div className={s.sectionHeading}><DocumentsIcon size={24}/><h2 id="documents-heading">{documentsTitle}{record.office&&<> · {record.office}</>}</h2></div>
   <DocumentChecklist locale={locale} context="status" readOnly={readOnlyLive} uploadArrival={justSubmitted}
    request={record.details?.request} educations={record.educations} />
   <div data-status-glass="" className={s.requirementsDisclosure}>
    <GlassNotices items={[{ value: 'official-records', label: t.requirementsLabel, title: t.licensure, body: t.licensureNote, closeLabel: t.closeRequirements }]} />
   </div>
   {record.localTest
    ? <FileManager embedded {...uploadProps} local={record}/>
    : record.documents?.state==='ready'
    ? <FileManager embedded {...uploadProps} key={record.documents.token} token={record.documents.token} canUpload={record.documents.canUpload}/>
    : record.documents?.state === 'indexed'
    ? <UploadedFilesPanel disabled={false} onRefresh={() => location.reload()}>
       {record.documents.files.length ? <ul className={fileStyles.files}>{record.documents.files.map(file =>
         <UploadedFileRow key={file.id} name={file.name} size={file.size} uploadedAt={file.uploadedAt}/>)}</ul>
         : <p>{documents('empty')}</p>}
      </UploadedFilesPanel>
    : <><p className={s.sectionNotice} role="status">{documents('errors.unavailable')}</p>
       {justSubmitted && <UploadLater/>}
       {portal && <a className={s.portal} href={portal} target="_blank" rel="noreferrer">{t.refresh}<ArrowRight size={17}/></a>}</>}

  </StatusSection>
  {returnCheck && returnCheck !== 'idle' ? <StatusSection id="status-payment">
   <h2>{t.payment}</h2>
   {returnCheck === 'checking'
    ? <p role="status">{{en:'Checking payment…',zh:'正在核对付款…',es:'Verificando el pago…'}[locale]}</p>
    : <>
     <p className={s.error} role="alert">
      {{en:'Payment could not be confirmed. Refresh the payment status before paying again.',
        zh:'暂时无法确认到账，请先刷新付款状态，避免重复付款。',
        es:'No se pudo confirmar el pago. Actualice el estado antes de volver a pagar.'}[locale]}
     </p>
     <button className={s.portal} type="button" onClick={()=>void onRefreshPayment()}>
      {{en:'Refresh payment status',zh:'刷新付款状态',es:'Actualizar estado del pago'}[locale]}
     </button>
    </>}
  </StatusSection> :
   <OrderPayment record={record} locale={locale} expired={expired} now={now} onRefreshPayment={onRefreshPayment}
     key={[record.id,record.amount,record.office,record.legacyPayment,record.payment,record.status,record.localTest?.payment?.stripe,record.zelle?.state,record.zelle?.memo].join(':')}/>}
  {!record.workflow?.report && <FormalWorkflow record={record} locale={locale} part="report"/>}
  {record.email&&<ConfirmationEmail readOnly={record.workflow?.readOnly} key={record.id+record.email.state} id={record.id} email={record.email} locale={locale}/>}
  <ApplicationReviewTemplate locale={locale}
    contact={{ name: client.name, email: client.email, phone: client.phone, office: record.office }}
    extraContact={legacyContact.filter(([, value]) => value)}
    service={[
      [c.serviceLabel, serviceLabel || record.services || c.evaluation],
      [c.pronouns, pronounLabels[evaluee.pronouns] || evaluee.pronouns],
      [c.personHeading, [evaluee.first, evaluee.middle, evaluee.last].filter(Boolean).join(' ')],
      [c.dateOfBirth, evaluee.birth], [c.purpose, evaluationPurposeLabel(client.purpose, c)],
    ]}
    education={record.educations} emptyEducation={emptyEducation} notes={client.notes}
    delivery={record.details?.delivery
      ? <DeliveryReview locale={locale} value={record.details.delivery} email={client.email || missing} />
      : <p>{t.delivery} · {missing}</p>}
    fees={<>
      {record.details?.quote ? <SavedServiceDetails record={record} locale={locale} />
        : <FeeTotal label={t.total} amount={money} />}
      {!record.workflow?.confirmedQuote && !record.zelle && record.payment !== 'paid' && (!portal || record.amount === null) && <p>{t.quote}</p>}
    </>}
  />
 </>;
}
