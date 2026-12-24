begin read only;
do $$
declare
  signature text := 'public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)';
begin
  if not exists (select from pg_proc where oid = to_regprocedure(signature)
      and not prosecdef and provolatile = 's')
    or not has_function_privilege('authenticated', signature, 'EXECUTE')
    or has_function_privilege('anon', signature, 'EXECUTE')
    or has_function_privilege('service_role', signature, 'EXECUTE')
    or not exists (select from pg_constraint where conrelid = 'public.doubt_messages'::regclass
      and pg_get_constraintdef(oid) like '%retrieval_document_ids%' and convalidated) then
    raise exception 'Unexpected retrieval routine or selected-turn metadata contract';
  end if;
end $$;
commit;
