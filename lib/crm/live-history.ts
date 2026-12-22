import { legacyAssessment } from '../preeval/legacy-assessment';
import type { WorkspaceRow } from './contracts';
import { serviceDetails } from './detail-presentation';
import type { HistoryContact, HistoryDetails, PreEvaluationDetails } from './history-section';

export type LiveRecord = {
  summary: WorkspaceRow;
  preEvaluation?: PreEvaluationDetails;
  row: HistoryContact & { service_type?: unknown; purpose_other?: string; payment_id?: string | null; paid_at?: string | null };
  educations: (HistoryDetails['education']['educations'][number] & { ai_output?: unknown })[];
  audit: { action: string; actor: string; created_at: string }[];
};

// The read-only staff endpoint returns the whole record in one response.
// Keep the same units, field names and payment ordering as the section reader.
export function liveHistory({ summary, row, educations, audit, preEvaluation }: LiveRecord) {
  const details: HistoryDetails = {
    overview: row,
    education: { educations },
    service: summary.kind === 'formal' ? { details: serviceDetails(row) } : { purpose: row.purpose },
    payment: summary.kind === 'preeval'
      ? {
          payments: summary.payments.map(p => ({
            id: p.id, payment_id: p.session_id ?? null, paid_at: summary.localCurrent ? null : p.created_at || null,
            ...(summary.localCurrent ? { created_at: p.created_at } : {}),
            status: p.status, amount_cents: p.amount_cents,
          })).sort((a,b) =>
            Number(b.status === 'paid') - Number(a.status === 'paid') ||
            (b.paid_at ?? '').localeCompare(a.paid_at ?? '') || a.id.localeCompare(b.id)),
        }
      : { payment_id: row.payment_id, paid_at: row.paid_at },
  };
  const assessment = preEvaluation ?? (summary.kind === 'preeval' ? {
    status: summary.status, payment_status: summary.payment_status,
    results: educations.flatMap(education => {
      const result = legacyAssessment(education.ai_output);
      return result ? [{ ...result, school: education.school_name }] : [];
    }),
  } : undefined);
  return { summary, details, audit, assessment };
}
