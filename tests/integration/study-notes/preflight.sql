begin read only;
do $$
begin
  if to_regprocedure('public.focusroom_aal_allowed()') is null
     or to_regprocedure('focusroom_security.doubt_live_source(uuid,uuid,uuid[],uuid)') is null
     or to_regprocedure('public.prepare_focusroom_quiz(uuid[])') is null
     or to_regprocedure('public.list_focusroom_quiz_documents()') is null
     or to_regprocedure('public.reserve_focusroom_quota(uuid,text,integer)') is null then
    raise exception 'Apply and verify the existing quiz, document and quota migrations first';
  end if;
  if exists (
    select 1 from pg_catalog.pg_class c
    where c.relnamespace = 'focusroom_security'::regnamespace
      and starts_with(c.relname::text, 'study_note')
  ) or exists (
    select 1 from pg_catalog.pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'focusroom_security'::regnamespace)
      and p.proname::text like '%study_note%'
  ) or exists (
    select 1 from focusroom_security.quota_policy where operation = 'study_note_generation'
  ) then raise exception 'Study note objects or policy exist. Stop and inspect before applying.'; end if;
  raise notice 'No study_note relations, functions or quota policy remain in this database';
end $$;
commit;
