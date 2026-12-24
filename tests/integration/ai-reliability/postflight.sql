begin read only;
do $$
declare
  app_role text;
  rpc regprocedure := 'public.focusroom_check_ingestion(uuid,uuid,boolean)'::regprocedure;
  quota regprocedure := 'public.reserve_focusroom_quota(uuid,text,integer)'::regprocedure;
  target regclass := 'focusroom_security.extraction_window'::regclass;
  idx text;
begin
  if current_database()<>'postgres' or current_user<>'postgres'
    or not (select relrowsecurity from pg_class where oid=target)
    or not exists(select from pg_proc where oid=rpc and prosecdef and prorettype='boolean'::regtype
        and proconfig @> array['search_path=""'])
    or public.focusroom_check_ingestion(null,null,true) is distinct from false
    then raise exception 'Unexpected ingestion boundary'; end if;
  foreach app_role in array array['anon','authenticated','service_role'] loop
    if has_table_privilege(app_role,target,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      or has_function_privilege(app_role,rpc,'EXECUTE') is distinct from (app_role='authenticated')
      or has_function_privilege(app_role,quota,'EXECUTE') is distinct from (app_role='service_role')
      then raise exception 'Unexpected grants for %', app_role; end if;
  end loop;
  foreach idx in array array['focusroom_security.quiz_attempts_latest_complete',
    'focusroom_security.flashcard_reviews_card_revision','focusroom_security.session_summaries_actor_cutoff',
    'public.study_sessions_actor_finished'] loop
    if not exists(select from pg_index where indexrelid=to_regclass(idx) and indisvalid)
      then raise exception 'Missing index %',idx; end if;
  end loop;
  if (select count(*) from focusroom_security.quota_policy where requires_global_cap and operation in
    ('document','doubt_solver','room_ai','note_summary','quiz_generation','flashcard_generation',
     'study_note_generation','session_summary'))<>8
    then raise exception 'Missing AI budget policies'; end if;
end $$;
commit;
