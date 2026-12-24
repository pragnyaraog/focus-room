begin read only;
do $$
declare
  relation text;
  app_role text;
  routine record;
begin
  foreach relation in array array['session_summaries'] loop
    if not (select relrowsecurity from pg_class where oid = ('focusroom_security.' || relation)::regclass)
      then raise exception 'Summary table lacks RLS'; end if;
    foreach app_role in array array['anon','authenticated','service_role'] loop
      if has_table_privilege(app_role, 'focusroom_security.' || relation, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        then raise exception 'Direct app access to summary table'; end if;
    end loop;
  end loop;
  for routine in select * from (values
    ('public.focusroom_session_summaries(text,uuid,uuid)', 'authenticated', 'jsonb'),
    ('public.publish_focusroom_session_summary(uuid,text,uuid,timestamptz,text,boolean,jsonb,jsonb)', 'service_role', 'uuid'),
    ('focusroom_security.summary_window(uuid,uuid,timestamptz,boolean)', null, 'jsonb')
  ) as expected(signature, grantee, result_type) loop
    if not exists (
      select 1 from pg_catalog.pg_proc p where p.oid = routine.signature::regprocedure
        and p.prorettype = routine.result_type::regtype
        and p.prosecdef
        and p.proconfig @> array['search_path=""']
    ) then raise exception 'Unexpected function configuration for %', routine.signature; end if;
    foreach app_role in array array['anon','authenticated','service_role'] loop
      if has_function_privilege(app_role, routine.signature, 'EXECUTE')
          is distinct from coalesce(app_role = routine.grantee, false)
        then raise exception 'Unexpected execute privilege for % on %', app_role, routine.signature; end if;
    end loop;
  end loop;
  if not exists (select 1 from focusroom_security.quota_policy where operation='session_summary'
      and requires_global_cap and minute_requests=2 and daily_units=10) then raise exception 'Invalid policy'; end if;
end $$;
commit;
