begin read only;
do $$
declare
  dependency text;
begin
  if current_database()<>'postgres' or current_user<>'postgres' then raise exception 'Unexpected local database'; end if;
  foreach dependency in array array['quizzes','quiz_attempts','flashcard_decks','flashcard_state','flashcard_reviews',
    'study_notes','session_summaries'] loop
    if to_regclass('focusroom_security.'||dependency) is null then
      raise exception 'Missing %. Verify the Phase 5F.1 through 5F.4 migrations before installing revision plans.', dependency;
    end if;
  end loop;
  if to_regprocedure('public.focusroom_aal_allowed()') is null
    or to_regprocedure('public.is_room_member(uuid)') is null
    or to_regprocedure('focusroom_security.quiz_sources_live(uuid,uuid[],jsonb,boolean)') is null
    or to_regprocedure('focusroom_security.study_note_sources_live(uuid,uuid[],jsonb,boolean)') is null
    or to_regprocedure('focusroom_security.summary_window(uuid,uuid,timestamptz,boolean)') is null
    then raise exception 'Missing source verification functions'; end if;
  if to_regclass('focusroom_security.revision_completions') is not null
    or to_regprocedure('public.focusroom_daily_revision(text,boolean,date)') is not null
    then raise exception 'Revision objects already present. Inspect and resume at postflight.'; end if;
end $$;
commit;
