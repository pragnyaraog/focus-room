-- Apply as the authorized Realtime policy executor after the Phase 4 application migration.
begin;
create policy focusroom_v4_read on realtime.messages for select to authenticated
  using (public.focusroom_collaboration_topic((select realtime.topic()), extension, false));
create policy focusroom_v4_presence_write on realtime.messages for insert to authenticated
  with check (public.focusroom_collaboration_topic((select realtime.topic()), extension, true));
create policy focusroom_v4_restrict_read on realtime.messages as restrictive for select to authenticated
  using ((coalesce((select realtime.topic()), '') not like 'focusroom-v4:%' and coalesce(topic, '') not like 'focusroom-v4:%')
    or public.focusroom_collaboration_topic((select realtime.topic()), extension, false));
create policy focusroom_v4_restrict_write on realtime.messages as restrictive for insert to authenticated
  with check ((coalesce((select realtime.topic()), '') not like 'focusroom-v4:%' and coalesce(topic, '') not like 'focusroom-v4:%')
    or public.focusroom_collaboration_topic((select realtime.topic()), extension, true));
create policy focusroom_v4_no_anonymous on realtime.messages as restrictive for all to anon
  using ((coalesce((select realtime.topic()), '') not like 'focusroom-v4:%' and coalesce(topic, '') not like 'focusroom-v4:%'))
  with check ((coalesce((select realtime.topic()), '') not like 'focusroom-v4:%' and coalesce(topic, '') not like 'focusroom-v4:%'));
commit;
