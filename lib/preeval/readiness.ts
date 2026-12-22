import { resultSchema } from './domain';
import type { Row } from './db';

export const REVIEW_REQUIRED = 'assessment_review';

// Historical assessments may only have a title and reasoning.
export function needsReview(assessment: {
  basis?: string; usEquivalency?: { level: string }; result?: string;
} | null | undefined) {
  return assessment?.basis === 'insufficient' || assessment?.usEquivalency?.level === 'undetermined'
    || (typeof assessment?.result === 'string' && /^unable to determine[.!]?$/i.test(assessment.result.trim()));
}

export function assessmentReady(app: Row) {
  return ['processing', 'completed'].includes(app.status) && app.ai_status === 'completed'
    && !app.uploads_pending && app.ai_error !== REVIEW_REQUIRED
    && (!app.saved_result || app.saved_result.input_version === app.input_version)
    && resultSchema.safeParse(app.result).success && !needsReview(app.result);
}

export function canCheckout(app: Row) {
  return !app.transfer && ['unpaid', 'pending', 'expired', 'failed'].includes(app.payment_status) && assessmentReady(app);
}

// Keep the released copy separate from the candidate for the next publication.
export function previousResult(app: Row) {
  if (app.payment_status !== 'paid' || app.status === 'cancelled') return null;
  const saved = app.previous_release;
  if (saved?.status !== 'released' || !Number.isInteger(saved.input_version) || !(saved.input_version < app.input_version)) return null;
  const parsed = resultSchema.safeParse(saved.content);
  return parsed.success && !needsReview(parsed.data) ? parsed.data : null;
}
