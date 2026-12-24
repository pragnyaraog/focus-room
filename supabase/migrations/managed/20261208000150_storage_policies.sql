-- Apply using the provider-approved Storage policy owner or equivalent supported control.
begin;
drop policy "Authenticated users can upload avatars" on storage.objects;
update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf','text/plain']
where id = 'documents' and not public;
alter policy documents_insert_own on storage.objects to authenticated with check (
  bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text
  and cardinality(storage.foldername(name)) = 1 and owner_id = auth.uid()::text
);
alter policy documents_select_own on storage.objects to authenticated using (
  bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text
  and owner_id = auth.uid()::text
);
alter policy documents_delete_own on storage.objects to authenticated using (
  bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text
  and owner_id = auth.uid()::text
);
-- Keep the bucket private and deliver room RAG through authorized chunks only.
-- Guard malformed path segments before casting.
alter policy chat_files_insert_room_members on storage.objects to authenticated with check (
  bucket_id = 'chat-files' and owner_id = auth.uid()::text and
  case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.is_room_member((storage.foldername(name))[1]::uuid) else false end
);
alter policy chat_files_select_room_members on storage.objects to authenticated using (
  bucket_id = 'chat-files' and
  case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.is_room_member((storage.foldername(name))[1]::uuid) else false end
);
commit;
