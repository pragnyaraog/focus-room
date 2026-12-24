-- Optional private topic deployments only. PostgreSQL Changes uses application table RLS.
begin;
create policy focusroom_mfa_private_room_topics on realtime.messages as restrictive for all to authenticated
  using (topic not like 'room:%' or (select public.focusroom_aal_allowed()))
  with check (topic not like 'room:%' or (select public.focusroom_aal_allowed()));
commit;
