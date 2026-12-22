'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PaidAtResult } from '@/lib/crm/paid-at';
import type { AmountResult } from '@/lib/crm/due-amount';
import type { PaymentResult } from '@/lib/crm/payment-status';
import type { StatusResult } from '@/lib/crm/application-status';
import type { CaseReference, WorkspaceBatch, WorkspaceSnapshot } from '@/lib/crm/contracts';
import { request, WorkspaceError, errorMessage } from './ui';

type Results = WorkspaceSnapshot | WorkspaceBatch;
function needsAttention({ status, payment_status }: Pick<StatusResult, 'status' | 'payment_status'>) {
  return !['completed', 'cancelled'].includes(status) &&
    (['submitted', 'reviewing', 'needs_information'].includes(status) || ['unpaid', 'pending'].includes(payment_status));
}
export function useWorkspaceResults(query: string, revision: number, scroll: boolean) {
  const [snapshot, setSnapshot] = useState<Results | null>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [moreError, setMoreError] = useState(''),
    [appending, setAppending] = useState(false);
  const active = useRef<{ controller: AbortController; url: string; cursor: string | null; busy: boolean } | null>(
    null,
  );
  const url = '/api/staff-workspace?' + query + (scroll ? '&mode=scroll' : '');
  const loadedUrl = useRef<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const session = { controller, url, cursor: null as string | null, busy: false };
    active.current = session;
    // Refreshing the same list after a save must not unmount the open drawer.
    if (loadedUrl.current !== url) setSnapshot(null);
    setLoading(true);
    setError('');
    setMoreError('');
    setAppending(false);
    const timer = setTimeout(async () => {
      try {
        const result = await request<Results>(url, undefined, controller.signal);
        if (controller.signal.aborted) return;
        session.cursor = 'nextCursor' in result ? result.nextCursor : null;
        loadedUrl.current = url;
        setSnapshot(result);
      } catch (err) {
        if (controller.signal.aborted) return;
        setSnapshot(null);
        setError(errorMessage(err));
        if (err instanceof WorkspaceError && err.status === 401) location.assign('/admin/login');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
      active.current = null;
    };
  }, [url, revision]);

  const loadMore = useCallback(async () => {
    const session = active.current;
    if (!session?.cursor || session.url !== url || session.busy) return;
    session.busy = true;
    setAppending(true);
    setMoreError('');
    try {
      const batch = await request<WorkspaceBatch>(
        url + '&after=' + encodeURIComponent(session.cursor),
        undefined,
        session.controller.signal,
      );
      if (session.controller.signal.aborted) return;
      session.cursor = batch.nextCursor;
      setSnapshot((previous) => {
        if (!previous || !('nextCursor' in previous)) return previous;
        const seen = new Set(previous.rows.map((row) => row.kind + row.id));
        return { ...batch, statusAccess: previous.statusAccess, rows: [...previous.rows, ...batch.rows.filter((row) => !seen.has(row.kind + row.id))] };
      });
    } catch (err) {
      if (session.controller.signal.aborted) return;
      setMoreError(errorMessage(err));
      if (err instanceof WorkspaceError && err.status === 401) location.assign('/admin/login');
    } finally {
      session.busy = false;
      if (!session.controller.signal.aborted) setAppending(false);
    }
  }, [url]);
  function patchStatus(target: CaseReference, update: StatusResult) {
    setSnapshot(previous => previous && ({
      ...previous,
      rows: previous.rows.map(row => {
        if (row.id !== target.id || row.kind !== target.kind || !!row.historical !== !!target.historical) return row;
        const closed = ['completed', 'cancelled'].includes(update.status);
        return { ...row, ...update, attention: row.historical ? needsAttention(update) : !closed && update.payment_status !== 'paid',
          completion: closed ? null : row.completion };
      }),
    }));
  }
  function patchPayment(target: CaseReference, result: AmountResult | PaidAtResult | PaymentResult) {
    const patch = 'notice' in result ? { amount: result.amount, updated_at: result.updated_at } : result;
    setSnapshot(previous => previous && ({
      ...previous,
      rows: previous.rows.map(row => {
        if (row.id !== target.id || row.kind !== target.kind || !!row.historical !== !!target.historical) return row;
        const updated = { ...row, ...patch };
        if ('payment_status' in result) updated.attention = needsAttention(updated);
        return updated;
      }),
    }));
  }
  return { snapshot, patchPayment, patchStatus, loading, error, loadMore, appending, moreError };
}
