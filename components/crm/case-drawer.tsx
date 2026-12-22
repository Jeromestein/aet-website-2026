'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, FileText, Mail } from 'lucide-react';
import {
  caseApi,
  fileUrl,
  label,
  money,
  evalueeName,
  type CaseReference,
  type WorkspaceRow,
  type Education,
  type WorkspaceFile,
} from '@/lib/crm/contracts';
import { Badge, WorkspaceDialog, request, errorMessage, WorkspaceError } from './ui';
import { FormalReviewForms, InternalNotesForm } from './review-forms';
import { ConfirmQuoteForm } from './confirm-quote-form';
import { FormalPaymentSummary } from './formal-payment-summary';
import { SupportingDocuments } from './supporting-document-row';
import AnalysisHistory from './analysis-history';
import {
  ActivityHistory,
  ApplicantNotes,
  CaseOverview,
  EducationHistory,
  PaymentActivity,
  RefreshAction,
} from './record-details';
import { FeeBreakdown, ServiceDetails } from './service-details';
import { ReviewFields, ReviewSection } from '@/components/application/review-parts';
import { CompactAction } from '@/components/ui/compact-action';
import { countryName } from '@/lib/crm/detail-presentation';
import { serviceBadgeLabel } from '@/lib/crm/service-badge';
import { resultPath } from '@/lib/preeval/domain';
import { CaseDetailHeader } from './case-detail-header';
import CaseDrawerSkeleton from './case-drawer-skeleton';
import s from './crm.module.css';

export default function CaseDrawer({
  target,
  initial,
  initialTab = 'overview',
  cloudPreview,
  onClose,
  onSaved,
}: {
  target: CaseReference | null;
  initial?: WorkspaceRow;
  initialTab?: string;
  cloudPreview: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [record, setRecord] = useState<any>(null),
    [tab, setTab] = useState(initialTab),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [link, setLink] = useState('');
  const [requestInfo, setRequestInfo] = useState(false);
  function navigate(section: string) {
    setRequestInfo(false);
    setTab(section);
  }
  const lock = useRef(false);
  const formal = target?.kind === 'formal';
  const base = target ? caseApi(target) : '';
  async function load(signal?: AbortSignal) {
    const value = await request(base + (formal ? '/admin' : ''), undefined, signal);
    setRecord(value);
    return value;
  }
  useEffect(() => {
    if (!target) return;
    const controller = new AbortController();
    setRecord(null);
    setError('');
    setLink('');
    setNotice('');
    setRequestInfo(false);
    setTab(initialTab);
    load(controller.signal).catch((e) => {
      if (e.name !== 'AbortError') setError(errorMessage(e));
    });
    return () => controller.abort();
  }, [base, initialTab]); // A new application never retains another application's details.
  async function run(action: () => Promise<unknown>, successMessage = 'Saved.') {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      await load();
      onSaved();
      setNotice(successMessage);
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof WorkspaceError && [401, 403, 404].includes(e.status)) setRecord(null);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const act = (body: Record<string, unknown>, endpoint = 'staff', successMessage = 'Saved.') =>
    run(
      async () => {
        await request(base + '/' + endpoint, {
          ...body,
          ...(formal && endpoint === 'staff' ? { version: record.version } : {}),
        });
        if (body.action === 'status') setRequestInfo(false);
      },
      successMessage,
    );
  function saveResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void act({ action: 'result', result: { result: values.get('result'), reasoning: values.get('reasoning') } });
  }
  const name = record
    ? formal
      ? evalueeName({ pronouns: record.data.evaluee.title, ...record.data.evaluee })
      : evalueeName({
          pronouns: record.pronouns,
          first: record.first_name,
          middle: record.middle_name,
          last: record.last_name,
        })
    : initial?.name || 'Application';
  const office = record ? (formal ? record.data.client.office : record.office) : initial?.office || null;
  const service = serviceBadgeLabel(formal ? (record?.data?.services ?? initial?.service) : 'Pre-Evaluation');
  const email = record ? (formal ? record.data.client.email : record.email) : '';
  const educations: Education[] = record
    ? formal
      ? record.data.educations
      : [
          {
            degree: record.education.degree_obtained,
            school: record.education.school_name,
            country: record.education.country_of_study,
            start: record.education.start_date,
            end: record.education.end_date,
          },
        ]
    : [];
  const files: WorkspaceFile[] = record
    ? (record.files || [])
        .filter((f: any) => !f.state || f.state === 'ready')
        .map((f: any) => (f.kind ? f : { ...f, kind: 'document' }))
    : [];
  const amount = record ? (formal ? record.total : record.checkout_cents) : null;
  const canVerifyPayment = formal ? !cloudPreview : record?.payment_verification_enabled === true;
  const client = formal ? record?.data.client : undefined;
  const address =
    client &&
    [
      client.street,
      client.street2,
      client.city,
      [client.region, client.postal].filter(Boolean).join(' '),
      client.country && countryName(client.country),
    ]
      .filter(Boolean)
      .join(', ');
  const download = (file: WorkspaceFile) => (
    <>
      {cloudPreview && formal ? (
        <span className={s.helperText}>Transfer paused</span>
      ) : (
        <a className={s.smallButton} href={fileUrl(target!, file)}>
          Download
        </a>
      )}
    </>
  );
  return (
    <WorkspaceDialog
      open={!!target}
      onClose={onClose}
      title={name + ' application details'}
      drawer
      headerActions={
        record && (
          <RefreshAction
            busy={busy}
            onRefresh={() =>
              run(async () => {
                if (tab === 'documents' && formal && !cloudPreview) await request(base + '/admin/documents', {});
              }, 'Refreshed.')
            }
          />
        )
      }
    >
      {error && (
        <p role="alert" className={s.formError}>
          {error}
        </p>
      )}
      {!record && !error && <CaseDrawerSkeleton />}
      {!record && error && (
        <div className={s.empty}>
          <p>Application unavailable.</p>
          <button className={s.secondaryButton} onClick={() => run(async () => {})}>
            Try again
          </button>
        </div>
      )}
      {record && (
        <>
          <CaseDetailHeader
            id={record.id}
            name={name}
            office={office}
            service={service}
            statusRow={formal && !busy ? { kind: 'formal', updated_at: record.updated_at, files } : undefined}
            onStatusSaved={() => {
              void load().catch((e) => setError(errorMessage(e)));
            }}
            status={record.status}
            paymentStatus={record.payment_status}
            statusHref={resultPath(record.locale || 'en', record.id)}
            tab={tab}
            onTab={navigate}
          />
          {notice && (
            <p role="status" className={s.helperText}>
              {notice}
            </p>
          )}
          <fieldset className={s.liveFieldset} disabled={busy}>
            {tab === 'overview' && (
              <div className={s.detailContent}>
                <CaseOverview
                  name={name}
                  client={formal ? client.name : record.contact_name}
                  email={email}
                  phone={formal ? client.phone : record.phone}
                  fax={client?.fax}
                  address={address}
                  country={!formal ? record.country : undefined}
                  office={office}
                  created={record.created_at}
                  updated={record.updated_at}
                />
                {!formal && (
                  <ReviewSection title="Assessment Status">
                    <Badge>{record.requires_review ? 'Staff review required' : label(record.ai_status)}</Badge>
                    {record.requires_review ? <p className={s.helperText}>The assessment was inconclusive. Request documents or enter a verified equivalency.</p>
                      : record.ai_error && <p className={s.helperText}>{record.ai_error}</p>}
                    <button className={s.textButton} onClick={() => navigate('service')}>
                      View assessment
                    </button>
                  </ReviewSection>
                )}
                <ActivityHistory events={record.audit}>
                  {!formal && (
                    <section>
                      <h3>Email Delivery</h3>
                      {record.emails.map((mail: any) => (
                        <div className={s.detailPayment} key={mail.id}>
                          <div>
                            <strong>{label(mail.kind)}</strong>
                            <small>
                              {label(mail.state)} · {mail.attempts} attempts
                            </small>
                          </div>
                          {mail.state === 'failed' && (
                            <button
                              className={s.smallButton}
                              disabled={cloudPreview}
                              onClick={() => act({ action: 'retry_email', emailId: mail.id })}
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      ))}
                    </section>
                  )}
                </ActivityHistory>
              </div>
            )}
            {tab === 'education' && (
              <div className={s.detailContent}>
                <EducationHistory educations={educations} />
              </div>
            )}
            {tab === 'service' && (
              <div className={s.detailContent}>
                {formal ? (
                  <>
                    <ServiceDetails record={record} />
                    <FormalReviewForms requestInfo={requestInfo} record={record} onSave={act} />
                  </>
                ) : (
                  <>
                    <ReviewSection title="Service Details">
                      <ReviewFields
                        fields={[
                          ['Service', service],
                          ['Purpose', 'Preliminary degree equivalency'],
                        ]}
                      />
                    </ReviewSection>
                    <ApplicantNotes notes={record.customer_notes} />
                    {record.requires_review && <p className={s.helperText}>Staff review required. Request documents or enter a verified equivalency.</p>}
                    {record.customer_message && <ReviewSection title="Current request to applicant">
                      <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{record.customer_message}</p>
                    </ReviewSection>}
                    <details className={s.disclosure} open={requestInfo}>
                      <summary>
                        Message to Client
                        <ChevronDown size={17} aria-hidden />
                      </summary>
                      <form
                        className={s.form}
                        onSubmit={(event) => {
                          event.preventDefault();
                          const message = String(new FormData(event.currentTarget).get('message'));
                          void act({ action: 'information', message });
                        }}
                      >
                        <label>
                          Message to applicant
                          <textarea
                            autoFocus={requestInfo}
                            name="message"
                            required
                            minLength={3}
                            maxLength={2000}
                            rows={5}
                          />
                        </label>
                        <p className={s.helperText}>
                          Requesting information clears the current result and changes the status to Needs
                          information.
                          {cloudPreview
                            ? ' Email delivery is paused in this preview.'
                            : ' A message will be queued for the applicant.'}
                        </p>
                        <div data-crm-glass-ui="">
                          <CompactAction type="submit" disabled={record.status === 'cancelled'}>
                            Save information request
                          </CompactAction>
                        </div>
                      </form>
                    </details>
                    <InternalNotesForm notes={record.notes} preEvaluation onSave={act} />
                    <section>
                      <h3>Preliminary Result</h3>
                      <form className={s.form} key={record.result_version} onSubmit={saveResult}>
                        <label>
                          U.S. equivalency
                          <input
                            name="result"
                            defaultValue={record.result?.result || ''}
                            required
                            minLength={3}
                            maxLength={200}
                          />
                        </label>
                        <label>
                          Assessment basis
                          <textarea
                            name="reasoning"
                            defaultValue={record.result?.reasoning || ''}
                            required
                            minLength={10}
                            maxLength={2500}
                            rows={6}
                          />
                        </label>
                        <p className={s.helperText}>
                          Paid applicants receive a completed preliminary result automatically. Corrections are
                          recorded in Activity History.
                        </p>
                        <div data-crm-glass-ui="">
                          <CompactAction
                            type="submit"
                            disabled={record.uploads_pending || record.status === 'cancelled'}
                          >
                            Save correction
                          </CompactAction>
                        </div>
                        <button
                          type="button"
                          className={s.textButton}
                          disabled={
                            record.uploads_pending ||
                            record.ai_status === 'running' ||
                            record.status === 'cancelled'
                          }
                          onClick={() => act({ action: 'retry_ai' })}
                        >
                          Regenerate assessment
                        </button>
                        {record.uploads_pending && (
                          <p className={s.helperText}>
                            Waiting for the applicant to finish and confirm document uploads.
                          </p>
                        )}
                      </form>
                    </section>
                    <AnalysisHistory runs={record.runs || []} />
                  </>
                )}
              </div>
            )}
            {tab === 'documents' && (
              <div className={s.detailContent}>
                <SupportingDocuments
                  key={record.updated_at}
                  application={target!}
                  files={files}
                  paused={cloudPreview && formal}
                  reload={load}
                />
                {formal && (
                  <section>
                    <h3>Report Delivery</h3>
                    <form
                      className={s.form}
                      onSubmit={(event) => {
                        event.preventDefault();
                        const body = new FormData(event.currentTarget);
                        run(() => request(base + '/reports', body));
                      }}
                    >
                      <label>
                        Final report PDF
                        <input name="file" type="file" accept="application/pdf" required disabled={cloudPreview} />
                      </label>
                      <div data-crm-glass-ui="">
                        <CompactAction type="submit" disabled={cloudPreview}>
                          Upload report draft
                        </CompactAction>
                      </div>
                    </form>
                    {files
                      .filter((f) => f.kind === 'report')
                      .map((f) => (
                        <div className={s.detailDocument} key={f.id}>
                          <FileText size={23} />
                          <div>
                            <strong>{f.name}</strong>
                            <Badge tone={record.released_file_id === f.id ? 'green' : 'neutral'}>
                              {record.released_file_id === f.id ? 'Released' : 'Draft'}
                            </Badge>
                          </div>
                          {record.released_file_id !== f.id && (
                            <button
                              className={s.smallButton}
                              onClick={() => act({ action: 'release', fileId: f.id })}
                            >
                              Release report
                            </button>
                          )}
                          {download(f)}
                        </div>
                      ))}
                    <p className={s.helperText}>
                      Release requires confirmed payment, supporting documents and a report matching the current
                      application.
                    </p>
                  </section>
                )}
                <div data-crm-glass-ui="">
                  <CompactAction
                    icon={<Mail />}
                    onClick={() => {
                      setRequestInfo(true);
                      setTab('service');
                    }}
                    disabled={record.status === 'cancelled'}
                  >
                    Request information
                  </CompactAction>
                </div>
              </div>
            )}
            {tab === 'payment' && (
              <div className={s.detailContent}>
                {formal ? (
                  <FormalPaymentSummary
                    key={record.id}
                    record={record}
                    reload={load}
                    onTransferSaved={async () => {
                      await load();
                      onSaved();
                    }}
                  />
                ) : (
                  <ReviewSection title="Recorded Payment">
                    <ReviewFields
                      fields={[
                        ['Payment status', label(record.payment_status)],
                        ['Application quote', money(amount)],
                      ]}
                    />
                  </ReviewSection>
                )}
                {formal && <FeeBreakdown record={record} />}
                {formal && <ConfirmQuoteForm key={record.version} record={record} onConfirm={act} />}
                <PaymentActivity
                  payments={record.payments}
                  disabled={!canVerifyPayment || ['reported', 'paid'].includes(record.zelle?.state)}
                  onVerify={() => act({}, 'reconcile', 'Payment status checked.')}
                >
                  {!formal ? (
                    <p className={s.helperText}>
                      {canVerifyPayment
                        ? 'Stripe test mode is enabled. Verify payment checks the latest payment status without creating a charge.'
                        : 'Payment verification is unavailable. Stripe test payments are disabled or not configured.'}
                    </p>
                  ) : (
                    cloudPreview && <p className={s.helperText}>Payment processing is paused in this preview.</p>
                  )}
                </PaymentActivity>
                <section>
                  <h3>Customer Access</h3>
                  <p className={s.helperText}>
                    {formal
                      ? 'Share this reusable application link only with the applicant. Anyone with the link can access this application.'
                      : 'The applicant can reopen their application with its existing Application ID.'}
                  </p>
                  <div data-crm-glass-ui="">
                    <CompactAction
                      onClick={() => {
                        if (!formal)
                          return setLink(location.origin + resultPath(record.locale || 'en', record.id));
                        void run(async () => {
                          const data = await request<{ url: string }>(base + '/access-link', {});
                          setLink(data.url);
                        });
                      }}
                    >
                      Show application link
                    </CompactAction>
                  </div>
                  {link && (
                    <label className={s.form}>
                      Private application link
                      <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
                    </label>
                  )}
                </section>
              </div>
            )}
          </fieldset>
        </>
      )}
    </WorkspaceDialog>
  );
}
