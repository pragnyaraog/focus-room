-- One real indexing path with mocked embeddings (1 unit), three mocked turns
-- (12 units), and one no-quota clarification. Browser creates a fresh actor.
begin read only;
do $$
declare
  utc_day date := (statement_timestamp() at time zone 'UTC')::date;
  op record;
  remaining integer;
begin
  for op in select * from (values ('document', 1, 1), ('doubt_solver', 16, 3)) as v(name, units, requests) loop
    if not exists (
      select 1 from focusroom_security.quota_policy p
      left join focusroom_security.quota_global_window w on w.operation = p.operation and w.day_start = utc_day
      where p.operation = op.name and p.minute_requests >= op.requests and p.daily_units >= op.units
        and p.global_daily_units - coalesce(w.units, 0) >= op.units
    ) then raise exception 'Insufficient local % quota headroom for tutoring browser test', op.name; end if;
  end loop;
  select p.daily_units - coalesce(w.units, 0) into remaining
  from focusroom_security.quota_application_policy p
  left join focusroom_security.quota_application_window w on w.day_start = utc_day
  where p.singleton;
  if coalesce(remaining, 0) < 16 then
    raise exception 'Tutoring browser test requires 16 remaining shared application units';
  end if;
end $$;
commit;
