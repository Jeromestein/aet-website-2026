import 'server-only';
import { cents, preferredPayment, timestamp } from '@/lib/crm/live-domain';
import { AppError, PREVIOUS_BASE_CENTS } from '@/lib/preeval/domain';
import { legacyAssessment } from '@/lib/preeval/legacy-assessment';
import { legacyStudyMonth } from './model';

type LegacyRecord = {
  row: Record<string, unknown>;
  educations: Record<string, unknown>[];
  payments: Record<string, unknown>[];
};
const text = (v: unknown) => (typeof v === 'string' ? v : '');

// Only the projected result can reach a customer. Do not guess which award a
// result belongs to when a nonstandard record has multiple education rows.
export function projectLegacyPreEvaluation({ row, educations, payments }: LegacyRecord) {
  if (row.status === 'draft') throw new AppError('not_found', 404);
  const payment =
    payments.find((p) => p.payment_status === 'refunded' || p.payment_status === 'partially_refunded') ??
    preferredPayment(payments);
  const education = educations.length === 1 ? educations[0] : undefined;
  const result =
    row.status === 'completed' && payment?.payment_status === 'paid'
      ? legacyAssessment(education?.ai_output)
      : null;
  return {
    kind: 'pre-evaluation' as const,
    id: text(row.id),
    readOnlyApplication: {
      id: text(row.id),
      status: text(row.status),
      created_at: timestamp(row.created_at),
      first_name: text(row.first_name),
      middle_name: text(row.middle_name),
      last_name: text(row.last_name),
      email: text(row.email),
      payment_status: text(payment?.payment_status) || 'unpaid',
      base_cents: cents(payment?.due_amount) ?? PREVIOUS_BASE_CENTS,
      ai_status: result ? 'completed' : '',
      result,
      files: null,
      education: education && {
        school_name: text(education.school_name),
        degree_obtained: text(education.degree_obtained),
        country_of_study: text(education.country_of_study),
        start_date: legacyStudyMonth(education.study_start_date),
        end_date: legacyStudyMonth(education.study_end_date),
      },
    },
  };
}
