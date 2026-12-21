import type { CaseKind } from './contracts';

export type StatusSource = 'legacy' | 'current';
export type StatusChange = 'processing' | 'completed' | 'cancelled';
export type StatusAction = StatusChange | 'documents' | 'report';
export type StatusResult = { status: string; updated_at: string; payment_status: string };
export type LegacyAccess = 'enabled' | 'preview' | 'off';
export type StatusAccess = {
  legacy: LegacyAccess;
  current: boolean;
  legacyAmount?: LegacyAccess;
  legacyPaidAt?: LegacyAccess;
  legacyPayment?: LegacyAccess;
};

type State = { kind: CaseKind; status: string; payment_status: string };
const changes: StatusChange[] = ['processing', 'completed', 'cancelled'];

export function statusAllowed(current: string, payment: string, next: string): boolean {
  if (current === 'submitted') return next === 'cancelled' || (payment === 'paid' && next === 'processing');
  if (current === 'processing') return next === (payment === 'paid' ? 'completed' : 'cancelled');
  return false;
}

export function statusActions(row: State, source: StatusSource, hasDocuments: boolean): StatusAction[] {
  const { kind, status, payment_status: payment } = row;
  if (source === 'legacy') {
    if (kind !== 'formal' && kind !== 'external') return [];
    // The old importer records a paid date and defaults payment_status to completed.
    const effective = kind === 'external' && payment === 'completed' ? 'paid' : payment;
    return changes.filter((next) => statusAllowed(status, effective, next));
  }
  if (kind !== 'formal') return [];
  if (status === 'processing' && payment === 'paid') return ['report'];
  if (!['submitted', 'reviewing', 'needs_information', 'processing'].includes(status)) return [];
  if (payment === 'paid') return [hasDocuments ? 'processing' : 'documents'];
  return ['unpaid', 'pending', 'expired', 'failed', 'open'].includes(payment) ? ['cancelled'] : [];
}
