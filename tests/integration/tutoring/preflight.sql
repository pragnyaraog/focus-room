begin read only;
do $$
begin
  if to_regprocedure('public.publish_focusroom_answer(uuid,text,uuid,uuid,jsonb,jsonb,uuid)') is null
     or to_regprocedure('public.read_focusroom_citation(uuid,uuid,integer)') is null
     or to_regprocedure('public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)') is null
     or not exists (select from pg_class where oid = 'public.doubt_messages'::regclass and relrowsecurity) then
    raise exception 'Verify the existing Phase 0–5D migrations and message RLS';
  end if;
  if to_regprocedure('focusroom_security.stamp_doubt_tutoring_context()') is not null then
    raise exception 'Phase 5E is already installed. Run postflight instead.';
  end if;
end $$;
commit;
