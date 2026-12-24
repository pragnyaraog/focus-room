-- Two mocked turns (ask and regenerate) reserve four units each. Fresh actor.
begin read only;
do $$
declare
  utc_day date := (statement_timestamp() at time zone 'UTC')::date;
  actor_minutes integer;
  actor_units integer;
  operation_remaining integer;
  application_remaining integer;
begin
  select p.minute_requests, p.daily_units, p.global_daily_units - coalesce(w.units, 0)
    into actor_minutes, actor_units, operation_remaining
  from focusroom_security.quota_policy p
  left join focusroom_security.quota_global_window w on w.operation = p.operation and w.day_start = utc_day
  where p.operation = 'doubt_solver';
  select p.daily_units - coalesce(w.units, 0) into application_remaining
  from focusroom_security.quota_application_policy p
  left join focusroom_security.quota_application_window w on w.day_start = utc_day
  where p.singleton;
  if coalesce(actor_minutes, 0) < 2 or coalesce(actor_units, 0) < 8
     or coalesce(operation_remaining, 0) < 8 or coalesce(application_remaining, 0) < 8 then
    raise exception 'Two mocked browser turns require eight remaining units and two actor requests per minute';
  end if;
end $$;
commit;
