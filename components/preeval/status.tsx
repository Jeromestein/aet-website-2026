'use client';

import type { ReactNode } from 'react';
import { ArrowRight, BookOpen, Files, GraduationCap, RotateCw, Upload } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { applicationCopy } from '@/lib/application/copy';
import { statusCopy } from '@/lib/customer-status/copy';
import { OrderPayment, waitingForOffice } from '@/components/customer-status/order-payment';
import type { ZelleSummary } from '@/lib/customer-status/payment';
import type { LocalPreEvaluationStatus } from '@/lib/customer-status/model';
import { countryLabel } from '@/lib/legacy-application/countries';
import { copy, stateLabel } from '@/lib/preeval/copy';
import { pathFor } from '@/lib/preeval/domain';
import { AssessmentResult, type Assessment as Result } from './assessment-result';
import { ApplicationReviewTemplate } from '@/components/application/review-template';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import {
  LocalTestNotice, OfficeRequest, ReadOnlyNotice, StatusFacts, StatusLayout, StatusSection, StatusSummary, statusDate,
} from '@/components/customer-status/status-section';
import s from '@/components/customer-status/status.module.css';
import styles from './status.module.css';

export type PreEvaluationRecord = {
  historical?: boolean;
  id: string;
  status: string;
  ai_status: string;
  payment_status: string;
  created_at?: string;
  uploads_pending?: boolean;
  can_skip_documents?: boolean;
  requires_review?: boolean;
  can_checkout?: boolean;
  zelle?: ZelleSummary;
  document_issue?: boolean;
  customer_message?: string | null;
  result?: Result | null;
  previous_result?: Result | null;
  base_cents: number;
  checkout_cents?: number;
  contact_name?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  pronouns?: string;
  date_of_birth?: string;
  country?: string;
  email: string;
  phone?: string;
  office?: string;
  education?: {
    degree_obtained: string; school_name: string; country_of_study: string;
    start_date: string; end_date: string;
  } | null;
  customer_notes?: string;
};

const instructions = {
  en: {
    waived: 'Waived',
    ready: 'Result ready',
    localDocuments: ['Test an upload', 'Files stay on this computer for up to an hour and do not trigger a new assessment.'],
    localPayment: ['Test a payment', 'Try Stripe checkout or simulate a Zelle transfer. Neither option unlocks the result.'],
    transfer: ['Wait for confirmation', 'Your result will appear after the office confirms your Zelle payment. Do not pay again.'],
    documents: ['Check your education', 'You can add a diploma or degree certificate. If AET asks for a specific document, upload it here.'],
    assessment: ['Follow your assessment', 'This page updates automatically. You can return using your confirmation email.'],
    payment: ['View your result', 'When the assessment is ready, pay online to see your U.S. equivalency and the reasons for it.'],
    methods: ['View your result', 'Stripe payments unlock your result automatically. For Zelle, report the transfer and wait for your office to confirm receipt.'],
    result: ['Review your equivalency', 'Check which degree and institution the result covers.'],
    formal: ['Need an official report?', 'Choose Credential Evaluation to start a separate application for a formal report.'],
    contact: ['Get help', 'Include your application ID when you contact AET.'],
  },
  zh: {
    waived: '已免收',
    ready: '结果已就绪',
    localDocuments: ['测试文件上传', '测试文件仅在本机保留一小时，可随时清除，不会触发重新评估。'],
    localPayment: ['测试付款', '可以测试 Stripe 结账或模拟 Zelle 转账，两种操作都不会解锁正式结果。'],
    transfer: ['等待到账确认', '办公室确认 Zelle 到账后即可查看结果，请勿重复付款。'],
    documents: ['核对学历信息', '您可以上传毕业证或学位证。如果 AET 要求补件，请按留言上传。'],
    assessment: ['查看评估进度', '本页会自动更新。您也可以通过确认邮件中的链接随时返回。'],
    payment: ['查看预评估结果', '评估完成后，在线付款即可查看美国对应学历及评估依据。'],
    methods: ['查看预评估结果', 'Stripe 付款成功后自动解锁。使用 Zelle 转账后，请在本页登记，办公室确认到账后即可查看结果。'],
    result: ['核对评估结果', '请确认预评估结果所对应的学校和学位。'],
    formal: ['需要正式报告？', '您可以在下方申请正式学历评估。'],
    contact: ['联系 AET', '请在联系时提供您的申请编号。'],
  },
  es: {
    waived: 'Exento',
    ready: 'Resultado listo',
    localDocuments: ['Probar la carga', 'Los archivos se guardan en este equipo hasta una hora y no generan otra evaluación.'],
    localPayment: ['Probar el pago', 'Pruebe Stripe o simule una transferencia Zelle. Ninguna prueba desbloquea el resultado.'],
    transfer: ['Espere la confirmación', 'Verá el resultado cuando la oficina confirme el pago por Zelle. No vuelva a pagar.'],
    documents: ['Revise sus estudios', 'Puede adjuntar su título o diploma. Si AET solicita un documento, súbalo aquí.'],
    assessment: ['Siga su evaluación', 'Esta página se actualiza automáticamente. Puede volver desde el correo de confirmación.'],
    payment: ['Consulte su resultado', 'Cuando esté listo, pague en línea para ver la equivalencia en EE. UU. y su fundamento.'],
    methods: ['Consulte su resultado', 'El pago por Stripe desbloquea el resultado automáticamente. Si usa Zelle, registre la transferencia y espere la confirmación de la oficina.'],
    result: ['Revise la equivalencia', 'Compruebe a qué título e institución corresponde el resultado.'],
    formal: ['¿Necesita un informe oficial?', 'Inicie una solicitud de evaluación formal de credenciales para obtener un informe oficial.'],
    contact: ['Contacte con AET', 'Indique su ID de solicitud al contactar con AET.'],
  },
} as const;

export function ContinueWithoutDocuments({ locale, disabled, onClick }: {
  locale: Locale; disabled: boolean; onClick: () => void;
}) {
  return <GlassButton type="button" size="lg" className={styles.skip} disabled={disabled} onClick={onClick}>
    {copy(locale).skipDocuments}
  </GlassButton>;
}

type Props = {
  app: PreEvaluationRecord;
  locale: Locale;
  readOnly: boolean;
  local?: LocalPreEvaluationStatus;
  busy: string;
  cancelledCheckout: boolean;
  error: string;
  onRefreshPayment?: () => Promise<void>;
  onAction: (action: 'retry-ai' | 'checkout' | 'cancel') => void;
  showCancel: boolean;
  children: ReactNode;
};

export function PreEvaluationStatus({
  app, locale, readOnly, local, busy, cancelledCheckout, error, onAction, onRefreshPayment, showCancel, children,
}: Props) {
  const t = copy(locale);
  const c = applicationCopy[locale];
  const status = statusCopy[locale];
  const guide = instructions[locale];
  const inactive = app.status === 'cancelled' || ['refunded', 'partially_refunded'].includes(app.payment_status);
  const review = !inactive && app.requires_review;
  const requested = !inactive && !review && app.status === 'needs_information';
  const paid = ['paid', 'waived'].includes(app.payment_status);
  const testPayment = local?.localTest.payment;
  const reported = !inactive && !paid && app.zelle?.state === 'reported';
  const checkout = !reported && !inactive && !requested && !review && !paid &&
    (local ? !!testPayment : !readOnly && app.can_checkout === true);
  const canUpload = !readOnly || !!local;
  const released = !inactive && !review && app.status === 'completed' && paid && app.result;
  const previous = !inactive && app.payment_status === 'paid' && !released && app.previous_result;
  const result = released || previous;
  const failed = !app.uploads_pending && app.ai_status === 'failed';
  const payment = reported ? waitingForOffice(locale) : app.payment_status === 'waived' ? guide.waived
    : status.payments[app.payment_status as keyof typeof status.payments] ?? status.unknown;

  function nextSteps() {
    if (released) return [guide.result, guide.formal];
    if (reported) return [guide.transfer, guide.contact];
    if (local) return checkout ? [guide.localPayment, guide.localDocuments] : [guide.localDocuments];
    if (inactive || readOnly) return [guide.contact];
    if (checkout) return [app.zelle ? guide.methods : guide.payment, guide.result];
    if (review || requested || paid) return [guide.documents, guide.assessment];
    return [guide.documents, guide.assessment, guide.payment];
  }

  function badge() {
    if (inactive) return app.status === 'cancelled' ? t.cancelled : payment;
    if (review) return t.reviewLabel;
    if (checkout) return guide.ready;
    if (!requested && !released && ['queued', 'running', 'failed'].includes(app.ai_status))
      return stateLabel(locale, app.ai_status);
    return stateLabel(locale, app.status);
  }

  function progress() {
    if (app.status === 'cancelled') return t.application_cancelled;
    if (inactive) return t.refundNotice;
    if (review) return t.reviewHint;
    if (app.historical && paid && app.status === 'completed' && !released) return {
      en: 'Please check your original result email. If you need another copy, contact AET with your application ID.',
      zh: '请查看原预评估结果邮件。如需补发，请提供申请编号并联系 AET。',
      es: 'Consulte el correo original con su resultado. Si necesita otra copia, contacte a AET con su número de solicitud.',
    }[locale];
    if (requested || released || checkout || reported || readOnly) return null;
    if (app.can_skip_documents) return t.analysisChoice;
    if (app.uploads_pending) return t.analysisUploads;
    if (failed) return app.document_issue ? t.analysisDocuments : t.analysisFailed;
    if (app.ai_status === 'running') return t.analysisRunning;
    if (app.ai_status === 'completed') return t.waiting;
    return t.analysisQueued;
  }

  const message = progress();
  const name = [app.first_name, app.middle_name, app.last_name].filter(Boolean).join(' ');
  const offices: Record<string, string> = { miami: c.miami, la: c.la, sf: c.sf, boston: c.boston };
  const pronouns: Record<string, string> = { mr: c.pronounsMr, ms: c.pronounsMs, mx: c.pronounsMx };
  const education = app.education;

  return <StatusLayout locale={locale} steps={nextSteps()}>
    <StatusSummary title={t.resultTitle} status={inactive ? 'inactive' : review ? 'reviewing' : app.status}
      label={badge()}
      notice={local ? <LocalTestNotice locale={locale} source={local.source} /> : app.historical
        ? <p className={s.sectionNotice}>{{en:'Previous application · Read only',zh:'历史申请 · 仅供查看',es:'Solicitud anterior · Solo lectura'}[locale]}</p>
        : readOnly && <ReadOnlyNotice locale={locale} />}>
      {requested && <OfficeRequest title={t.requestHeading} message={app.customer_message || t.requestHint}
        uploadLabel={t.upload} href={canUpload ? '#documents' : undefined} />}
      <StatusFacts locale={locale} paid={paid} payment={payment} hasPaymentSection={checkout || reported}>
        {app.created_at && <div><dt>{status.submitted}</dt><dd>{statusDate(app.created_at, locale)}</dd></div>}
        <div className={styles.identifier}><dt>{t.id}</dt><dd dir="ltr">{app.id}</dd></div>
      </StatusFacts>
      {message && <p className={styles.progress}>{message}</p>}
      {!readOnly && !inactive && !requested && !review && failed &&
        <GlassButton size="lg" material="tinted" className={styles.primary} icon={<RotateCw aria-hidden="true" />}
          iconPosition="start" disabled={!!busy} onClick={() => onAction('retry-ai')}>{t.retryAnalysis}</GlassButton>}
      {cancelledCheckout && checkout && <p className={styles.progress}>{t.cancelledCheckout}</p>}
      {error && !checkout && <p role="alert" className={s.error}>{error}</p>}
    </StatusSummary>

    {(checkout || reported) && <OrderPayment
      key={[app.id,reported,app.base_cents,app.checkout_cents,app.office,app.zelle?.memo,testPayment?.stripe].join(':')}
      locale={locale} onRefreshPayment={onRefreshPayment}
      record={{kind:'pre-evaluation',id:app.id,status:app.status,payment:app.payment_status,
        office:app.office ?? null,amount:app.base_cents,total:testPayment?.total ?? app.checkout_cents,
        local,zelle:app.zelle,label:c.preeval,checkoutLabel:busy === 'checkout' ? t.loading : t.pay,
        localCheckoutError:t.localCheckoutError,canPay:checkout,busy:!!busy,onCheckout:() => onAction('checkout')}}>
      {education && <p>{[education.degree_obtained, education.school_name].filter(Boolean).join(' · ')}</p>}
      {!local && checkout && <p>{t.analysisComplete}</p>}
      {error && checkout && <p role="alert" className={s.error}>{error}</p>}
    </OrderPayment>}

    {result && <StatusSection aria-labelledby="equivalency-heading">
      <div className={s.sectionHeading}>
        <GraduationCap aria-hidden="true" />
        <h2 id="equivalency-heading">{previous ? t.previousHeading : t.result}</h2>
      </div>
      {education && <p>{[education.degree_obtained, education.school_name].filter(Boolean).join(' · ')}</p>}
      <div className={styles.result}>
        {previous && <p>{t.previousHint}</p>}
        <AssessmentResult result={result} basisLabel={t.reasoning} />
        <p className={styles.disclaimer}>{t.note}</p>
        <div className={styles.actions}>
          <GlassButton asChild size="lg" material="tinted" className={styles.primary} icon={<ArrowRight aria-hidden="true" />}>
            <a href={pathFor(locale, '/application') + '?service=evaluation'}>{t.formal}</a>
          </GlassButton>
          <GlassButton asChild size="lg" material="tinted" className={styles.secondary}
            icon={<BookOpen aria-hidden="true" />} iconPosition="start">
            <a href={pathFor(locale, '/evaluation')}>{t.learnAboutEvaluation}</a>
          </GlassButton>
        </div>
      </div>
    </StatusSection>}

    <StatusSection id="documents" aria-labelledby="documents-heading" style={{ scrollMarginTop: 110 }}>
      <div className={s.sectionHeading}>
        {!canUpload || app.status === 'cancelled' ? <Files aria-hidden="true" /> : <Upload aria-hidden="true" />}
        <h2 id="documents-heading">{locale === 'en' ? 'Supporting Documents' : t.documents}</h2>
      </div>
      {!readOnly && !requested && !inactive && !app.can_skip_documents && <p>{t.uploadHint}</p>}
      {children}
    </StatusSection>

    <ApplicationReviewTemplate locale={locale}
      contact={{ name: app.contact_name, email: app.email, phone: app.phone, office: app.office && (offices[app.office] || app.office) }}
      service={[
        [c.serviceLabel, c.preeval], [c.pronouns, app.pronouns && (pronouns[app.pronouns] || app.pronouns)], [c.personHeading, name],
        [c.dateOfBirth, app.date_of_birth], [t.country, countryLabel(app.country || '', locale)],
      ]}
      education={education ? [{
        school: education.school_name, degree: education.degree_obtained, country: education.country_of_study || '',
        start: education.start_date, end: education.end_date,
      }] : []}
      notes={app.customer_notes}
    />
    {!result && <StatusSection><p className={styles.disclaimer}>{t.note}</p></StatusSection>}
    {!readOnly && showCancel && !paid && !inactive && !reported &&
      <div><button className={s.backButton} type="button" disabled={!!busy}
        onClick={() => { if (confirm(t.cancelPrompt)) onAction('cancel'); }}>{t.cancel}</button></div>}
  </StatusLayout>;
}
