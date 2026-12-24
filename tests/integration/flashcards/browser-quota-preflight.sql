begin read only;
do $$
declare
  utc_day date := (statement_timestamp() at time zone 'UTC')::date;
  remaining integer;
begin
  if not exists (
    select 1 from focusroom_security.quota_policy p
    left join focusroom_security.quota_global_window w on w.operation = p.operation and w.day_start = utc_day
    where p.operation = 'flashcard_generation' and p.minute_requests >= 1 and p.daily_units >= 3
      and p.global_daily_units - coalesce(w.units, 0) >= 3
  ) then raise exception 'Mocked flashcard generation requires three available flashcard quota units'; end if;
  select p.daily_units - coalesce(w.units, 0) into remaining
  from focusroom_security.quota_application_policy p
  left join focusroom_security.quota_application_window w on w.day_start = utc_day
  where p.singleton;
  if coalesce(remaining, 0) < 3 then raise exception 'Flashcard browser test requires three remaining application units'; end if;
end $$;
commit;
