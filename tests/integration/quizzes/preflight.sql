begin read only;
do $$
begin
  if to_regprocedure('public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)') is null
     or to_regprocedure('focusroom_security.doubt_live_source(uuid,uuid,uuid[],uuid)') is null
     or to_regprocedure('focusroom_security.stamp_doubt_tutoring_context()') is null
     or to_regprocedure('public.reserve_focusroom_quota(uuid,text,integer)') is null
     or to_regprocedure('public.focusroom_aal_allowed()') is null then
    raise exception 'Verify the Phase 0–5E prerequisites before installing quiz functions';
  end if;
  if to_regclass('focusroom_security.quizzes') is not null or exists (
    select 1 from focusroom_security.quota_policy where operation = 'quiz_generation'
  ) then raise exception 'Quiz migration is already present or conflicts with an existing quota policy'; end if;
end $$;
commit;
