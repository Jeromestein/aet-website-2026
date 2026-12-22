import type { WorkspaceRow } from './contracts';
import { serviceDetails } from './detail-presentation';
import type { HistoryContact, HistoryDetails } from './history-section';

export type LiveRecord = {
  summary: WorkspaceRow;
  row: HistoryContact & { service_type?: unknown; purpose_other?: string; payment_id?: string | null; paid_at?: string | null };
  educations: (HistoryDetails['education']['educations'][number] & { ai_output?: unknown })[];
  audit: { action: string; actor: string; created_at: string }[];
};

// The read-only staff endpoint returns the whole record in one response.
// Keep the same units, field names and payment ordering as the section reader.
export function liveHistory({ summary, row, educations, audit }: LiveRecord) {
  const details: HistoryDetails = {
    overview: row,
    education: { educations },
    service: summary.kind === 'formal' ? { details: serviceDetails(row) } : { purpose: row.purpose },
    payment: summary.kind === 'preeval'
      ? {
          payments: summary.payments.map(p => ({
            id: p.id, payment_id: p.session_id ?? null, paid_at: p.created_at || null,
            status: p.status, amount_cents: p.amount_cents,
          })).sort((a,b) =>
            Number(b.status === 'paid') - Number(a.status === 'paid') ||
            (b.paid_at ?? '').localeCompare(a.paid_at ?? '') || a.id.localeCompare(b.id)),
        }
      : { payment_id: row.payment_id, paid_at: row.paid_at },
  };
  const analyses = summary.kind === 'preeval'
    ? educations.filter(e => e.ai_output).map(e => ({
        id: e.id, school: e.school_name,
        text: typeof e.ai_output === 'string' ? e.ai_output : JSON.stringify(e.ai_output),
      }))
    : [];
  return { summary, details, audit, analyses };
}
