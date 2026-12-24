-- Isolated staging only, with paid traffic idle. Preserve previously consumed units.
begin;
do $$
begin
  if statement_timestamp() at time zone 'UTC' >=
    date_trunc('day', statement_timestamp() at time zone 'UTC') + interval '23 hours 58 minutes' then
    raise exception 'Run the synthetic quota suite after the UTC day rolls over';
  end if;
end $$;
update focusroom_security.quota_policy p
set global_daily_units = 3 + coalesce((
  select w.units from focusroom_security.quota_global_window w
  where w.operation = p.operation and w.day_start = (statement_timestamp() at time zone 'UTC')::date
), 0)
where p.operation in ('room_ai', 'note_summary', 'doubt_solver', 'document');
update focusroom_security.quota_application_policy p
set daily_units = 3 + coalesce((
  select w.units from focusroom_security.quota_application_window w
  where w.day_start = (statement_timestamp() at time zone 'UTC')::date
), 0)
where p.singleton;
commit;
