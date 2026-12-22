'use client';
import { useEffect, useState } from 'react';
import { ReviewFields, ReviewSection } from '@/components/application/review-parts';
import { FeeBreakdown, ServiceDetails } from './service-details';
import type { IntakeReceipt } from '@/lib/application/intake';
import { date, label, money, type WorkspaceRow } from '@/lib/crm/contracts';
import { intakeDetails } from '@/lib/crm/intake-details';
import { WorkspaceDialog, request, errorMessage } from './ui';
import { CaseDetailHeader } from './case-detail-header';
import { ActivityHistory, CaseOverview, EducationHistory, RefreshAction } from './record-details';
import { CaseDocuments } from './documents';
import { SupportingDocuments } from './supporting-document-row';
import CaseDrawerSkeleton from './case-drawer-skeleton';
import s from './crm.module.css';
import { FormalOperations, type FormalRecord } from './formal-operations';

export default function IntakeDrawer({
  id,
  initial,
  initialTab = 'overview',
  onClose,
  onSaved,
}: {
  id: string;
  initial?: WorkspaceRow;
  initialTab?: string;
  onClose: () => void;
  onSaved?: () => void | Promise<void>;
}) {
  const [workflow, setWorkflow] = useState<FormalRecord | null>(null);
  const [record, setRecord] = useState<IntakeReceipt | null>(null),
    [error, setError] = useState(''),
    [tab, setTab] = useState(initialTab),
    [busy, setBusy] = useState(false);
  async function reloadWorkflow(signal?: AbortSignal) {
    const value = await request<FormalRecord>('/api/evaluation/applications/' + id + '/admin', undefined, signal);
    setWorkflow(value);
    return value;
  }
  async function load(signal?: AbortSignal) {
    const value = await request<IntakeReceipt>('/api/application-intake/' + id, undefined, signal);
    setRecord(value);
    if (value.workflowEnabled) await reloadWorkflow(signal);
    else setWorkflow(null);
  }
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch((e) => {
      if (e.name !== 'AbortError') setError(errorMessage(e));
    });
    return () => controller.abort();
  }, [id]);
  const details = record ? intakeDetails(record, initial) : null;
  return (
    <WorkspaceDialog
      open
      onClose={onClose}
      title={(details?.name || 'Test') + ' application details'}
      drawer
      headerActions={
        (record || error) && (
          <RefreshAction
            busy={busy}
            onRefresh={async () => {
              setBusy(true);
              setError('');
              try {
                if (tab === 'documents' && workflow)
                  await request('/api/evaluation/applications/' + id + '/admin/documents', {});
                await load();
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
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
        </div>
      )}
      {record && details && (
        <>
          <CaseDetailHeader
            statusRow={
              workflow && !busy
                ? { kind: 'formal', updated_at: workflow.updated_at, files: workflow.files }
                : undefined
            }
            onStatusSaved={() => {
              void load().catch((e) => setError(errorMessage(e)));
            }}
            statusHref={record.statusPath}
            id={record.id}
            name={details.name}
            office={details.office}
            service={details.service}
            status={workflow?.status || record.status}
            paymentStatus={workflow?.payment_status || initial?.payment_status || 'Not recorded'}
            caption="Test record"
            tab={tab}
            onTab={setTab}
          />
          {tab === 'overview' && (
            <div className={s.detailContent}>
              <CaseOverview
                client={record.data.contactName}
                name={details.name}
                email={record.data.email}
                phone={record.data.phone}
                address={details.address}
                office={details.office}
                created={record.createdAt}
                updated={workflow?.updated_at || initial?.updated_at || record.createdAt}
              />
              {!record.workflowEnabled && (
                <>
                  <p className={s.helperText}>This test submission is currently read-only.</p>
                  <ActivityHistory>
                    <div className={s.activity}>
                      <div>
                        <span className={s.activityDot} />
                        <strong>Application submitted</strong>
                        <small>{date(record.createdAt)}</small>
                      </div>
                    </div>
                    <ReviewSection title="Email Delivery">
                      <ReviewFields
                        fields={[
                          ['Confirmation email', label(record.email.state)],
                          ['Recipient', record.email.recipient],
                        ]}
                      />
                    </ReviewSection>
                  </ActivityHistory>
                </>
              )}
            </div>
          )}
          {tab === 'education' && (
            <div className={s.detailContent}>
              <EducationHistory educations={record.data.educations} />
            </div>
          )}
          {tab === 'service' && (
            <div className={s.detailContent}>
              <ServiceDetails record={record} />
            </div>
          )}
          {tab === 'documents' &&
            (record.workflowEnabled ? (
              <div className={s.detailContent}>
                {workflow && (
                  <SupportingDocuments
                    key={workflow.updated_at}
                    application={{ kind: 'formal', id }}
                    files={workflow.files}
                    reload={reloadWorkflow}
                  />
                )}
              </div>
            ) : (
              <CaseDocuments key={record.id} kind="formal" id={record.id} source="preview" />
            ))}
          {tab === 'payment' && !record.workflowEnabled && (
            <div className={s.detailContent}>
              <ReviewSection title="Recorded Payment">
                <ReviewFields
                  fields={[
                    ['Payment status', label(initial?.payment_status || 'Not recorded')],
                    ['Recorded amount', initial?.amount == null ? 'Not recorded' : money(initial.amount)],
                  ]}
                />
              </ReviewSection>
              <FeeBreakdown record={record} />
              <section>
                <h3>Payment Activity</h3>
                <p className={s.helperText}>Payment processing is not enabled for this test submission.</p>
              </section>
            </div>
          )}
          {record.workflowEnabled && !workflow && !error && tab !== 'education' && (
            <CaseDrawerSkeleton fieldsOnly />
          )}
          {workflow && ['overview', 'documents', 'payment', 'service'].includes(tab) && (
            <FormalOperations
              reloadAmount={reloadWorkflow}
              record={workflow}
              tab={tab}
              onSaved={async () => {
                await load();
                await onSaved?.();
              }}
            />
          )}
        </>
      )}
    </WorkspaceDialog>
  );
}
