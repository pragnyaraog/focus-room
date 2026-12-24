-- All cap changes and synthetic usage in this test are uncommitted.
begin;
set local timezone='UTC';
do $$
declare
  test_actor uuid := gen_random_uuid();
  before_global int := coalesce((select units from focusroom_security.quota_global_window
    where operation='document' and day_start=current_date),0);
  before_app int := coalesce((select units from focusroom_security.quota_application_window
    where day_start=current_date),0);
begin
  update focusroom_security.quota_policy set global_daily_units=before_global+2 where operation='document';
  update focusroom_security.quota_application_policy set daily_units=before_app+1 where singleton;
  if public.reserve_focusroom_quota(test_actor,'document',1) is distinct from true then
    raise exception 'Initial reservation failed'; end if;
  if public.reserve_focusroom_quota(test_actor,'document',1) is distinct from false then
    raise exception 'Shared budget bypass'; end if;
  if (select day_units from focusroom_security.quota_actor_window
      where actor=test_actor and operation='document') is distinct from 1
    or (select units from focusroom_security.quota_global_window
      where operation='document' and day_start=current_date) is distinct from before_global+1
    then raise exception 'Denied request debited an earlier ledger'; end if;
end $$;
rollback;
