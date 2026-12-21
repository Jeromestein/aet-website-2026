import type { WorkspaceRow } from './contracts';

export type PaidAtResult = Pick<WorkspaceRow, 'updated_at'> & {
  paid_at: string | null;
  completion: WorkspaceRow['completion'];
};

export function canEditLegacyPaidAt(row: Pick<WorkspaceRow, 'kind' | 'payment_status'>) {
  return row.kind === 'formal' && ['pending', 'expired'].includes(row.payment_status);
}

/** Prefer an actual settlement over a later abandoned checkout. Never substitute created_at. */
export function settlementTime(attempts: { status: string; paid_at?: string | null }[] = []) {
  let latest: string | null = null;
  for (const { status, paid_at } of attempts) {
    if (!paid_at || !['paid', 'refunded', 'partially_refunded'].includes(status)) continue;
    if (Date.parse(paid_at) > (latest ? Date.parse(latest) : -Infinity)) latest = paid_at;
  }
  return latest;
}

export function formatPaymentTime(instant: string | null, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  if (!instant) return 'N/A';
  const date = new Date(instant);
  if (!Number.isFinite(date.getTime())) return 'Unavailable';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: date.getSeconds() ? '2-digit' : undefined,
    hourCycle: 'h23',
    timeZone: zone,
    timeZoneName: 'short',
  }).format(date);
}
