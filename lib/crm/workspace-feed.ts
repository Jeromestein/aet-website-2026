import 'server-only';
import { createHash } from 'node:crypto';
import type { PendingQuery, Sql, TransactionSql } from 'postgres';
import { z } from 'zod';
import type { Row } from '../preeval/db';
import { AppError } from '../preeval/domain';
import { completionFor } from './completion';
import { WORKSPACE_BATCH_SIZE, type WorkspaceBatch, type WorkspaceRow } from './contracts';
import { officeNames, workspaceQuery } from './workspace-query';

type DB = Sql | TransactionSql;
export type WorkspaceProjector<T> = (
  sql: DB,
  records: PendingQuery<Row[]>,
  raw: Record<string, string>,
  staff: Row,
  preview: boolean,
  history?: boolean,
) => Promise<T>;

const cursorSchema = z.object({
  scope: z.string(),
  id: z.uuid(),
  kind: z.enum(['formal', 'external', 'preeval']),
  time: z.iso.datetime({ offset: true }).nullable(),
  name: z.string(),
});

export function feedOptions(raw: Record<string, string>, staff: Row) {
  const { after, ...params } = raw;
  const query = workspaceQuery
    .omit({ page: true, export: true })
    .extend({
      view: z.enum(['applications', 'formal', 'equivalency']).default('applications'),
    })
    .parse(params);
  const offices: string[] = staff.offices || officeNames;
  const includeUnassigned = staff.offices ? Boolean(staff.include_unassigned) : true;
  if (
    query.office !== 'all' &&
    !(query.office === 'unassigned' ? includeUnassigned : offices.includes(query.office))
  )
    throw new AppError('access_denied', 403);
  const scope = createHash('sha256')
    .update(JSON.stringify([query, staff.email, [...offices].sort(), includeUnassigned]))
    .digest('base64url');
  let cursor: z.infer<typeof cursorSchema> | null = null;
  if (after !== undefined) {
    try {
      if (after.length > 8192) throw new Error();
      cursor = cursorSchema.parse(JSON.parse(Buffer.from(after, 'base64url').toString()));
      if (cursor.scope !== scope) throw new Error();
    } catch {
      throw new AppError('invalid_request', 400);
    }
  }
  return { query, scope, cursor, offices, includeUnassigned };
}
export type FeedOptions = ReturnType<typeof feedOptions>;

function feedTime(sql: DB, { query }: FeedOptions) {
  return query.sort === 'oldest'
    ? sql`coalesce(created_at,'infinity'::timestamptz)`
    : sql`coalesce(created_at,'-infinity'::timestamptz)`;
}
function feedOrder(sql: DB, opts: FeedOptions) {
  return sql`${opts.query.sort === 'name' ? sql`lower(name),` : sql``}
    ${feedTime(sql, opts)} ${opts.query.sort === 'oldest' ? sql`asc` : sql`desc`}, kind, id`;
}
function feedBoundary(sql: DB, opts: FeedOptions) {
  const { query, cursor } = opts;
  if (!cursor) return sql`true`;
  const key = feedTime(sql, opts);
  const time = sql`${cursor.time ?? (query.sort === 'oldest' ? 'infinity' : '-infinity')}::text::timestamptz`;
  const next = sql`(${key} ${query.sort === 'oldest' ? sql`>=` : sql`<=`} ${time}
    and (${key} <> ${time} or (kind,id) > (${cursor.kind}::text,${cursor.id}::uuid)))`;
  return query.sort === 'name'
    ? sql`(lower(name) > ${cursor.name} or (lower(name) = ${cursor.name} and ${next}))`
    : next;
}

// Filter on demand so unsearched batches never aggregate education for the search predicate.
function feedWhere(sql: DB, options: FeedOptions) {
  const { query, offices, includeUnassigned } = options;
  const pattern = '%' + query.q.replace(/[\\%_]/g, '\\$&') + '%';
  return sql`(office=any(${offices}::text[]) or office is null and ${includeUnassigned})
    and ${query.office === 'all' ? sql`true` : query.office === 'unassigned' ? sql`office is null` : sql`office=${query.office}`}
    and ${query.view === 'applications' ? sql`true` : query.view === 'formal' ? sql`kind in ('formal','external')` : sql`kind='preeval'`}
    and ${
      {
        all: sql`true`,
        paid: sql`payment_status='paid'`,
        completed: sql`status='completed'`,
        processing: sql`status in ('processing','reviewing')`,
        attention: sql`attention`,
      }[query.filter]
    }
    and ${query.q ? sql`concat_ws(' ',name,email,id::text,service,office,educations::text,case office when 'Boston' then 'BOS' when 'New York' then 'NYC' when 'Miami' then 'MIA' when 'San Francisco' then 'SF' when 'Los Angeles' then 'LA' end) ilike ${pattern}` : sql`true`}
    and ${feedBoundary(sql, options)}`;
}

export function workspaceBatchQuery(
  sql: DB,
  records: PendingQuery<Row[]>,
  opts: FeedOptions,
  includesHistory: boolean,
  liveData: boolean,
) {
  const order = feedOrder(sql, opts);
  const where = feedWhere(sql, opts);
  function candidates(kind: 'formal' | 'external' | 'preeval') {
    if (opts.query.sort === 'name')
      return sql`(select kind,id,created_at,name from eligible
      where kind=${kind} and ${where} order by ${order} limit ${WORKSPACE_BATCH_SIZE + 1})`;
    const table = {
      formal: 'fce_applications',
      external: 'fce_external_orders',
      preeval: 'aet_core_applications',
    }[kind];
    const office = kind === 'preeval' ? sql`null::text` : sql`office`;
    const candidateWhere =
      !opts.query.q && opts.query.filter === 'all'
        ? where
        : sql`${feedBoundary(sql, opts)} and exists(select from eligible r where r.kind=b.kind and r.id=b.id and ${where})`;
    return sql`(select kind,id,created_at,''::text as name from
      (select ${kind}::text as kind,id,created_at,${office} as office from public.${sql(table)}) b
      where ${candidateWhere} order by ${order} limit ${WORKSPACE_BATCH_SIZE + 1})`;
  }
  // Each live source can seek independently in its chronological index.
  const keys = liveData
    ? sql`${candidates('formal')} union all ${candidates('external')} union all ${candidates('preeval')}`
    : sql`select kind,id,created_at,name from eligible where ${where}`;
  const eligible = sql`select r.*, ${
    liveData
      ? sql`status not in ('completed','cancelled') and (status='submitted' or payment_status<>'paid')`
      : sql`status not in ('completed','cancelled') and (status in ('submitted','reviewing','needs_information')
          or payment_status in ('unpaid','pending') or (kind='formal' and ${includesHistory ? sql`not historical` : sql`true`} and jsonb_array_length(files)=0))`
  } attention
      from (${records}) r`;
  // A security-definer history function has already selected its own 21 candidates.
  // Evaluate it once when merging the two sources, including on older deployments.
  return includesHistory
    ? sql`
    with eligible as (${eligible}), batch as (
      select *,lower(name) as sort_name from eligible where ${where}
      order by ${order} limit ${WORKSPACE_BATCH_SIZE + 1}
    ) select coalesce(jsonb_agg(to_jsonb(batch) order by ${order}),'[]') as rows from batch`
    : sql`
    with eligible as not materialized (${eligible}), keys as materialized (
      select * from (${keys}) candidates order by ${order} limit ${WORKSPACE_BATCH_SIZE + 1}
    ), visible as (
      select * from keys order by ${order} limit ${WORKSPACE_BATCH_SIZE}
    ), batch as (
      select e.*,lower(e.name) as sort_name from visible k cross join lateral (
        select * from eligible r where r.kind=k.kind and r.id=k.id limit 1
      ) e
    ) select coalesce(jsonb_agg(to_jsonb(batch) order by ${order}),'[]') as rows,
      (select count(*) > ${WORKSPACE_BATCH_SIZE} from keys) as has_more from batch`;
}

export async function projectWorkspaceBatch(
  sql: DB,
  records: PendingQuery<Row[]>,
  raw: Record<string, string>,
  staff: Row,
  cloudPreview: boolean,
  includesHistory = false,
  liveData = false,
): Promise<WorkspaceBatch> {
  const opts = feedOptions(raw, staff);
  const [result] = await workspaceBatchQuery(sql, records, opts, includesHistory, liveData);
  const selected: Row[] = result.rows.slice(0, WORKSPACE_BATCH_SIZE);
  const last = selected.at(-1);
  const nextCursor =
    last && (result.has_more || result.rows.length > WORKSPACE_BATCH_SIZE)
      ? Buffer.from(
          JSON.stringify({
            scope: opts.scope,
            id: last.id,
            kind: last.kind,
            time: last.created_at,
            name: opts.query.sort === 'name' ? last.sort_name : '',
          }),
        ).toString('base64url')
      : null;
  const now = new Date();
  const rows = selected.map(({ sort_name, timing, ...row }) => ({
    ...row,
    ...(row.kind === 'formal' && !timing?.unavailable ? { paid_at: timing?.paid_at ?? null } : {}),
    completion: timing
      ? completionFor(
          row.kind,
          { ...timing, status: row.status },
          now,
          row.historical || liveData ? undefined : row.office,
        )
      : null,
  })) as WorkspaceRow[];
  return {
    rows,
    nextCursor,
    staff: { email: staff.email, offices: opts.offices, includeUnassigned: opts.includeUnassigned },
    cloudPreview,
    ...(liveData ? { liveData: true } : {}),
  };
}
