-- Run with psql only on an expressly authorized disposable database after
-- installing 05-ai-quota.draft.sql. All synthetic reservations roll back.
begin;
set local statement_timeout = '10s';
do $$
begin
  if current_database() <> 'focusroom_phase2_test' then
    raise exception 'Expected the explicitly provisioned disposable database';
  end if;
  if has_function_privilege('anon', 'public.reserve_focusroom_quota(uuid,text,integer)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.reserve_focusroom_quota(uuid,text,integer)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.reserve_focusroom_quota(uuid,text,integer)', 'EXECUTE') then
    raise exception 'Quota RPC execution grants differ from the contract';
  end if;
end;
$$;

update focusroom_security.quota_policy set global_daily_units = 2 where operation = 'room_ai';
do $$
declare
  first_actor uuid := '00110000-0000-4000-8000-000000000001';
  second_actor uuid := '00110000-0000-4000-8000-000000000002';
begin
  if not public.reserve_focusroom_quota(first_actor, 'room_ai', 2)
     or public.reserve_focusroom_quota(second_actor, 'room_ai', 2) then
    raise exception 'Global quota did not cap reservations';
  end if;
  if exists (select 1 from focusroom_security.quota_actor_window
             where actor = second_actor and operation = 'room_ai') then
    raise exception 'Global denial failed to roll back the actor debit';
  end if;

  for i in 1..5 loop
    if not public.reserve_focusroom_quota(first_actor, 'room_code', 1) then
      raise exception 'Valid per-minute allowance was denied';
    end if;
  end loop;
  if public.reserve_focusroom_quota(first_actor, 'room_code', 1) then
    raise exception 'Minute quota exceeded';
  end if;
  update focusroom_security.quota_actor_window
  set minute_start = statement_timestamp() - interval '1 minute',
      day_start = (statement_timestamp() at time zone 'UTC')::date - 1,
      day_units = 30
  where actor = first_actor and operation = 'room_code';
  if not public.reserve_focusroom_quota(first_actor, 'room_code', 1) then
    raise exception 'Expired minute and day windows did not reset';
  end if;
end;
$$;
rollback;
