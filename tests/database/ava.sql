-- Run on an isolated local fixture with psql -v ON_ERROR_STOP=1.
-- The time-window seeds assume a fresh database. All changes roll back.
begin;
set local role aet_runtime;
do $$
declare
  v uuid := gen_random_uuid();
  foreign_visitor uuid := gen_random_uuid();
  ip text := repeat('a',64);
  tag text := repeat('b',64);
  cid uuid;
  row_data record;
  rule record;
begin
  if exists (select from aet_ava.turns) or exists (select from aet_ava.rate_limits)
     then raise exception 'Expected an empty fixture'; end if;
  for n in 1..3 loop
    select * into row_data from aet_ava.reserve(v,ip,tag,cid,n,'zh','/zh','synthetic','model','version');
    cid := row_data.conversation;
    assert jsonb_array_length(row_data.history) = n-1;
    assert row_data.site_count = n;
    update aet_ava.turns set answer='answer',status='completed',input_tokens=100, output_tokens=20,
      estimated_usd=0.000382 where id=row_data.turn_id;
  end loop;
  assert (select count(*) from aet_ava.conversations)=1;
  assert (select bool_and(client_ip is null) from aet_ava.turns);
  assert (select expires_at=started_at+interval '90 days' from aet_ava.conversations);
  assert (select completed=3 and input_tokens=300 and unpriced=0 from aet_ava.daily_usage);
  for n in 1..3 loop
    begin
      perform aet_ava.reserve(case when n=1 then foreign_visitor else v end,ip,tag,cid,
        case when n=1 then 2 when n=2 then 3 else 4 end,'zh',null,'test','model','version');
      raise exception 'Expected invalid owner, duplicate or fourth turn';
    exception when sqlstate 'AV409' then null;
    end;
  end loop;
  for rule in select * from (values ('ip_minute',10),('visitor_day',15),('ip_day',50),('site_day',200)) as r(kind,cap)
  loop
    update aet_ava.rate_limits set request_count=case when scope=rule.kind then rule.cap-1 else 1 end;
    perform aet_ava.reserve(v,ip,tag,null,1,'en',null,'test','model','version');
    begin
      perform aet_ava.reserve(v,ip,tag,null,1,'en',null,'denied','model','version');
      raise exception 'Expected rejection for %',rule.kind;
    exception when sqlstate 'AV429' then null;
    end;
    assert (select bool_and(request_count=case when scope=rule.kind then rule.cap else 2 end) from aet_ava.rate_limits);
    assert not exists (select from aet_ava.turns where question='denied');
  end loop;
  update aet_ava.conversations set expires_at=now()-interval '1 day' where id=cid;
  update aet_ava.rate_limits set expires_at=now()-interval '1 minute';
  update aet_ava.turns set created_at=now()-interval '10 minutes' where status='pending';
  perform aet_ava.cleanup();
  assert not exists (select from aet_ava.rate_limits);
  assert not exists (select from aet_ava.turns where conversation_id=cid);
  assert (select count(*) from aet_ava.turns where status='interrupted')=4;
  assert (select sum(unpriced) from aet_ava.daily_usage)=4;
  select * into row_data from aet_ava.reserve_unmasked(v,ip,tag,null,1,'en',null,
    'test@example.invalid','model','version','192.0.2.1');
  cid := row_data.conversation;
  assert (select expires_at='infinity' from aet_ava.conversations where id=cid);
  assert (select client_ip='192.0.2.1' from aet_ava.turns where id=row_data.turn_id);
  update aet_ava.turns set answer='answer',status='completed' where id=row_data.turn_id;
  select * into row_data from aet_ava.reserve_unmasked(v,ip,tag,cid,2,'en',null,
    'follow-up','model','version','2001:db8::1');
  assert row_data.history='[{"question":"test@example.invalid","answer":"answer"}]'::jsonb;
  assert (select client_ip='2001:db8::1' from aet_ava.turns where id=row_data.turn_id);
  assert not exists (select from aet_ava.daily_usage d where to_jsonb(d) ? 'client_ip');
  perform aet_ava.cleanup();
  assert (select count(*) from aet_ava.turns where conversation_id=cid)=2;
end;
$$;
rollback;
