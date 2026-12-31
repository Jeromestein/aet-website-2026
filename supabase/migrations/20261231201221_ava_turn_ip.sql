-- Private backend storage only. Never include this field in history or usage views.
alter table aet_ava.turns add column client_ip inet;

-- Keep quota checks, recording and the retention choice in one round trip.
-- The original reservation still applies the 90-day default to protected chats.
create function aet_ava.reserve_unmasked(
  visitor uuid, ip_key text, visitor_key text, thread uuid, turn_no integer,
  lang text, page_path text, body text, model_name text, version_tag text, address inet
) returns table (conversation uuid, turn_id uuid, history jsonb, site_count integer)
language plpgsql security invoker set search_path = '' as $$
begin
  if address is null then raise exception 'Missing client address'; end if;
  select r.conversation, r.turn_id, r.history, r.site_count
    into strict conversation, turn_id, history, site_count
    from aet_ava.reserve(visitor, ip_key, visitor_key, thread, turn_no,
      lang, page_path, body, model_name, version_tag) r;
  if thread is null then
    update aet_ava.conversations set expires_at = 'infinity' where id = conversation;
  end if;
  update aet_ava.turns set client_ip = address where id = turn_id;
  return next;
end;
$$;

revoke all on function aet_ava.reserve_unmasked from public, anon, authenticated, service_role;
do $$
begin
  if exists (select from pg_roles where rolname = 'aet_runtime' and not rolsuper and not rolbypassrls) then
    grant execute on function aet_ava.reserve_unmasked to aet_runtime;
  end if;
end;
$$;
