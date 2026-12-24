-- Read-only. Confirm the new grants and legacy metadata behavior.
do $$
declare
  routine text;
begin
  foreach routine in array array[
    'public.claim_focusroom_ingestion(uuid,uuid,text,text,uuid,text,text)',
    'public.fail_focusroom_ingestion(uuid,uuid,uuid)',
    'public.publish_focusroom_ingestion(uuid,uuid,uuid,text,integer,integer[],jsonb)'
  ] loop
    if has_function_privilege('anon',routine,'EXECUTE') or has_function_privilege('authenticated',routine,'EXECUTE')
       or not has_function_privilege('service_role',routine,'EXECUTE') then
      raise exception 'Unexpected ingestion routine grants';
    end if;
  end loop;
  if has_function_privilege('service_role',
       'public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb)','EXECUTE')
     or has_function_privilege('anon','public.list_focusroom_unfinished_uploads()','EXECUTE')
     or not has_function_privilege('authenticated','public.list_focusroom_unfinished_uploads()','EXECUTE')
     or not exists (select from pg_class where oid = 'focusroom_security.document_ingestion'::regclass and relrowsecurity)
     or exists (select from public.documents where content_sha256 is null and page_count is not null) then
    raise exception 'Unexpected writer, recovery or legacy metadata state';
  end if;
end $$;
