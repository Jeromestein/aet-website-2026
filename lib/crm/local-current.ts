import 'server-only';
import { z } from 'zod';
import type { TransactionSql } from 'postgres';
import { environmentValue } from '../application-environment.mjs';
import { AppError } from '../preeval/domain';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { liveEnabled } from './live-db';
import { historyProjection } from './history-projection';
import { workspaceListRow, type WorkspaceListRecord } from './workspace-timing';
import type { LiveRecord } from './live-history';

// liveDb also verifies the local origin, project and restricted database role.
export function localLive() {
  return environmentValue('APP_ENV') === 'local' && !process.env.VERCEL && !process.env.VERCEL_ENV &&
    environmentValue('APPLICATION_DATABASE_MODE') === 'cloud-preview' && liveEnabled();
}

type Tx = TransactionSql;
export function localFeed(tx: Tx, staff: StaffSession, includePayments = false) {
  const applications = tx`
    select kind,id,name,email,office,"intakeVersion",status,payment_status,created_at,updated_at,
      purpose,country,amount,service,"mailDelivery",educations,files,payments,timing,true as "localCurrent"
    from aet_crm.current_applications(${staff.id}::uuid,null)
    union all
    select h.*,false as "localCurrent" from (${tx.unsafe(historyProjection)}) h
    where not exists(select from aet_crm.superseded_applications() x where x.kind=h.kind and x.id=h.id)`;
  if (!includePayments || !staff.include_unassigned) return applications;
  // Standalone payment IDs are text. Keep UUID ordering for the application feed.
  return tx`
    select kind,id::text,name,email,office,"intakeVersion",status,payment_status,created_at,updated_at,
      purpose,country,amount,service,"mailDelivery",educations,files,payments,timing,"localCurrent"
    from (${applications}) a
    union all
    select 'payment',p.id::text,coalesce(p.source,'Standalone payment'),'',null,1,'payment_record',
      coalesce(p.payment_status,'unknown'),p.paid_at,p.paid_at,'','',round(p.due_amount*100)::int,
      'Standalone payment',false,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,null,false
    from public.aet_core_payments p where p.application_id is null`;
}

export async function localCurrent(tx: Tx, staff: StaffSession, id: string, kind?: string) {
  if (!localLive() || !z.uuid().safeParse(id).success || (kind && !['formal','preeval'].includes(kind))) return null;
  const [row] = await tx`select to_jsonb(c)-'detail' as summary, c.detail
    from aet_crm.current_applications(${staff.id}::uuid,${id}::uuid) c`;
  if (!row) {
    const [shadow] = await tx`select 1 from aet_crm.superseded_applications() where id=${id}::uuid`;
    if (shadow) throw new AppError('not_found',404);
    return null;
  }
  const data: WorkspaceListRecord = row.summary;
  if (data.id !== id || (kind && data.kind !== kind) || !canAccessOffice(staff,data.office))
    throw new AppError('not_found',404);
  const summary = workspaceListRow({ ...data, localCurrent: true, attention: false }, new Date());
  return { summary, detail: row.detail as Record<string, any> };
}

function studyDate(value: string) {
  const [year,month] = value.split('-');
  return year && month ? {year,month} : null;
}

// Project only drawer fields. Submitted form snapshots stay on the server.
export function localDrawer({summary,detail}: NonNullable<Awaited<ReturnType<typeof localCurrent>>>): LiveRecord {
  return {
    summary: summary.kind === 'preeval' ? {
      ...summary, files: summary.files.map(file => ({ ...file, previewable: !!detail.preview_files?.[file.id]?.storage_file_id })),
    } : summary,
    audit: [],
    preEvaluation: summary.kind === 'preeval' ? {
      status: summary.status, payment_status: summary.payment_status,
      ai_status: detail.ai_status, requires_review: detail.requires_review, uploads_pending: detail.uploads_pending,
      result: detail.result, previous_result: detail.previous_result, customer_notes: detail.customer_notes,
      customer_message: summary.status === 'needs_information' ? detail.customer_message : undefined,
      base_cents: detail.base_cents, zelle: !!detail.zelle_memo,
    } : undefined,
    row: {
      name:detail.contact_name, email:summary.email, phone:detail.phone, purpose:summary.purpose,
      submitted_at:detail.submitted_at, paid_at:summary.paid_at,
      service_type: detail.quote ? {websiteQuote:{version:1,...detail.quote}} : undefined,
    },
    educations:summary.educations.map((e,index) => ({
      id:String(index), school_name:e.school, degree_obtained:e.degree, country_of_study:e.country,
      study_start_date:studyDate(e.start), study_end_date:studyDate(e.end),
    })),
  };
}
