-- A malformed PDF consumes one parser attempt and no provider units.
begin read only;
do $$
begin
  if to_regprocedure('public.focusroom_check_ingestion(uuid,uuid,boolean)') is null
    or not exists(select from focusroom_security.quota_policy where operation='document' and minute_requests>=1)
    then raise exception 'Missing parser admission'; end if;
end $$;
commit;
