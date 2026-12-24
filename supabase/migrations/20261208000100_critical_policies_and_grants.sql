-- Apply as the application object owner. Managed and extension ACLs are outside this migration.
begin;
set local search_path = public, pg_catalog;
revoke all on public.achievements, public.ai_match_preferences, public.ai_matches, public.analytics_events, public.calendar_events, public.document_chunks, public.documents, public.doubt_messages, public.doubt_sessions, public.match_messages, public.note_ai_history, public.note_public_links, public.note_shares, public.notes, public.notification_preferences, public.notifications, public.profiles, public.room_members, public.room_messages, public.study_partner_requests, public.study_partners, public.study_rooms, public.study_sessions, public.study_streaks, public.study_tasks, public.topic_scores, public.user_achievements, public.user_followers, public.user_presence, public.user_sessions, public.room_messages_with_sender from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.document_chunks, public.documents,
  public.doubt_messages, public.doubt_sessions, public.room_messages, public.study_rooms,
  public.user_followers to service_role;
grant select on public.study_sessions, public.room_messages_with_sender to service_role;
grant select (id, username, full_name, avatar_url) on public.profiles to service_role;

alter default privileges for role postgres revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres revoke all on functions from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from public, anon, authenticated;
revoke all on function public.check_and_unlock_achievements(uuid) from public, anon, authenticated, service_role;
revoke all on function public.check_room_capacity() from public, anon, authenticated, service_role;
revoke all on function public.compute_compatibility_score(uuid,uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_notification_if_enabled(uuid,public.notification_type,text,text,text,text,uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_accessible_document_ids(uuid,uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_global_active_session_count() from public, anon, authenticated, service_role;
revoke all on function public.handle_new_room() from public, anon, authenticated, service_role;
revoke all on function public.handle_new_user_notification_prefs() from public, anon, authenticated, service_role;
revoke all on function public.handle_new_user_profile() from public, anon, authenticated, service_role;
revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;
revoke all on function public.handle_task_completion() from public, anon, authenticated, service_role;
revoke all on function public.is_room_member(uuid) from public, anon, authenticated, service_role;
revoke all on function public.match_document_chunks(public.vector,uuid[],integer) from public, anon, authenticated, service_role;
revoke all on function public.notify_on_new_message() from public, anon, authenticated, service_role;
revoke all on function public.notify_on_room_join() from public, anon, authenticated, service_role;
revoke all on function public.record_daily_activity(uuid) from public, anon, authenticated, service_role;
revoke all on function public.set_task_completed_at() from public, anon, authenticated, service_role;
revoke all on function public.set_updated_at() from public, anon, authenticated, service_role;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.compute_compatibility_score(uuid,uuid),
  public.create_notification_if_enabled(uuid,public.notification_type,text,text,text,text,uuid)
  to service_role;
grant execute on function public.get_global_active_session_count() to authenticated;
grant select on public.achievements, public.ai_match_preferences, public.ai_matches,
  public.analytics_events, public.calendar_events, public.document_chunks, public.documents,
  public.doubt_messages, public.doubt_sessions, public.note_ai_history, public.note_public_links,
  public.note_shares, public.notes, public.notification_preferences, public.notifications,
  public.room_members, public.room_messages, public.room_messages_with_sender, public.study_sessions,
  public.study_streaks, public.study_tasks, public.topic_scores, public.user_achievements,
  public.user_followers, public.user_sessions to authenticated;
grant select (id, name, description, subject, status, is_private, max_members, created_by,
  created_at, updated_at, difficulty, language) on public.study_rooms to authenticated;
grant select (id, username, full_name, avatar_url, bio, study_interests, education_level,
  created_at, updated_at) on public.profiles to anon, authenticated;
grant update (username, full_name, avatar_url, bio, study_interests, education_level,
  timezone, study_style, updated_at) on public.profiles to authenticated;
grant insert on public.ai_match_preferences, public.analytics_events, public.calendar_events,
  public.doubt_messages, public.doubt_sessions, public.note_public_links, public.note_shares,
  public.notes, public.notification_preferences, public.study_tasks, public.user_sessions to authenticated;
grant update on public.ai_match_preferences, public.calendar_events,
  public.notification_preferences, public.study_tasks, public.user_sessions to authenticated;
grant delete on public.calendar_events, public.doubt_sessions,
  public.note_ai_history, public.note_public_links, public.note_shares, public.notes,
  public.study_tasks, public.user_sessions to authenticated;
grant update (title, content, subject, file_url, room_id, is_shared, is_public, is_pinned,
  deleted_at, updated_at) on public.notes to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant insert (room_id, sender_id, type, content) on public.room_messages to authenticated;

create or replace function public.is_room_member(target_room_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.room_members m join public.study_rooms r on r.id = m.room_id
    where m.room_id = target_room_id and m.user_id = auth.uid() and r.status = 'active'
  );
$$;

do $$
begin
  if (select count(*) from pg_catalog.pg_policies
      where schemaname = 'public' and tablename = 'room_messages') <> 4 then
    raise exception 'Room chat policy inventory drift';
  end if;
end;
$$;
drop policy "Anyone can insert room messages" on public.room_messages;
drop policy "Anyone can read room messages" on public.room_messages;
drop policy room_messages_insert on public.room_messages;
drop policy room_messages_select on public.room_messages;
create policy room_messages_select on public.room_messages for select to authenticated
  using (public.is_room_member(room_id));
create policy room_messages_insert on public.room_messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_room_member(room_id)
    and type = 'text' and file_url is null and length(content) between 1 and 2000 and btrim(content) <> '');
alter view public.room_messages_with_sender set (security_invoker = true);
drop policy room_members_insert_self on public.room_members;
drop policy room_members_delete_self on public.room_members;
drop policy "Allow authenticated insert on match_messages" on public.match_messages;
drop policy "Allow authenticated read on match_messages" on public.match_messages;
drop policy ai_matches_update_own on public.ai_matches;
alter policy doubt_messages_select on public.doubt_messages to authenticated
  using (exists (
    select 1 from public.doubt_sessions s where s.id = session_id and s.user_id = auth.uid()
      and (s.room_id is null or public.is_room_member(s.room_id))
  ));
alter policy doubt_messages_insert on public.doubt_messages to authenticated
  with check (sender = 'user' and length(content) between 1 and 2000 and btrim(content) <> '' and exists (
    select 1 from public.doubt_sessions s where s.id = session_id and s.user_id = auth.uid()
      and (s.room_id is null or public.is_room_member(s.room_id))
  ));
alter policy doubt_sessions_insert_own on public.doubt_sessions to authenticated
  with check (user_id = auth.uid() and (room_id is null or public.is_room_member(room_id)));

create function public.focusroom_can_read_shared_note(p_note uuid, p_editor boolean default false)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.notes n join public.note_shares s on s.note_id = n.id
    where n.id = p_note and n.deleted_at is null and s.shared_by = n.owner_id
      and s.shared_with = auth.uid() and (not p_editor or s.permission = 'editor')
  );
$$;
revoke all on function public.focusroom_can_read_shared_note(uuid,boolean) from public, anon;
grant execute on function public.focusroom_can_read_shared_note(uuid,boolean) to authenticated;
alter policy notes_select on public.notes to authenticated using (
  owner_id = auth.uid() or (deleted_at is null and (
    (is_shared and public.is_room_member(room_id))
    or public.focusroom_can_read_shared_note(id)
  ))
);
alter policy note_shares_insert on public.note_shares to authenticated with check (
  shared_by = auth.uid() and shared_with <> auth.uid()
  and exists (select 1 from public.notes n where n.id = note_id and n.owner_id = auth.uid() and n.deleted_at is null)
);
alter policy note_public_links_insert on public.note_public_links to authenticated with check (
  created_by = auth.uid()
  and exists (select 1 from public.notes n where n.id = note_id and n.owner_id = auth.uid() and n.deleted_at is null)
);
do $$
begin
  if exists (
    select 1 from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join (values ('anon'), ('authenticated')) as r(role_name)
    cross join (values ('TRUNCATE'), ('TRIGGER'), ('REFERENCES'), ('MAINTAIN')) as p(privilege_name)
    where n.nspname = 'public' and pg_get_userbyid(c.relowner) = 'postgres'
      and c.relkind in ('r','v','p','m','f')
      and has_table_privilege(r.role_name::name, c.oid, p.privilege_name)
  ) or has_column_privilege('authenticated', 'public.study_rooms', 'room_code', 'SELECT')
    or has_column_privilege('anon', 'public.study_rooms', 'room_code', 'SELECT') then
    raise exception 'Unexpected effective browser grant on an application relation';
  end if;
end;
$$;
commit;
