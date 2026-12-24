-- PROPOSAL ONLY. Review in a disposable database. This adds new objects.
begin;

create schema if not exists focusroom_security;
revoke all on schema focusroom_security from public, anon, authenticated;

create table focusroom_security.quota (
  actor uuid not null,
  operation text not null,
  minute_start timestamptz not null,
  day_start timestamptz not null,
  minute_requests integer not null default 0,
  day_units integer not null default 0,
  primary key (actor, operation)
);
alter table focusroom_security.quota enable row level security;
revoke all on focusroom_security.quota from public, anon, authenticated;

create function public.reserve_focusroom_quota(p_actor uuid, p_operation text, p_units integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_minute timestamptz := date_trunc('minute', statement_timestamp());
  current_day timestamptz := date_trunc('day', statement_timestamp(), 'UTC');
  requests_per_minute integer;
  units_per_day integer;
  accepted boolean;
begin
  case p_operation
    when 'room_code' then requests_per_minute := 5; units_per_day := 30;
    when 'room_ai' then requests_per_minute := 6; units_per_day := 80;
    when 'note_summary' then requests_per_minute := 3; units_per_day := 48;
    when 'doubt_solver' then requests_per_minute := 6; units_per_day := 90;
    when 'document' then requests_per_minute := 2; units_per_day := 60;
    else return false;
  end case;
  if p_actor is null or p_units is null or p_units < 1 or p_units > units_per_day then
    return false;
  end if;

  -- ON CONFLICT serializes and rechecks concurrent reservations for this key.
  insert into focusroom_security.quota as quota
    (actor, operation, minute_start, day_start, minute_requests, day_units)
  values (p_actor, p_operation, current_minute, current_day, 1, p_units)
  on conflict (actor, operation) do update set
    minute_start = greatest(quota.minute_start, excluded.minute_start),
    day_start = greatest(quota.day_start, excluded.day_start),
    minute_requests = case when quota.minute_start < excluded.minute_start then 1 else quota.minute_requests + 1 end,
    day_units = case when quota.day_start < excluded.day_start then p_units else quota.day_units + p_units end
  where (quota.minute_start < excluded.minute_start or quota.minute_requests < requests_per_minute)
    and (quota.day_start < excluded.day_start or quota.day_units + p_units <= units_per_day)
  returning true into accepted;

  return coalesce(accepted, false);
end;
$$;

revoke all on function public.reserve_focusroom_quota(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_focusroom_quota(uuid, text, integer) to service_role;

commit;
