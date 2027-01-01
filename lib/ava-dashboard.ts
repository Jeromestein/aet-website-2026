import 'server-only';
import { z } from 'zod';
import { avaDatabase } from './ava-records';
import type { AvaWidget } from './ava-reply';

// Older dashboard tabs sent UTC dates without a zone.
const browserZone = z.string().max(80).regex(/^[A-Za-z][A-Za-z0-9_+/-]*$/).refine(zone => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch { return false; }
}).default('UTC');

const filters = z.strictObject({
  from: z.iso.date(), to: z.iso.date(), page: z.int().min(1).max(10000),
  timeZone: browserZone,
  query: z.string().trim().max(120),
  locale: z.enum(['', 'en', 'zh', 'es']),
  status: z.enum(['', 'completed', 'pending', 'interrupted', 'failed']),
}).refine(({ from, to }) => from <= to && Date.parse(to) - Date.parse(from) <= 365 * 86400000);

export const dashboardRequest = z.union([filters, z.strictObject({ id: z.uuid() })]);
export type Filters = z.infer<typeof filters>;
export type Activity = { day: string; conversations: number; cost: number | null };
export type Summary = {
  conversations: number; messages: number; tokens: number; cost: number | null;
  unpriced: number; latency: number | null; today: number; limit: number;
  daily: Activity[];
  rows: {
    id: string; time: string; locale: string; ip: string | null; question: string;
    turns: number; status: string; cost: number | null;
  }[];
  pages: number;
};
export type Message = {
  time: string; ip: string | null; locale: string; path: string | null; model: string; status: string;
  question: string; answer: string | null; application: string | null;
  widget: AvaWidget | { tool: 'offices'; office: string | null } | null;
  input: number | null; output: number | null; cached: number | null; cost: number | null;
  first: number | null; duration: number | null;
};

// Read one page of summaries. Never send full transcripts or visitor IDs with it.
export async function overview({ from, to, timeZone, page, query, locale, status }: Filters): Promise<Summary> {
  const sql = avaDatabase();
  const size = 25;
  const [data] = await sql<Summary[]>`
    with activity as (
      select t.conversation_id as id, t.created_at, c.locale, t.question, t.status,
        host(t.client_ip) as ip, t.input_tokens, t.output_tokens, t.estimated_usd, t.first_token_ms,
        ${query ? sql`strpos(lower(concat_ws(' ', t.question, t.answer, host(t.client_ip))), lower(${query})) > 0` : sql`true`} as matches
      from aet_ava.turns t join aet_ava.conversations c on c.id=t.conversation_id
      where t.created_at >= (${from}::date::timestamp at time zone ${timeZone}::text)
        and t.created_at < ((${to}::date + 1)::timestamp at time zone ${timeZone}::text)
        ${locale ? sql`and c.locale=${locale}` : sql``}
    ), sessions as (
      select id, max(created_at) as time, locale, count(*) as turns,
        (array_agg(ip order by created_at desc))[1] as ip,
        left((array_agg(question order by created_at))[1], 100) as question,
        (array_agg(status order by created_at desc))[1] as status,
        case when count(estimated_usd)=count(*) then sum(estimated_usd) end as cost
      from activity group by id, locale having bool_or(matches)
    ), selected as (
      select * from sessions ${status ? sql`where status=${status}` : sql``}
    ), counted as (
      select a.* from activity a join selected s using (id)
    ), daily as (
      select (created_at at time zone ${timeZone}::text)::date as day, count(distinct id) as conversations,
        sum(estimated_usd) as cost from counted group by 1
    ), results as (
      select * from selected order by time desc, id limit ${size} offset ${(page - 1) * size}
    )
    select (select count(*)::int from selected) as conversations,
      (select ceil(count(*)::numeric / ${size})::int from selected) as pages,
      count(*)::int as messages, round(avg(first_token_ms))::int as latency,
      coalesce(sum(coalesce(input_tokens,0)+coalesce(output_tokens,0)),0)::float8 as tokens,
      sum(estimated_usd)::float8 as cost, count(*) filter (where estimated_usd is null)::int as unpriced,
      coalesce((select request_count from aet_ava.rate_limits where scope='site_day'
        and window_start = date_trunc('day', now(), 'UTC')),0) as today,
      200 as "limit",
      coalesce((select jsonb_agg(d order by day) from daily d), '[]') as daily,
      coalesce((select jsonb_agg(r order by time desc, id) from results r), '[]') as rows
    from counted`;
  return data;
}

export async function conversation(id: string) {
  const sql = avaDatabase();
  return sql<Message[]>`
    select t.created_at as time, host(t.client_ip) as ip, c.locale, c.entry_path as path, t.model,
      t.status, t.question, t.answer, t.application, t.widget, t.input_tokens as input,
      t.output_tokens as output, t.cached_tokens as cached, t.estimated_usd::float8 as cost,
      t.first_token_ms as first, t.duration_ms as duration
    from aet_ava.turns t join aet_ava.conversations c on c.id=t.conversation_id
    where c.id=${id} order by t.turn_number`;
}
