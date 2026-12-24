begin read only;
do $$
begin
  if current_database()<>'postgres' or current_user<>'postgres'
    or to_regclass('focusroom_security.document_ingestion') is null
    or to_regclass('focusroom_security.revision_completions') is null
    or to_regprocedure('public.focusroom_daily_revision(text,boolean,date)') is null
    or to_regprocedure('public.reserve_focusroom_quota(uuid,text,integer)') is null
    or to_regprocedure('public.is_room_member(uuid)') is null
    or to_regprocedure('public.focusroom_aal_allowed()') is null
    then raise exception 'Expected isolated FocusRoom database through Phase 5F.5'; end if;
  if to_regclass('focusroom_security.extraction_window') is not null
    or to_regprocedure('public.focusroom_check_ingestion(uuid,uuid,boolean)') is not null
    then raise exception '5G objects present. Inspect and resume at postflight'; end if;
end $$;
commit;
