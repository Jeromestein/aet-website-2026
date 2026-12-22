import { completionFor } from './completion';
import type { WorkspaceRow } from './contracts';

type Timing = {
  unavailable?: boolean;
  paid_at?: string | null;
  service_type?: unknown;
};

type CaseState = Pick<WorkspaceRow, 'kind' | 'status' | 'payment_status'> &
  Partial<Pick<WorkspaceRow, 'historical' | 'office'>>;

/** The CRM keeps preset and retained timestamps even when no work is due.
 * Pass the original ISO string through unchanged for versioned payment edits. */
export function workspaceTiming(
  row: CaseState,
  timing: Timing | null,
  now = new Date(),
): Pick<WorkspaceRow, 'paid_at' | 'completion'> {
  if (row.kind !== 'formal' || timing?.unavailable) return { completion: null };
  const paid_at = timing?.paid_at ?? null;
  const completion =
    row.payment_status === 'paid' && paid_at
      ? completionFor(
          row.kind,
          { status: row.status, paid_at, service_type: timing?.service_type },
          now,
          row.historical ? undefined : row.office,
        )
      : null;
  return { paid_at, completion };
}

export type WorkspaceListRecord = WorkspaceRow & { timing: Timing | null; sort_name?: string };

/** Never expose database-only service details or cursor keys to the client. */
export function workspaceListRow(
  { timing, sort_name, ...row }: WorkspaceListRecord,
  now: Date,
  liveData = false,
): WorkspaceRow {
  const legacy = row.localCurrent === false || (liveData && !row.localCurrent);
  return { ...row, ...workspaceTiming(legacy ? { ...row, historical: true } : row, timing, now) };
}
