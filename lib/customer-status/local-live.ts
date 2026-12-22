import 'server-only';
import { liveDb } from '@/lib/crm/live-db';
import { cents, preferredPayment, timestamp } from '@/lib/crm/live-domain';
import { localCurrent, localLive } from '@/lib/crm/local-current';
import { loadLiveRecord } from '@/lib/crm/live-server';
import { AppError, PREVIOUS_BASE_CENTS } from '@/lib/preeval/domain';
import { needsReview } from '@/lib/preeval/readiness';
import { requireStaff } from '@/lib/staff/session';
import { legacyStudyMonth, projectStatus } from './model';
import { projectLocalFormal } from './local-preview';

function legacyPreEvaluation({row, educations, payments}: Awaited<ReturnType<typeof loadLiveRecord>>) {
  if (row.status === 'draft') throw new AppError('not_found',404);
  const payment = payments.find(p => ['refunded','partially_refunded'].includes(p.payment_status))
    ?? preferredPayment(payments);
  const education = educations[0];
  // The old app saved the result on the education, often without an explanation.
  // Never return the raw AI payload, a pending assessment or a payment identifier.
  const output = row.status === 'completed' && payment?.payment_status === 'paid'
    ? education?.ai_output : null;
  const title = typeof output === 'string' ? output.trim()
    : typeof output?.result === 'string' ? output.result.trim() : '';
  const result = title && !/^evaluate degree equivalency$/i.test(title) && !needsReview(typeof output === 'string' ? {result:title} : output)
    ? {result:title, reasoning:typeof output?.reasoning === 'string' ? output.reasoning.trim() : ''} : null;
  return {kind:'pre-evaluation' as const, id:row.id, readOnlyApplication:{
    id:row.id, status:row.status, created_at:timestamp(row.created_at),
    first_name:row.first_name, middle_name:row.middle_name, last_name:row.last_name, email:row.email,
    payment_status:payment?.payment_status ?? 'unpaid', base_cents:cents(payment?.due_amount) ?? PREVIOUS_BASE_CENTS,
    ai_status:result ? 'completed' : '', result, files:null,
    education:education && {
      school_name:education.school_name, degree_obtained:education.degree_obtained,
      country_of_study:education.country_of_study, start_date:legacyStudyMonth(education.study_start_date),
      end_date:legacyStudyMonth(education.study_end_date),
    },
  }};
}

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
      if (!formal) return legacyPreEvaluation(await loadLiveRecord(tx,'preeval',id,staff));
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
