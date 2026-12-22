import 'server-only';
import { canDownloadReport } from '@/lib/evaluation-application/workflow';
import { db } from '@/lib/preeval/db';
import { AppError } from '@/lib/preeval/domain';
import { toLegacyFormal, toLegacyEducation } from '@/lib/legacy-application/mapping';
import { projectIntakeStatus, projectStatus, type CustomerStatus } from './model';

// The restricted local Preview connection can read submitted applications,
// but only the hosted runtime can run provider operations and accept writes.
// Keep this lookup independent of the retired per-service Preview schemas.
export async function readLocalPreviewStatus(id: string): Promise<CustomerStatus | null> {
  const [row] = await db()`
    select a.id, a.primary_service, a.submission_version, a.status, a.created_at, a.submitted_at,
      a.submitted_snapshot->'data' as submitted, a.submitted_snapshot->>'locale' as locale,
      s.details->'quote' as quote, s.details->'confirmed_quote' as confirmed_quote,
      s.amount_cents, s.customer_message, s.notification_state->'confirmation' as confirmation,
      (select jsonb_agg(jsonb_build_object('id',d.id,'name',d.original_filename,
        'size',d.size_bytes,'uploadedAt',d.created_at) order by d.created_at,d.id)
       from aet_preview_shared.aet_documents d where d.application_id=a.id
         and d.access_scope='customer_input' and d.upload_state='ready') as files,
      s.result->'documents'->0->>'document_id' as released_file_id,
      (select jsonb_build_object('id',d.id,'name',d.original_filename) from aet_preview_shared.aet_documents d
       where d.application_id=a.id and d.access_scope='staff_only' and d.upload_state='ready'
         and d.id::text=s.result->'documents'->0->>'document_id') as report,
      p.payment_status as payment, p.paid_at as paid, p.amount_cents as checkout_total, p.zelle_memo
    from aet_preview_shared.aet_core_applications a
    left join aet_preview_shared.aet_service_detail s on s.application_id=a.id and s.service_type='evaluation'
    left join lateral (
      select payment_status, paid_at, amount_cents,
        case when provider='zelle' and provider_mode='test' and source='formal-evaluation' then payment_id end as zelle_memo
      from aet_preview_shared.aet_payments
      where application_id=a.id and payment_status in ('refunded','partially_refunded','paid','creating','open','pending')
      order by array_position(array['refunded','partially_refunded','paid','creating','open','pending'],payment_status),
        created_at desc nulls last, id limit 1
    ) p on true
    where a.id=${id} limit 1`;
  return row ? projectLocalFormal(id,row) : null;
}

export function projectLocalFormal(id: string, row: Record<string,any>): CustomerStatus {
  if (row.primary_service !== 'evaluation' || !row.submitted || !row.quote) throw new AppError('not_found', 404);
  const submitted = new Date(row.submitted_at || row.created_at).toISOString();
  const payment = ['creating','open'].includes(row.payment) ? 'pending' : row.payment || 'unpaid';
  const paid = payment === 'paid' && row.paid ? new Date(row.paid).toISOString() : '';
  const report = row.report && canDownloadReport({
    status: row.status, payment_status: payment, released_file_id: row.released_file_id,
  }, row.report.id) ? row.report : null;
  let record: CustomerStatus;
  if (row.submission_version === 2) {
    const data = row.submitted.intake;
    record = projectIntakeStatus({
      id, data, locale: row.locale, status: row.status, createdAt: submitted, quote: row.quote, statusPath: '',
      email: { state: row.confirmation?.state || 'queued', attempts: row.confirmation?.attempts || 0,
        recipient: row.confirmation?.recipient || data.email },
    });
  } else if (row.submission_version === 1) {
    const original = toLegacyFormal(row.submitted, row.quote);
    record = projectStatus({ ...original, id, status: row.status, submitted_at: submitted, paid_at: paid },
      row.submitted.educations.map(toLegacyEducation), 'preview');
  } else throw new AppError('not_found', 404);
  return {
    ...record, payment, paid, amount: row.amount_cents,
    ...(row.zelle_memo && {zelle:{state:payment==='paid'?'paid':'reported',memo:row.zelle_memo}}),
    documents: { state: 'indexed', files: row.files || [] },
    workflow: { readOnly: true, canPay: false, checkoutTotal: row.checkout_total, report, message: row.customer_message || '',
      confirmedQuote: row.confirmed_quote },
  };
}
