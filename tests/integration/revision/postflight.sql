begin;
do $$
declare
  app_role text;
  rpc regprocedure := 'public.focusroom_daily_revision(text,boolean,date)'::regprocedure;
  target regclass := 'focusroom_security.revision_completions'::regclass;
begin
  if not (select relrowsecurity from pg_class where oid=target) then raise exception 'Missing RLS'; end if;
  if not exists (select from pg_proc where oid=rpc and prosecdef and prorettype='jsonb'::regtype
    and proconfig @> array['search_path=""']) then raise exception 'Unexpected revision function'; end if;
  foreach app_role in array array['anon','authenticated','service_role'] loop
    if has_table_privilege(app_role,target,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      or has_function_privilege(app_role,rpc,'EXECUTE') is distinct from (app_role='authenticated')
      then raise exception 'Unexpected revision grants for %', app_role; end if;
  end loop;
  if public.focusroom_daily_revision()->>'status' is distinct from 'unavailable'
    then raise exception 'No identity must fail closed'; end if;
end $$;
rollback;
