import { z } from 'zod';
import type { ManualReceipt } from '../crm/manual-payment';
import type { ZelleSummary } from '../customer-status/payment';
import type { ApplicationData, Quote } from './domain';
import { AppError } from '../preeval/domain';
export const statuses = ['submitted', 'reviewing', 'needs_information', 'processing', 'completed', 'cancelled'] as const;
export const reviewStatuses = ['reviewing', 'needs_information', 'processing'] as const;
export const staffNotesLimit = 10000;
export const applicantMessageLimit = 2000;
export type ConfirmedQuote = { total: number; explanation: string } & (
  | { kind?: 'itemized'; base: number; additional: number }
  | { kind: 'adjusted'; base?: never; additional?: never }
);
export type ApplicationFile = { id: string; kind: 'document' | 'report'; name: string; bytes: number; input_version: number; created_at: string };
export type ApplicationRecord = { canRecordPayment?: boolean; zelle?: ZelleSummary; id: string; locale: string; created_at: string; updated_at: string; version: number; input_version: number; status: typeof statuses[number]; payment_status: string; data: ApplicationData; quote: Quote; confirmed_quote: ConfirmedQuote | null; customer_message: string; files: ApplicationFile[]; checkoutTotal?: number | null; total: number | null; released_file_id: string | null; staff_notes?: string; informationEmail?: 'applicant' | 'test'; canEditAmount?: boolean; payments?: { receipt?: ManualReceipt; provider?:string; id: string; session_id: string | null; amount_cents: number; status: string; created_at: string; paid_at?: string | null }[]; audit?: { id: number; actor: string; action: string; created_at: string }[] };
const maxQuoteCents = 999999;
const cents = z.number().int().min(0).max(maxQuoteCents);
export const quoteActionSchema = z.object({
  action: z.literal('quote'), version: z.number().int(), base: cents, additional: cents,
  explanation: z.string().trim().min(3).max(2000),
}).strict();
export type QuoteAction = z.infer<typeof quoteActionSchema>;

export const staffSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('notes'), version: z.number().int(), notes: z.string().max(staffNotesLimit) }).strict(),
  z.object({ action: z.literal('status'), version: z.number().int(), status: z.enum(reviewStatuses), message: z.string().trim().max(applicantMessageLimit) }).strict(),
  quoteActionSchema,
  z.object({ action: z.literal('adjust_amount'), version: z.number().int(), total: cents.min(50), explanation: z.string().trim().min(3).max(2000) }).strict(),
  z.object({ action: z.literal('release'), version: z.number().int(), fileId: z.uuid() }).strict(),
]);
export function quoteLimits(quote: Quote, services: ApplicationData['services'], base: number) {
  const needsFee = services.customized || services.translation;
  return {
    minBase: Math.max(quote.min, needsFee ? 0 : 1),
    maxBase: Math.min(quote.max, maxQuoteCents - (needsFee ? 1 : 0)),
    minAdditional: needsFee ? 1 : 0,
    maxAdditional: needsFee ? maxQuoteCents - base : 0,
  };
}

export function confirmQuote(quote: Quote, data: ApplicationData, base: number, additional: number, explanation: string): ConfirmedQuote {
  const limits = quoteLimits(quote, data.services, base);
  if (!Number.isSafeInteger(base) || base < limits.minBase || base > limits.maxBase ||
      !Number.isSafeInteger(additional) || additional < limits.minAdditional || additional > limits.maxAdditional) {
    throw new AppError('invalid_quote');
  }
  return { base, additional, total: base + additional, explanation };
}
export function payableTotal(app: { quote: Quote; confirmed_quote: ConfirmedQuote | null }): number | null {
  return app.confirmed_quote?.total ?? (!app.quote.needsQuote && app.quote.min === app.quote.max ? app.quote.min : null);
}
export function canDownloadReport(app: { status: string; payment_status: string; released_file_id: string | null }, fileId: string) {
  return app.status === 'completed' && app.payment_status === 'paid' && app.released_file_id === fileId;
}
export const receiptPath = (locale: string, id: string) => `${locale === 'en' ? '' : '/' + locale}/credential-evaluation-application/success?id=${id}`;

/** Unified intakes keep all customer actions on their saved Status page. */
export function formalStatusPath(app: {id:string;locale:string;data:ApplicationData & {intakeVersion?:number}}) {
  return app.data.intakeVersion===2 ? `${app.locale==='en'?'':'/'+app.locale}/status?source=preview&applicationId=${app.id}` : receiptPath(app.locale,app.id);
}
