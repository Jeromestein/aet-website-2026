import 'server-only';
import { z } from 'zod';
import { AppError } from '@/lib/preeval/domain';
import { projectLegacyPreEvaluation } from './legacy-pre-projection';
import { legacyFileAccess } from './legacy-pre-files';
import { readLegacyRows } from './legacy-read';

const field = z.string().nullish();
const application = z.object({
  id: z.uuid(),
  purpose: z.string(),
  status: z.string(),
  created_at: z.string(),
  first_name: field,
  middle_name: field,
  last_name: field,
  email: field,
});
const education = z.object({
  application_id: z.uuid(),
  school_name: field,
  degree_obtained: field,
  country_of_study: field,
  study_start_date: z.unknown(),
  study_end_date: z.unknown(),
  ai_output: z.unknown(),
});
const payment = z.object({
  application_id: z.uuid(),
  payment_status: field,
  paid_at: field,
  due_amount: z.number().nullish(),
});
const record = application.extend({ educations: z.array(education), payments: z.array(payment) });
const columns = (schema: z.ZodObject) => Object.keys(schema.shape).join(',');

export async function readLegacyPreEvaluation(id: string) {
  const rows = await readLegacyRows('aet_core_applications', {
    id: 'eq.' + id,
    purpose: 'eq.degree-equivalency',
    status: 'neq.draft',
    limit: '1',
    select: [
      columns(application),
      `educations:aet_core_educations(${columns(education)})`,
      `payments:aet_core_payments(${columns(payment)})`,
    ].join(','),
    'educations.order': 'id.asc',
  });
  const [row] = z.array(record).max(1).parse(rows);
  if (!row || row.purpose !== 'degree-equivalency' || row.status === 'draft') throw new AppError('not_found', 404);
  if (row.id !== id || [...row.educations, ...row.payments].some((item) => item.application_id !== id))
    throw new AppError('service_unavailable', 503);
  const projected = projectLegacyPreEvaluation({ row, educations: row.educations, payments: row.payments });
  return {
    ...projected,
    readOnlyApplication: {
      ...projected.readOnlyApplication,
      historical: true,
      fileAccess: legacyFileAccess(row),
    },
  };
}
