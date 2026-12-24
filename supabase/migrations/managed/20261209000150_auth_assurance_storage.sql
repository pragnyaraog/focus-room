-- Apply after 20261209000100 using the authorized Storage owner executor.
begin;
create policy focusroom_mfa_storage on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('avatars','documents','chat-files') or (select public.focusroom_aal_allowed()))
  with check (bucket_id not in ('avatars','documents','chat-files') or (select public.focusroom_aal_allowed()));
commit;
