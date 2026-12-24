begin read only;
do $$
declare
  writer text := 'public.publish_focusroom_answer(uuid,text,uuid,uuid,jsonb,jsonb,uuid)';
  reader text := 'public.read_focusroom_citation(uuid,uuid,integer)';
  helper text := 'focusroom_security.doubt_live_source(uuid,uuid,uuid[],uuid)';
begin
  if not has_function_privilege('service_role', writer, 'EXECUTE')
     or has_function_privilege('anon', writer, 'EXECUTE')
     or has_function_privilege('authenticated', writer, 'EXECUTE')
     or not has_function_privilege('authenticated', reader, 'EXECUTE')
     or has_function_privilege('anon', reader, 'EXECUTE')
     or has_function_privilege('service_role', reader, 'EXECUTE')
     or has_function_privilege('authenticated', helper, 'EXECUTE')
     or has_function_privilege('service_role', helper, 'EXECUTE')
     or has_table_privilege('authenticated','focusroom_security.doubt_citations','SELECT,INSERT,UPDATE,DELETE')
     or has_table_privilege('service_role','focusroom_security.doubt_citations','SELECT,INSERT,UPDATE,DELETE')
     or not exists (select from pg_class where oid = 'focusroom_security.doubt_citations'::regclass and relrowsecurity)
     or not exists (select from pg_trigger where tgrelid = 'public.doubt_messages'::regclass
       and tgname = 'doubt_citations_complete' and tgdeferrable and tginitdeferred)
     or not exists (select from pg_constraint where conrelid = 'public.doubt_messages'::regclass
       and conname = 'doubt_answer_grounding' and convalidated) then
    raise exception 'Unexpected citation grants, RLS or message constraints';
  end if;
end $$;
commit;
