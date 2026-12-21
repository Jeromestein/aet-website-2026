import { money, type WorkspaceRow } from './contracts';

export type DueAmountAccess = 'enabled' | 'preview' | 'off';
export type FeeNotice = 'sent' | 'skipped' | 'failed' | 'queued';
export type AmountResult = { amount: number | null; updated_at: string; notice: FeeNotice };

export function canEditLegacyAmount(row: Pick<WorkspaceRow, 'kind' | 'status' | 'payment_status'>) {
  return (
    row.kind === 'formal' &&
    row.status === 'submitted' &&
    ['pending', 'expired', 'unpaid', 'failed', 'unknown', ''].includes(row.payment_status)
  );
}

// The list and API use integer cents. Blank input never means Clear.
export function parseAmount(input: string, minimum = 0): number | null {
  const parts = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(input);
  if (!parts) return null;
  const cents = Number(parts[1]) * 100 + Number((parts[2] || '').padEnd(2, '0'));
  return cents >= minimum && cents <= 999999 ? cents : null;
}

export function dueLabel(amount: number | null, legacy: boolean) {
  return legacy && amount === null ? 'N/A' : money(amount);
}
