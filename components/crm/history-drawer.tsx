'use client';

import { useState } from 'react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { CompactAction } from '@/components/ui/compact-action';
import { date, evalueeName, label, money, purposeLabel, type WorkspaceRow } from '@/lib/crm/contracts';
import { historySections, type HistoryContact, type HistoryDetails } from '@/lib/crm/history-section';
import { countryName } from '@/lib/crm/detail-presentation';
import { formatPaymentTime } from '@/lib/crm/paid-at';
import { serviceBadgeLabel } from '@/lib/crm/service-badge';
import { resultPath } from '@/lib/preeval/domain';
import { useLegacyCaption } from './application-status';
import { CaseDocuments } from './documents';
import { CaseDetailHeader } from './case-detail-header';
import CaseDrawerSkeleton from './case-drawer-skeleton';
import { FormalPaymentSummary } from './formal-payment-summary';
import { EducationHistory, ServiceBreakdown } from './record-details';
import { WorkspaceDialog, errorMessage } from './ui';
import { useHistorySection, type DrawerSection, type HistorySource } from './use-history-section';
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
  return (
    <>
      <section>
        <h3>{imported ? 'Imported Order' : 'Client Information'}</h3>
        <dl className={s.clientFields}>
          {formal && contact && <Field name="Client or organization" value={contact.name} />}
          <Field name={imported ? 'Name' : 'Evaluee name'} value={name} />
          {!imported && <Field name="Email" value={contact?.email ?? row.email} />}
          {formal && contact && <Field name="Phone" value={contact.phone} />}
          {formal && contact?.fax && <Field name="Fax" value={contact.fax} />}
          {formal && contact && <Field name="Address" value={address} wide />}
          {!formal && <Field name="Purpose" value={purposeLabel(contact?.purpose ?? row.purpose)} />}
          {imported && contact && <Field name="Order notes" value={contact.notes} wide />}
        </dl>
      </section>
      <section>
        <h3>Order Information</h3>
        <dl className={s.clientFields}>
          <Field name="Office" value={row.office || 'Unassigned'} />
          {formal && contact && (
            <Field
              name="Submitted at"
              value={contact.submitted_at ? formatPaymentTime(contact.submitted_at) : null}
            />
          )}
          <Field name="Created at" value={date(row.created_at)} />
          <Field name="Updated at" value={date(row.updated_at)} />
        </dl>
      </section>
    </>
  );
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
      {payment?.payments && (
        <section>
          <h3>
            Payment Records <span className={s.sectionCount}>{payment.payments.length}</span>
          </h3>
          <div className={s.educationHistory}>
            {payment.payments.map((p) => (
              <article key={p.id} className={s.educationHistoryCard}>
                <dl>
                  <Field name="Payment status" value={label(p.status)} />
                  <Field name="Amount" value={money(p.amount_cents)} />
                  <Field name="Payment ID / Notes" value={p.payment_id} />
                  <Field name="Paid at" value={p.paid_at ? formatPaymentTime(p.paid_at) : null} />
                </dl>
              </article>
            ))}
            {!payment.payments.length && <p>No payments recorded.</p>}
          </div>
        </section>
      )}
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

type Props = HistorySource & { initialTab: string; onClose: () => void; onRefresh: () => void };

export default function HistoryDrawer(props: Props) {
  const { initialTab, onClose, onRefresh, live } = props;
  const { kind } = live ?? props.row;
  const tabs: DrawerSection[] = kind === 'payment'
    ? ['overview', 'payment']
    : historySections.filter(name => name !== 'education' || kind !== 'external');
  if (kind === 'formal' || (live && kind === 'preeval')) tabs.push('documents');
  const [tab, setTab] = useState<DrawerSection>(() => tabs.find(name => name === initialTab) ?? 'overview');
  const { row, details, audit, analyses, loading, error, blocked, retry, blockDocuments } = useHistorySection(props, tab);
  if (audit?.length || kind === 'payment') tabs.push('activity');
  const legacyCaption = useLegacyCaption();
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
            statusHref={row.localCurrent || (row.localCurrent === false && row.kind === 'formal')
              ? resultPath('en', row.id)
              : row.kind === 'formal' ? 'https://app.americantranslationservice.com/status?applicationId=' +
                encodeURIComponent(row.id) : undefined}
            tabs={tabs}
            tab={tab}
            onTab={(next) => setTab(next as DrawerSection)}
          />
          <div className={`${s.detailContent} ${s.historyContent}`} aria-busy={loading}>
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
            {row.localCurrent && tab === 'documents' && <section>
              <h3>Supporting documents <span className={s.sectionCount}>{row.files.length}</span></h3>
              {row.files.map(file => <div className={`${s.detailPayment} ${s.indexedDocument}`} key={file.id}>
                <span>{file.name}</span><small>{file.created_at && date(file.created_at)}</small>
              </div>)}
              {!row.files.length && <p>No supporting documents.</p>}
            </section>}
            {!row.localCurrent && (kind === 'formal' || (live && kind === 'preeval' && tab === 'documents')) && (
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
            {tab === 'overview' && !loading && <HistoryOverview row={row} contact={details.overview} />}
            {tab === 'education' && !loading && (
              <section>
                <h3>
                  Education History{' '}
                  <span className={s.sectionCount}>
                    {details.education?.educations.length ?? row.educations.length}
                  </span>
                </h3>
                {details.education ? (
                  <EducationHistory educations={details.education.educations} />
                ) : (
                  row.educations.map((e, i) => (
                    <article key={i} className={s.educationHistoryCard}>
                      <strong>{e.degree}</strong>
                      <p>{[e.school, e.country].filter(Boolean).join(' · ')}</p>
                      <p>{[e.start, e.end].filter(Boolean).join(' – ')}</p>
                    </article>
                  ))
                )}
              </section>
            )}
            {tab === 'service' &&
              !loading &&
              (details.service?.details ? (
                <ServiceBreakdown details={details.service.details} />
              ) : (
                <section>
                  <h3>Requested Service</h3>
                  <dl className={s.clientFields}>
                    <Field name="Service" value={row.service} />
                    <Field name="Purpose" value={purposeLabel(details.service?.purpose ?? row.purpose)} />
                  </dl>
                </section>
              ))}
            {tab === 'service' && analyses?.map(item => (
              <section key={item.id}><h3>{item.school}</h3><p>{item.text}</p></section>
            ))}
            {tab === 'activity' && audit && (
              <section>
                <h3>Activity</h3>
                {audit.map((event, i) => (
                  <p key={i}>{label(event.action)} · {event.actor} · {date(event.created_at)}</p>
                ))}
                {!audit.length && <p>No changes recorded here yet.</p>}
              </section>
            )}
            {tab === 'payment' && <PaymentDetails row={row} payment={details.payment} />}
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
