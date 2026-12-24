-- Paid calls require an approved operation cap and a shared daily application cap.
-- Room-code attempts additionally use a shared cap to bound distributed guessing.
begin;
create schema if not exists focusroom_security;
revoke all on schema focusroom_security from public, anon, authenticated;

create table focusroom_security.quota_policy (
  operation text primary key,
  minute_requests integer not null check (minute_requests > 0),
  daily_units integer not null check (daily_units > 0),
  requires_global_cap boolean not null,
  global_daily_units integer check (global_daily_units > 0)
);
insert into focusroom_security.quota_policy values
  ('room_code', 5, 30, true, 1000),
  ('room_ai', 6, 80, true, null),
  ('note_summary', 3, 48, true, null),
  ('doubt_solver', 6, 90, true, null),
  ('document', 2, 60, true, null);

create table focusroom_security.quota_application_policy (
  singleton boolean primary key default true check (singleton),
  daily_units integer check (daily_units > 0)
);
insert into focusroom_security.quota_application_policy default values;
create table focusroom_security.quota_application_window (
  day_start date primary key,
  units integer not null check (units > 0)
);
alter table focusroom_security.quota_application_policy enable row level security;
alter table focusroom_security.quota_application_window enable row level security;
revoke all on focusroom_security.quota_application_policy, focusroom_security.quota_application_window
  from public, anon, authenticated, service_role;

create table focusroom_security.quota_actor_window (
  actor uuid not null,
  operation text not null references focusroom_security.quota_policy(operation),
  minute_start timestamptz not null,
  day_start date not null,
  minute_count integer not null check (minute_count > 0),
  day_units integer not null check (day_units > 0),
  primary key (actor, operation)
);
create index focusroom_quota_actor_retention on focusroom_security.quota_actor_window(day_start, actor, operation);
create table focusroom_security.quota_global_window (
  day_start date not null,
  operation text not null references focusroom_security.quota_policy(operation),
  units integer not null check (units > 0),
  primary key (day_start, operation)
);
alter table focusroom_security.quota_policy enable row level security;
alter table focusroom_security.quota_actor_window enable row level security;
alter table focusroom_security.quota_global_window enable row level security;
revoke all on focusroom_security.quota_policy, focusroom_security.quota_actor_window,
  focusroom_security.quota_global_window from public, anon, authenticated;

create function public.reserve_focusroom_quota(p_actor uuid, p_operation text, p_units integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  settings focusroom_security.quota_policy%rowtype;
  app_cap integer;
  now_minute timestamptz := pg_catalog.date_trunc('minute', pg_catalog.statement_timestamp());
  utc_day date := (pg_catalog.statement_timestamp() at time zone 'UTC')::date;
begin
  select * into settings from focusroom_security.quota_policy where operation = p_operation;
  if not found or p_actor is null or p_units is null or p_units <= 0 or p_units > settings.daily_units then
    return false;
  end if;
  if settings.requires_global_cap and settings.global_daily_units is null then
    raise exception using errcode = '55000', message = 'Global quota configuration required';
  end if;
  if settings.requires_global_cap and p_units > settings.global_daily_units then
    return false;
  end if;

  if p_operation <> 'room_code' then
    select daily_units into app_cap from focusroom_security.quota_application_policy where singleton;
    if app_cap is null then
      raise exception using errcode = '55000', message = 'Application budget configuration required';
    end if;
    if p_units > app_cap then return false; end if;
  end if;

  -- Lock acquisition order is actor, operation, then application.
  -- The exception block rolls back the actor debit on global exhaustion.
  begin
    insert into focusroom_security.quota_actor_window as existing
      (actor, operation, minute_start, day_start, minute_count, day_units)
    values (p_actor, p_operation, now_minute, utc_day, 1, p_units)
    on conflict (actor, operation) do update set
      minute_start = greatest(existing.minute_start, excluded.minute_start),
      day_start = greatest(existing.day_start, excluded.day_start),
      minute_count = case when existing.minute_start < excluded.minute_start then 1 else existing.minute_count + 1 end,
      day_units = case when existing.day_start < excluded.day_start then p_units else existing.day_units + p_units end
    where (existing.minute_start < excluded.minute_start or existing.minute_count < settings.minute_requests)
      and (existing.day_start < excluded.day_start or existing.day_units <= settings.daily_units - p_units);
    if not found then return false; end if;

    if settings.requires_global_cap then
      insert into focusroom_security.quota_global_window as existing (day_start, operation, units)
      values (utc_day, p_operation, p_units)
      on conflict (day_start, operation) do update set units = existing.units + excluded.units
      where existing.units <= settings.global_daily_units - excluded.units;
      if not found then raise exception using errcode = 'FQ001', message = 'Global quota exhausted'; end if;
    end if;

    if app_cap is not null then
      insert into focusroom_security.quota_application_window as existing (day_start, units)
      values (utc_day, p_units)
      on conflict (day_start) do update set units = existing.units + excluded.units
      where existing.units <= app_cap - excluded.units;
      if not found then raise exception using errcode = 'FQ001', message = 'Application quota exhausted'; end if;
    end if;
    return true;
  exception when sqlstate 'FQ001' then return false;
  end;
end;
$$;
revoke all on function public.reserve_focusroom_quota(uuid,text,integer) from public, anon, authenticated;
grant execute on function public.reserve_focusroom_quota(uuid,text,integer) to service_role;

-- Proposed 30-day retention. Schedule only after the data owner approves it.
-- The owner invokes this job. API roles have no execute privilege.
create function focusroom_security.prune_quota_windows()
returns void
language plpgsql set search_path = ''
as $$
declare
  cutoff date := (pg_catalog.statement_timestamp() at time zone 'UTC')::date - 30;
begin
  with expired as (
    select actor, operation from focusroom_security.quota_actor_window
    where day_start < cutoff order by day_start, actor, operation
    limit 1000 for update skip locked
  )
  delete from focusroom_security.quota_actor_window q using expired e
  where (q.actor, q.operation) = (e.actor, e.operation);
  delete from focusroom_security.quota_global_window where day_start < cutoff;
  delete from focusroom_security.quota_application_window where day_start < cutoff;
end;
$$;
revoke all on function focusroom_security.prune_quota_windows() from public, anon, authenticated, service_role;
commit;
