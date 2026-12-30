'use client';

import { useState } from 'react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { CompactAction } from '@/components/ui/compact-action';
import { date, evalueeName, label, money, purposeLabel, type WorkspaceRow } from '@/lib/crm/contracts';
import { drawerTabs, type DrawerSection, type HistoryContact, type HistoryDetails } from '@/lib/crm/history-section';
import { countryName, educationDetails } from '@/lib/crm/detail-presentation';
import { formatPaymentTime } from '@/lib/crm/paid-at';
import { serviceBadgeLabel } from '@/lib/crm/service-badge';
import { resultPath } from '@/lib/preeval/domain';
import { legacyAppOrigin } from '@/lib/site-origin';
import { useLegacyCaption } from './application-status';
import { CaseDocuments } from './documents';
import { SupportingDocumentRow } from './supporting-document-row';
import { PreEvaluationAssessment, PreEvaluationPayment } from './pre-evaluation-details';
import { CaseDetailHeader } from './case-detail-header';
import CaseDrawerSkeleton from './case-drawer-skeleton';
import { CasePaymentLink } from './payment-link';
import { caseQuote } from '@/lib/crm/payment-link';
import { FormalPaymentSummary } from './formal-payment-summary';
import { UploadedFileRow } from '@/components/documents/upload-panel';
import fileStyles from '@/components/documents/documents.module.css';
import { ReviewSection, ReviewFields } from '@/components/application/review-parts';
import { ActivityHistory, CaseOverview, EducationHistory, ServiceBreakdown } from './record-details';
import { WorkspaceDialog, errorMessage } from './ui';
import { useHistorySection, type HistorySource } from './use-history-section';
import s from './crm.module.css';

function Field({ name, value, wide }: { name: string; value?: string | null; wide?: boolean }) {
  return (
    <div className={wide ? s.historyWide : undefined}>
      <dt>{name}</dt>
      <dd>{value?.trim() ? value : 'Not recorded'}</dd>
    </div>
  );
}

function HistoryOverview({ row, contact }: { row: WorkspaceRow; contact?: HistoryContact }) {
  const imported = row.kind === 'external';
  const formal = row.kind === 'formal';
  const address =
    contact &&
    [
      contact.street_address,
      contact.street_address2,
      contact.city,
      [contact.region, contact.zip_code].filter(Boolean).join(' '),
      contact.country && countryName(contact.country),
    ]
      .filter(Boolean)
      .join(', ');
  const name =
    imported && contact
      ? evalueeName({ first: contact.first_name, middle: contact.middle_name, last: contact.last_name })
      : row.name;
  if (imported) return <>
    <ReviewSection title="Imported Order">
      <ReviewFields fields={[
        ['Name', name], ['Purpose', purposeLabel(contact?.purpose ?? row.purpose)],
        ['Order notes', contact?.notes, true],
      ]} empty="Not recorded" />
    </ReviewSection>
    <ReviewSection title="Order Information">
      <ReviewFields fields={[['Office', row.office || 'Unassigned'], ['Created at', date(row.created_at)], ['Updated at', date(row.updated_at)]]} />
    </ReviewSection>
  </>;
  return <CaseOverview name={name} client={formal ? contact?.name ?? null : contact?.name}
    email={contact?.email ?? row.email} phone={contact?.phone} fax={contact?.fax} address={address}
    country={row.kind === 'preeval' ? row.country : undefined} office={row.office} submitted={formal ? contact?.submitted_at ?? null : undefined}
    created={row.created_at} updated={row.updated_at}
    extra={row.kind === 'payment' ? [['Purpose', purposeLabel(contact?.purpose ?? row.purpose)]] : undefined} />;
}

function PaymentDetails({ row, payment }: { row: WorkspaceRow; payment?: HistoryDetails['payment'] }) {
  if (row.kind === 'formal' && !row.localCurrent)
    return (
      <>
        <FormalPaymentSummary
          legacy={row.paid_at === undefined && payment ? { ...row, paid_at: payment.paid_at } : row}
        />
        {payment && (
          <dl className={s.clientFields}>
            <Field name="Payment ID / Notes" value={payment.payment_id} wide />
          </dl>
        )}
      </>
    );
  return (
    <>
      <section>
        <h3>Recorded Payment</h3>
        <dl className={s.clientFields}>
          <Field name="Payment status" value={label(row.payment_status)} />
          <Field name="Due amount" value={row.amount === null ? null : money(row.amount)} />
          {(row.kind === 'external' || row.kind === 'payment') && payment && (
            <Field name="Paid at" value={payment.paid_at ? formatPaymentTime(payment.paid_at) : null} wide />
          )}
          {payment?.payment_id && <Field name="Payment ID / Notes" value={payment.payment_id} wide />}
        </dl>
      </section>
      {row.localCurrent && row.kind === 'formal' && !['completed','cancelled'].includes(row.status) &&
        ['pending','unpaid'].includes(row.payment_status) &&
        <CasePaymentLink quote={caseQuote({id:row.id,kind:'formal'},row.office,row.amount)} />}
      {!payment &&
        row.payments.map((p) => (
          <div className={s.detailPayment} key={p.id}>
            <span>
              {label(p.status)} · {date(p.created_at)}
            </span>
            <strong>{money(p.amount_cents)}</strong>
          </div>
        ))}
    </>
  );
}

type Props = HistorySource & { legacyStatusLinks?: boolean; initialTab: string; onClose: () => void; onRefresh: () => void };

function historyStatusHref(row: WorkspaceRow, legacyStatusLinks = false) {
  if (row.kind === 'formal' && row.localCurrent === undefined && legacyStatusLinks) {
    return legacyAppOrigin + resultPath('en', row.id);
  }
  // Only Local Live's staff lookup supports unmigrated pre-evaluations.
  if (row.kind === 'formal' ||
      (row.kind === 'preeval' && row.localCurrent !== undefined && row.status !== 'draft')) {
    return resultPath('en', row.id);
  }
}

export default function HistoryDrawer(props: Props) {
  const { initialTab, onClose, onRefresh, live } = props;
  const { kind } = live ?? props.row;
  const tabs = drawerTabs(kind);
  const [tab, setTab] = useState<DrawerSection>(() => tabs.find(name => name === initialTab) ?? 'overview');
  const { row, details, audit, assessment, loading, error, blocked, retry, blockDocuments } = useHistorySection(props, tab);
  const legacyCaption = useLegacyCaption();
  const preEvaluation = row?.kind === 'preeval' ? assessment ?? {
    status: row.status, payment_status: row.payment_status,
    results: details.service?.results ?? details.overview?.results,
  } : undefined;
  return (
    <WorkspaceDialog
      open
      onClose={onClose}
      title={blocked || !row ? 'Application details' : row.name + ' application details'}
      drawer
    >
      {blocked || (!row && error) ? (
        <div className={s.detailContent}>
          <p className={s.formError} role="alert">
            {errorMessage(error)}
          </p>
          <GlassButton onClick={blocked ? onRefresh : retry} pull={false}>
            {blocked ? 'Refresh workspace' : 'Try again'}
          </GlassButton>
        </div>
      ) : !row ? <CaseDrawerSkeleton /> : (
        <>
          <CaseDetailHeader
            id={row.id}
            name={row.name}
            office={row.office}
            service={kind === 'external' || kind === 'payment' ? row.service : serviceBadgeLabel(row.service)}
            status={row.status}
            paymentStatus={row.payment_status}
            statusRow={row.localCurrent ? undefined : row}
            caption={row.localCurrent ? 'Production application · Read only' : legacyCaption(row.kind)}
            statusHref={historyStatusHref(row, props.legacyStatusLinks)}
            copyStatusLink={kind === 'preeval'}
            tabs={tabs}
            tab={tab}
            onTab={(next) => setTab(next as DrawerSection)}
          />
          <div className={s.detailContent} aria-busy={loading}>
            {error && (
              <div role="alert" className={s.historyNotice}>
                <p>
                  {error.code === 'history_unavailable'
                    ? 'Only the list summary is available for this record.'
                    : 'Could not load the full details. Showing the list summary.'}
                </p>
                <CompactAction onClick={retry}>
                  Try again
                </CompactAction>
              </div>
            )}
            {row.localCurrent && kind === 'formal' && tab === 'documents' && <section>
              <h3>Supporting Documents <span className={s.sectionCount}>{row.files.length}</span></h3>
              <ul className={fileStyles.files}>
                {row.files.map(file => <UploadedFileRow key={file.id} name={file.name} size={file.bytes} uploadedAt={file.created_at} />)}
              </ul>
              {!row.files.length && <p>No supporting documents.</p>}
            </section>}
            {row.localCurrent && kind === 'preeval' && tab === 'documents' && (
              <section className={s.formalDocuments}>
                <h3>Supporting Documents <span className={s.sectionCount}>{row.files.length}</span></h3>
                {row.files.map(file => <SupportingDocumentRow
                  key={file.id}
                  file={file}
                  endpoint={file.previewable ? `/api/staff-records/preeval/${row.id}/documents?source=current&file=${file.id}` : undefined}
                  timestampLabel="Uploaded"
                />)}
                {!row.files.length && <p className={s.helperText}>No supporting documents uploaded.</p>}
              </section>
            )}
            {!row.localCurrent && (kind === 'formal' || kind === 'preeval') && (
              <CaseDocuments
                key={JSON.stringify([row.id, row.office, row.updated_at])}
                kind={kind}
                id={row.id}
                history={live ? undefined : row}
                active={tab === 'documents'}
                onBlocked={blockDocuments}
              />
            )}
            {loading && tab !== 'payment' && <CaseDrawerSkeleton fieldsOnly />}
            {tab === 'overview' && !loading && <>
              {preEvaluation && <PreEvaluationAssessment record={preEvaluation} onView={() => setTab('service')} />}
              <HistoryOverview row={row} contact={details.overview} />
              {audit && <ActivityHistory events={audit} />}
            </>}
            {tab === 'education' && !loading && (
              <EducationHistory educations={details.education?.educations.map(educationDetails) ?? row.educations} />
            )}
            {tab === 'service' &&
              !loading &&
              (preEvaluation ? (
                <>
                  <PreEvaluationAssessment record={preEvaluation} />
                  {row.purpose && !/^(degree-equivalency|preliminary degree equivalency)$/i.test(row.purpose) &&
                    <ReviewFields fields={[['Purpose', purposeLabel(row.purpose)]]} />}
                </>
              ) : details.service?.details ? (
                <ServiceBreakdown details={details.service.details} />
              ) : (
                <ReviewSection title="Service Details">
                  <ReviewFields fields={[['Service', row.service], ['Purpose', purposeLabel(details.service?.purpose ?? row.purpose)]]} />
                </ReviewSection>
              ))}
            {tab === 'payment' && (preEvaluation ? (
              <PreEvaluationPayment
                status={row.payment_status}
                total={row.amount}
                base={preEvaluation.base_cents}
                zelle={preEvaluation.zelle}
                payments={details.payment?.payments ?? row.payments}
              />
            ) : <PaymentDetails row={row} payment={details.payment} />)}
            {tab === 'payment' && loading && (
              <p role="status" className={s.helperText}>
                Loading payment details…
              </p>
            )}
          </div>
        </>
      )}
    </WorkspaceDialog>
  );
}
