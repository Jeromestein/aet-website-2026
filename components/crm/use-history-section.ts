'use client';

import { useEffect, useState } from 'react';
import type { WorkspaceRow } from '@/lib/crm/contracts';
import { historySectionPath, type HistoryDetails, type HistorySection } from '@/lib/crm/history-section';
import { request, WorkspaceError } from './ui';

export type DrawerSection = HistorySection | 'documents';

type State = {
  version: string;
  details: Partial<HistoryDetails>;
  failure?: { tab: DrawerSection; error: WorkspaceError };
};

// Cache only for this open drawer. Closing, changing the case, or saving any
// field invalidates the sections. A denial also removes previously loaded data.
export function useHistorySection(row: WorkspaceRow, tab: DrawerSection) {
  const version = JSON.stringify([row.kind, row.id, row.office, row.updated_at]);
  const path = tab === 'documents' ? null : historySectionPath(row, tab);
  const [state, setState] = useState<State>({ version, details: {} });
  const active = state.version === version ? state : undefined;
  const cached = tab === 'documents' ? undefined : active?.details[tab];
  const failure = active?.failure;
  const blocked = !!failure && [401, 403, 404, 409].includes(failure.error.status);
  const error = blocked || failure?.tab === tab ? failure?.error : undefined;

  useEffect(() => {
    if (!path || cached || error) return;
    const controller = new AbortController();
    const { signal } = controller;
    // Skip any mount discarded before the browser gets a chance to issue the request.
    queueMicrotask(() => {
      if (signal.aborted) return;
      request<HistoryDetails[HistorySection]>(path, undefined, signal)
        .then((result) => {
          if (signal.aborted) return;
          setState((previous) => ({
            version,
            details: { ...(previous.version === version ? previous.details : {}), [tab]: result },
          }));
        })
        .catch((cause) => {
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
        });
    });
    return () => controller.abort();
  }, [version, path, tab, cached, error]);

  return {
    details: active?.details ?? {},
    loading: !!path && !cached && !error,
    blockDocuments: (error: WorkspaceError) =>
      setState({ version, details: {}, failure: { tab: 'documents', error } }),
    error,
    blocked,
    retry: () => setState((previous) => ({ ...previous, failure: undefined })),
  };
}
