-- Fresh setup only. Run with the approved Storage policy owner and bucket configuration access.
begin;
set local search_path = public, storage, pg_catalog;

create policy "Anyone can view avatars" on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'avatars'::text));

create policy "Authenticated users can upload avatars" on storage.objects as PERMISSIVE for INSERT to authenticated with check ((bucket_id = 'avatars'::text));

create policy "Avatar images are publicly accessible" on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'avatars'::text));

create policy "Users can delete their own avatars" on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = ( SELECT (auth.uid())::text AS uid))));

create policy "Users can update their own avatar" on storage.objects as PERMISSIVE for UPDATE to public using (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));

create policy "Users can update their own avatars" on storage.objects as PERMISSIVE for UPDATE to authenticated using (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = ( SELECT (auth.uid())::text AS uid))));

create policy "Users can upload their own avatar" on storage.objects as PERMISSIVE for INSERT to public with check (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));

create policy "avatars_delete_own_folder" on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

create policy "avatars_insert_own_folder" on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

create policy "avatars_public_read" on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'avatars'::text));

create policy "avatars_update_own_folder" on storage.objects as PERMISSIVE for UPDATE to authenticated using (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

create policy "chat_files_insert_room_members" on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'chat-files'::text) AND is_room_member(((storage.foldername(name))[1])::uuid)));

create policy "chat_files_select_room_members" on storage.objects as PERMISSIVE for SELECT to authenticated using (((bucket_id = 'chat-files'::text) AND is_room_member(((storage.foldername(name))[1])::uuid)));

create policy "documents_delete_own" on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

create policy "documents_insert_own" on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

create policy "documents_select_own" on storage.objects as PERMISSIVE for SELECT to authenticated using (((bucket_id = 'documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('chat-files', 'chat-files', false, 10485760, null);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('documents', 'documents', false, 20971520, array['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);

commit;
