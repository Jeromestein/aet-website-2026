import 'server-only';
import { z } from 'zod';
import { readLegacyRows } from './legacy-read';
import { AppError } from '@/lib/preeval/domain';
import { withDocuments } from './documents';
import { projectStatus, type CustomerStatus } from './model';
import { legacyPaymentState } from './legacy-checkout';
import { zelleMemo } from './zelle';

// Select only customer-facing fields and linked education. Raw service JSON
// stays server-side and is projected into the same review as a current intake.
const field = z.string().nullish();
const education = z.object({
  id: z.string(), country_of_study: field, degree_obtained: field, school_name: field,
  study_start_date: z.unknown(), study_end_date: z.unknown(),
});
const application = z.object({
  id: z.uuid(),
  status: z.enum(['submitted', 'processing', 'completed', 'cancelled']),
  payment_status: z.string().nullable(),
  office: z.string().nullable(),
  service_type: z.record(z.string(), z.unknown()).nullable(),
  due_amount: z.number().nullable(),
  submitted_at: z.string().nullable(),
  paid_at: z.string().nullable(), created_at: field,
  name: field, country: field, street_address: field, street_address2: field,
  city: field, region: field, zip_code: field, phone: field, fax: field, email: field,
  purpose: field, purpose_other: field, first_name: field, middle_name: field, last_name: field,
  date_of_birth: field, pronouns: field, delivery_method: field,
  additional_services: z.array(z.string()).nullish(), additional_services_quantity: z.unknown(),
});

const result = application.extend({ educations: z.array(education) });

export async function readLegacyFormalStatus(id: string): Promise<CustomerStatus | null> {
  const rows = await readLegacyRows('fce_applications', {
    select: [...Object.keys(application.shape),
      'educations:fce_educations(' + Object.keys(education.shape).join(',') + ')'].join(','),
    'educations.order': 'id.asc', id: 'eq.' + id, status: 'neq.draft', limit: '1',
  });
  const [row] = z.array(result).max(1).parse(rows);
  if (!row) return null;
  if (row.id !== id) throw new AppError('service_unavailable', 503);
  const record = projectStatus(row, row.educations);
  record.legacyPayment = row.payment_status ? await legacyPaymentState(id,record) : 'unavailable';
  if (record.legacyPayment === 'reported' && record.office && record.amount)
    record.zelle = {state:'reported',memo:zelleMemo(id,record.office,record.amount,true)};
  if (record.legacyPayment === 'partial' && record.payment === 'paid') record.payment = 'partially_refunded';
  return withDocuments(record, row.submitted_at || row.created_at || '');
}
