'use client';

import { useEffect, useState } from 'react';
import type { CaseReference, WorkspaceRow } from '@/lib/crm/contracts';
import { liveHistory, type LiveRecord } from '@/lib/crm/live-history';
import { historySectionPath, type HistoryDetails, type HistorySection } from '@/lib/crm/history-section';
import { request, WorkspaceError } from './ui';

export type DrawerSection = HistorySection | 'documents' | 'activity';
export type HistorySource = { row: WorkspaceRow; live?: never } | { live: CaseReference; row?: never };

type State = {
  version: string;
  details: Partial<HistoryDetails>;
  record?: ReturnType<typeof liveHistory>;
  failure?: { tab: DrawerSection; error: WorkspaceError };
};

// Cache only for this open drawer. Closing, changing the case, or saving any
// field invalidates the sections. A denial also removes previously loaded data.
export function useHistorySection({ row, live }: HistorySource, tab: DrawerSection) {
  const version = JSON.stringify(live ? ['live', live.kind, live.id] : [row.kind, row.id, row.office, row.updated_at]);
  const section = tab === 'documents' || tab === 'activity' ? null : tab;
  const path = live
    ? `/api/staff-records/${live.kind}/${encodeURIComponent(live.id)}`
    : section && historySectionPath(row, section);
  const [state, setState] = useState<State>({ version, details: {} });
  const active = state.version === version ? state : undefined;
  const cached = live ? active?.record : section && active?.details[section];
  const failure = active?.failure;
  const blocked = !!failure && [401, 403, 404, 409].includes(failure.error.status);
  const error = live || blocked || failure?.tab === tab ? failure?.error : undefined;

  useEffect(() => {
    if (!path || cached || error) return;
    const controller = new AbortController();
    const { signal } = controller;
    // Skip any mount discarded before the browser gets a chance to issue the request.
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        if (live) {
          const data = await request<LiveRecord>(path, undefined, signal);
          if (signal.aborted) return;
          const record = liveHistory(data);
          setState({ version, record, details: record.details });
          return;
        }
        const result = await request<HistoryDetails[HistorySection]>(path, undefined, signal);
        if (signal.aborted) return;
        setState((previous) => ({
          version,
          details: { ...(previous.version === version ? previous.details : {}), [tab]: result },
        }));
      } catch (cause) {
        if (signal.aborted) return;
        const reason =
          cause instanceof WorkspaceError ? cause : new WorkspaceError('service_unavailable', 503);
        setState((previous) => ({
          version,
          details:
            previous.version === version && ![401, 403, 404, 409].includes(reason.status)
              ? previous.details
              : {},
          failure: { tab, error: reason },
        }));
      }
    });
    return () => controller.abort();
  }, [version, path, tab, cached, error, live]);

  return {
    row: row ?? active?.record?.summary,
    audit: active?.record?.audit,
    analyses: active?.record?.analyses,
    details: active?.details ?? {},
    loading: !!path && !cached && !error,
    blockDocuments: (error: WorkspaceError) =>
      setState({ version, details: {}, failure: { tab: 'documents', error } }),
    error,
    blocked,
    retry: () => setState((previous) => ({ ...previous, failure: undefined })),
  };
}
