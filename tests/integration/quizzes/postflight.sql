begin read only;
do $$
declare
  signature text;
  relation text;
begin
  foreach signature in array array[
    'public.prepare_focusroom_quiz(uuid[])', 'public.list_focusroom_quiz_documents()',
    'public.focusroom_quiz_workspace(text,uuid,uuid,jsonb)'
  ] loop
    if not has_function_privilege('authenticated', signature, 'EXECUTE')
      or has_function_privilege('anon', signature, 'EXECUTE')
      or has_function_privilege('service_role', signature, 'EXECUTE') then
      raise exception 'Unexpected quiz user RPC privileges';
    end if;
  end loop;
  foreach signature in array array[
    'public.claim_focusroom_quiz(uuid,uuid)', 'public.release_focusroom_quiz(uuid,uuid)',
    'public.publish_focusroom_quiz(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb)'
  ] loop
    if not has_function_privilege('service_role', signature, 'EXECUTE')
      or has_function_privilege('anon', signature, 'EXECUTE')
      or has_function_privilege('authenticated', signature, 'EXECUTE') then
      raise exception 'Unexpected quiz worker privileges';
    end if;
  end loop;
  foreach relation in array array['quizzes','quiz_claims','quiz_attempts'] loop
    if not exists (select 1 from pg_class where oid = to_regclass('focusroom_security.' || relation) and relrowsecurity)
      or has_table_privilege('authenticated', 'focusroom_security.' || relation, 'SELECT,INSERT,UPDATE,DELETE')
      or has_table_privilege('anon', 'focusroom_security.' || relation, 'SELECT,INSERT,UPDATE,DELETE')
      or has_table_privilege('service_role', 'focusroom_security.' || relation, 'SELECT,INSERT,UPDATE,DELETE') then
      raise exception 'Quiz table is directly exposed';
    end if;
  end loop;
  if not exists (select 1 from focusroom_security.quota_policy
    where operation = 'quiz_generation' and minute_requests = 2 and daily_units = 12 and requires_global_cap)
    then raise exception 'Quiz quota policy is missing or differs from the reviewed contract'; end if;
end $$;
commit;
