-- Read-only. Run as the local application migration owner.
do $$
begin
  if to_regclass('public.documents') is null or to_regclass('public.document_chunks') is null
     or to_regclass('storage.objects') is null or to_regclass('focusroom_security.quota_policy') is null
     or to_regprocedure('public.focusroom_aal_allowed()') is null
     or to_regprocedure('public.focusroom_room_connect(uuid,uuid,boolean,boolean,boolean,boolean,integer)') is null
     or to_regprocedure('public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb)') is null
     or to_regprocedure('public.match_document_chunks(public.vector,uuid[],integer)') is null
     or (select count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages'
           and policyname like 'focusroom_v4_%') <> 5 then
    raise exception 'The reviewed local prerequisite chain is incomplete';
  end if;
  if not exists (select from storage.buckets where id = 'documents' and not public
    and file_size_limit = 10485760 and allowed_mime_types @> array['application/pdf','text/plain']) then
    raise exception 'Private documents bucket policy differs from the reviewed contract';
  end if;
  if not exists (select from pg_proc where oid =
    to_regprocedure('public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb)')
    and proowner = (select oid from pg_roles where rolname = current_user)) then
    raise exception 'Use the existing document writer owner';
  end if;
end $$;
