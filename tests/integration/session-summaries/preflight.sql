begin read only;
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
    or to_regprocedure('public.focusroom_aal_allowed()') is null
    or to_regprocedure('public.finish_focusroom_session(uuid)') is null
    or to_regprocedure('focusroom_security.room_connection_valid(focusroom_security.room_connections)') is null
    or to_regclass('focusroom_security.room_board') is null
    or to_regclass('public.room_messages') is null
    or to_regprocedure('public.reserve_focusroom_quota(uuid,text,integer)') is null
    then raise exception 'Verify staging identity, collaboration, authentication and quota prerequisites'; end if;
  if to_regclass('focusroom_security.session_summaries') is not null
    or exists (select from pg_proc where pronamespace in ('public'::regnamespace,'focusroom_security'::regnamespace)
      and proname in ('summary_window','focusroom_session_summaries','publish_focusroom_session_summary'))
    or exists (select from focusroom_security.quota_policy where operation='session_summary')
    then raise exception 'Summary objects or quota already exist. Inspect and resume from postflight.'; end if;
end $$;
commit;
