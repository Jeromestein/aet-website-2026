import 'server-only';
import { liveDb } from '@/lib/crm/live-db';
import { projectLegacyPreEvaluation } from './legacy-pre-projection';
import { localCurrent, localLive } from '@/lib/crm/local-current';
import { loadLiveRecord } from '@/lib/crm/live-server';
import { AppError, PREVIOUS_BASE_CENTS } from '@/lib/preeval/domain';
import { requireStaff } from '@/lib/staff/session';
import { projectStatus } from './model';
import { projectLocalFormal } from './local-preview';

// Only return indexed metadata. Local tests never receive live provider capabilities.
export async function readLocalLiveStatus(id: string) {
  if (!localLive()) throw new AppError('not_found',404);
  const staff = await requireStaff();
  return liveDb().begin('isolation level repeatable read read only',async tx => {
    const current = await localCurrent(tx,staff,id);
    if (!current) {
      const formal = await loadLiveRecord(tx,'formal',id,staff).catch(error => {
        // Historical pre-evaluations have no office. Keep the CRM's Unassigned scope.
        if (staff.include_unassigned && error instanceof AppError && error.code === 'not_found' && error.status === 404)
          return null;
        throw error;
      });
      if (!formal) return projectLegacyPreEvaluation(await loadLiveRecord(tx,'preeval',id,staff));
      const {row,educations} = formal;
      if (row.status === 'draft') throw new AppError('not_found',404);
      const record = projectStatus(row,educations);
      return { ...record, portalUrl:null, deadline:null,
        workflow:{readOnly:true,production:true,canPay:false,report:null,confirmedQuote:null,message:''} };
    }
    const {summary:r,detail:d} = current;
    if (r.kind === 'preeval') {
      const e = r.educations[0];
      return {kind:'pre-evaluation' as const,id,readOnlyApplication:{
        id,created_at:r.created_at,office:r.office,email:r.email,country:r.country,contact_name:d.contact_name,phone:d.phone,
        first_name:d.first_name,middle_name:d.middle_name,last_name:d.last_name,pronouns:d.pronouns,
        date_of_birth:d.date_of_birth,customer_notes:d.customer_notes,
        status:r.status,payment_status:r.payment_status,ai_status:d.ai_status,uploads_pending:d.uploads_pending,
        zelle:d.zelle_memo ? {state:r.payment_status==='paid' ? 'paid' : 'reported',memo:d.zelle_memo} : undefined,
        customer_message:r.status==='needs_information' ? d.customer_message : null,requires_review:d.requires_review,
        previous_result:d.previous_result,
        result:d.result, base_cents:d.base_cents ?? PREVIOUS_BASE_CENTS, checkout_cents:r.amount,
        education:e && {school_name:e.school,degree_obtained:e.degree,country_of_study:e.country,
          start_date:e.start,end_date:e.end},
        files:r.files.map(({id,name,bytes,created_at})=>({id,name,size:bytes ?? 0,uploadedAt:created_at ?? ''})),
      }};
    }
    const record = projectLocalFormal(id,{
      ...d, primary_service:'evaluation', submission_version:r.intakeVersion, created_at:r.created_at,
      status:r.status, payment:r.payment_status, amount_cents:r.amount,
      files:r.files.map(file=>({id:file.id,name:file.name,size:file.bytes,uploadedAt:file.created_at})),
    });
    return { ...record, source:'live' as const, office:r.office, email:undefined, completion:r.completion ?? null,
      workflow:{...record.workflow!,production:true} };
  });
}
