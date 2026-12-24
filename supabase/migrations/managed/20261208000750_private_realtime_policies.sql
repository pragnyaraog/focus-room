-- Apply as the provider-approved Realtime policy owner before enabling private room topics.
begin;
create policy focusroom_room_topic_read on realtime.messages for select to authenticated
  using (extension in ('broadcast','presence') and topic = realtime.topic()
    and public.focusroom_can_use_realtime_topic(realtime.topic()));
create policy focusroom_room_topic_write on realtime.messages for insert to authenticated
  with check (extension in ('broadcast','presence') and topic = realtime.topic()
    and public.focusroom_can_use_realtime_topic(realtime.topic()));
commit;
