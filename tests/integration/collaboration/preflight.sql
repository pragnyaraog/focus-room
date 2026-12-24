begin read only;
do $$
begin
  if current_setting('server_version_num')::int / 10000 <> 17 then
    raise exception 'Expected PostgreSQL 17 for this staging rehearsal';
  end if;
  if to_regprocedure('public.focusroom_aal_allowed()') is null
    or to_regprocedure('public.manage_focusroom(uuid,text,integer,uuid,public.member_role)') is null
    or to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then
    raise exception 'Phase 2, Phase 3 and database Broadcast prerequisites are required';
  end if;
  if not has_table_privilege(current_user, 'auth.mfa_factors', 'select')
    or not has_function_privilege(current_user, 'realtime.send(jsonb,text,text,boolean)', 'execute')
    or not has_schema_privilege(current_user, 'realtime', 'usage') then
    raise exception 'Room migration executor cannot validate recipients or dispatch Broadcast';
  end if;
  if not exists (select from pg_class where oid = 'realtime.messages'::regclass and relrowsecurity) then
    raise exception 'Realtime messages must already have RLS enabled';
  end if;
  if exists (select from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'focusroom_security') then
    raise exception 'Internal collaboration schema must not enter the Postgres Changes publication';
  end if;
end;
$$;
select version(), current_user, to_regclass('focusroom_security.room_connections') is not null as phase4_application_present;
select schemaname, tablename, policyname, permissive, cmd
from pg_policies where schemaname = 'realtime' and tablename = 'messages' order by policyname;
commit;
