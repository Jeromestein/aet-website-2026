-- Private production storage. Keep the existing application schema unchanged.
create schema aet_ava;
revoke all on schema aet_ava from public, anon, authenticated, service_role;

create table aet_ava.conversations (
  id uuid primary key default gen_random_uuid(),
  agent text not null default 'customer_service' check (agent = 'customer_service'),
  visitor_id uuid not null,
  locale text not null check (locale in ('en','zh','es')),
  entry_path text check (length(entry_path) <= 128 and entry_path ~ '^/[^?#]*$'),
  started_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days'
);
create index conversations_expiry on aet_ava.conversations(expires_at);

create table aet_ava.turns (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references aet_ava.conversations on delete cascade,
  turn_number smallint not null check (turn_number between 1 and 3),
  unique (conversation_id, turn_number),
  question text not null check (length(question) between 1 and 500),
  answer text check (length(answer) <= 1600),
  model text not null,
  prompt_version text not null,
  application text check (application in ('evaluation','pre-evaluation')),
  widget jsonb check (jsonb_typeof(widget) = 'object'),
  status text not null default 'pending' check (status in ('pending','completed','failed','interrupted')),
  input_tokens integer check (input_tokens >= 0),
  cached_tokens integer check (cached_tokens >= 0),
  cache_write_tokens integer check (cache_write_tokens >= 0),
  cache_write_12h_tokens integer check (cache_write_12h_tokens between 0 and cache_write_tokens),
  output_tokens integer check (output_tokens >= 0),
  estimated_usd numeric(14,7) check (estimated_usd >= 0),
  first_token_ms integer check (first_token_ms >= 0),
  duration_ms integer check (duration_ms >= 0),
  created_at timestamptz not null default now(),
  check (status <> 'completed' or (answer is not null and length(answer) > 0)),
  check (cached_tokens + cache_write_tokens <= input_tokens)
);
create index turns_created on aet_ava.turns(created_at);

create table aet_ava.rate_limits (
  scope text not null check (scope in ('ip_minute','visitor_day','ip_day','site_day')),
  key_hash text not null check (key_hash ~ '^[a-f0-9]{64}$'),
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  expires_at timestamptz not null,
  primary key (scope, key_hash, window_start)
);
create index limits_expiry on aet_ava.rate_limits(expires_at);

-- All four counters and the turn are admitted in a single statement.
-- A refused or conflicting turn rolls back every increment.
create function aet_ava.reserve(
  visitor uuid, ip_key text, visitor_key text, thread uuid, turn_no integer,
  lang text, page_path text, body text, model_name text, version_tag text
) returns table (conversation uuid, turn_id uuid, history jsonb, site_count integer)
language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
  bucket record;
  seen integer;
begin
  if turn_no not between 1 and 3 or (thread is null) <> (turn_no = 1) then
    raise exception using errcode = 'AV409', message = 'Invalid turn';
  end if;
  history := '[]'::jsonb;
  if thread is not null then
    select id into conversation from aet_ava.conversations
      where id = thread and visitor_id = visitor and locale = lang and expires_at > now()
      for update;
    if not found then raise exception using errcode = 'AV409', message = 'Invalid conversation'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('question', question, 'answer', answer)
      order by turn_number), '[]'::jsonb) into history
      from aet_ava.turns where conversation_id = thread and status = 'completed';
    if jsonb_array_length(history) <> turn_no - 1 or exists (
      select 1 from aet_ava.turns where conversation_id = thread and turn_number >= turn_no
    ) then raise exception using errcode = 'AV409', message = 'Turn conflict'; end if;
  end if;

  for bucket in select * from (values
    ('ip_minute', ip_key, 'minute', interval '1 minute', 10),
    ('visitor_day', visitor_key, 'day', interval '1 day', 15),
    ('ip_day', ip_key, 'day', interval '1 day', 50),
    ('site_day', repeat('0',64), 'day', interval '1 day', 200)
  ) as limits(kind, identifier, unit, span, cap)
  loop
    insert into aet_ava.rate_limits as r (scope, key_hash, window_start, request_count, expires_at)
    values (bucket.kind, bucket.identifier, date_trunc(bucket.unit, now()), 1,
      date_trunc(bucket.unit, now()) + bucket.span)
    on conflict (scope, key_hash, window_start) do update
      set request_count = r.request_count + 1 where r.request_count < bucket.cap
    returning request_count into seen;
    if not found then raise exception using errcode = 'AV429', message = 'Quota reached'; end if;
    if bucket.kind = 'site_day' then site_count := seen; end if;
  end loop;
  if thread is null then
    insert into aet_ava.conversations(visitor_id,locale,entry_path)
      values (visitor,lang,page_path) returning id into conversation;
  else
    update aet_ava.conversations set last_activity_at = now() where id = thread;
  end if;
  insert into aet_ava.turns(conversation_id,turn_number,question,model,prompt_version)
    values (conversation,turn_no,body,model_name,version_tag) returning id into turn_id;
  return next;
end;
$$;

create function aet_ava.cleanup() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from aet_ava.rate_limits where expires_at <= now();
  delete from aet_ava.conversations where expires_at <= now();
  update aet_ava.turns set status = 'interrupted'
    where status = 'pending' and created_at < now() - interval '5 minutes';
end;
$$;

create view aet_ava.daily_usage with (security_invoker = true) as
select (created_at at time zone 'UTC')::date as day_utc, model, prompt_version,
  count(*) as attempts, count(*) filter (where status = 'completed') as completed,
  count(*) filter (where status = 'failed') as failed,
  count(*) filter (where status = 'interrupted') as interrupted,
  count(*) filter (where status = 'pending') as pending,
  count(*) filter (where estimated_usd is null) as unpriced,
  sum(input_tokens) as input_tokens, sum(cached_tokens) as cached_tokens,
  sum(cache_write_tokens) as cache_write_tokens, sum(output_tokens) as output_tokens,
  sum(estimated_usd) as estimated_usd,
  percentile_disc(0.9) within group (order by first_token_ms) as first_token_p90_ms,
  percentile_disc(0.9) within group (order by duration_ms) as duration_p90_ms
from aet_ava.turns group by 1,2,3;

alter table aet_ava.conversations enable row level security;
alter table aet_ava.turns enable row level security;
alter table aet_ava.rate_limits enable row level security;
revoke all on all tables in schema aet_ava from public, anon, authenticated, service_role;
revoke all on all functions in schema aet_ava from public, anon, authenticated, service_role;
-- A fresh local Supabase installation may not have the AET backend role yet.
do $$
begin
  if exists (select from pg_roles where rolname = 'aet_runtime' and not rolsuper and not rolbypassrls) then
    grant usage on schema aet_ava to aet_runtime;
    grant select, insert, update, delete on aet_ava.conversations, aet_ava.rate_limits to aet_runtime;
    grant select, insert, update on aet_ava.turns to aet_runtime;
    grant select on aet_ava.daily_usage to aet_runtime;
    grant execute on all functions in schema aet_ava to aet_runtime;
    create policy backend on aet_ava.conversations to aet_runtime using (true) with check (true);
    create policy backend on aet_ava.turns to aet_runtime using (true) with check (true);
    create policy backend on aet_ava.rate_limits to aet_runtime using (true) with check (true);
  end if;
end;
$$;
