begin;

alter policy calendar_events_insert_own on public.calendar_events to authenticated with check (
  owner_id = auth.uid() and (room_id is null or public.is_room_member(room_id))
);
alter policy calendar_events_update_own on public.calendar_events to authenticated with check (
  owner_id = auth.uid() and (room_id is null or public.is_room_member(room_id))
);
alter policy notes_insert_own on public.notes to authenticated with check (
  owner_id = auth.uid() and (room_id is null or public.is_room_member(room_id))
);
alter policy notes_update_own on public.notes to authenticated with check (
  owner_id = auth.uid() and (room_id is null or not is_shared or public.is_room_member(room_id))
);
alter policy note_shares_select on public.note_shares to authenticated using (
  shared_by = auth.uid() or (shared_with = auth.uid() and public.focusroom_can_read_shared_note(note_id))
);
alter policy note_public_links_select on public.note_public_links to authenticated using (
  created_by = auth.uid() and exists (select 1 from public.notes n
    where n.id = note_id and n.owner_id = auth.uid() and n.deleted_at is null)
);
create function public.edit_shared_focusroom_note(p_note uuid, p_title text, p_content text)
returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  update public.notes set title = p_title, content = p_content
  where id = p_note and public.focusroom_can_read_shared_note(p_note,true);
  if not found then raise insufficient_privilege; end if;
  return p_note;
end;
$$;

alter policy study_sessions_insert_own on public.study_sessions to authenticated with check (
  user_id = auth.uid() and (room_id is null or public.is_room_member(room_id))
);
grant insert (user_id, room_id, subject, topic, planned_duration_seconds)
  on public.study_sessions to authenticated;
create function public.finish_focusroom_session(p_session uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  session_row public.study_sessions%rowtype;
  finished timestamptz := statement_timestamp();
begin
  select * into session_row from public.study_sessions where id = p_session and user_id = actor for update;
  if not found then raise insufficient_privilege; end if;
  if session_row.ended_at is null then
    finished := greatest(finished, session_row.started_at);
    update public.study_sessions set ended_at = finished,
      duration_seconds = floor(extract(epoch from finished - session_row.started_at))::integer
    where id = p_session returning * into session_row;
    perform public.record_daily_activity(actor);
    perform public.check_and_unlock_achievements(actor);
  end if;
  return to_jsonb(session_row);
end;
$$;

drop policy "Anyone can view followers" on public.user_followers;
drop policy "Followers relationships viewable by everyone" on public.user_followers;
drop policy "Users can manage their own follows" on public.user_followers;
drop policy "Users can update follow relationship" on public.user_followers;
alter policy "Authenticated users can create follow relationship" on public.user_followers
  to authenticated with check (follower_id = auth.uid() and following_id <> auth.uid() and status = 'pending');
create policy follow_visible on public.user_followers for select to authenticated using (
  status = 'accepted' or auth.uid() in (follower_id, following_id)
);
grant insert (follower_id, following_id, status), delete on public.user_followers to authenticated;
create function public.notify_focusroom_follow_request()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'pending' and new.following_id is not null and new.follower_id is not null then
    insert into public.notifications (user_id, actor_id, type, title, body, action_url, action_label)
    values (new.following_id, new.follower_id, 'room_invite', 'Follow request',
      'A student requested to follow you.', '/notifications', 'accept_decline');
  end if;
  return new;
end;
$$;
create trigger focusroom_follow_requested after insert on public.user_followers
  for each row execute function public.notify_focusroom_follow_request();

create function public.respond_focusroom_follow(p_notification uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  recipient uuid := auth.uid();
  requester uuid;
  notified_at timestamptz;
begin
  if recipient is null or p_accept is null then raise insufficient_privilege; end if;
  select actor_id, created_at into requester, notified_at from public.notifications
  where id = p_notification and user_id = recipient and type = 'room_invite'
    and action_label = 'accept_decline' for update;
  if requester is null then raise insufficient_privilege; end if;
  if p_accept then
    update public.user_followers set status = 'accepted'
    where follower_id = requester and following_id = recipient and status = 'pending' and created_at <= notified_at;
  else
    delete from public.user_followers
    where follower_id = requester and following_id = recipient and status = 'pending' and created_at <= notified_at;
  end if;
  if not found then raise insufficient_privilege; end if;
  update public.notifications set is_read = true,
    action_label = case when p_accept then 'accepted' else 'declined' end
  where id = p_notification;
end;
$$;

revoke all on function public.edit_shared_focusroom_note(uuid,text,text),
  public.finish_focusroom_session(uuid), public.notify_focusroom_follow_request(),
  public.respond_focusroom_follow(uuid,boolean) from public, anon, authenticated;
grant execute on function public.edit_shared_focusroom_note(uuid,text,text),
  public.finish_focusroom_session(uuid), public.respond_focusroom_follow(uuid,boolean) to authenticated;

create index focusroom_room_chat_history on public.room_messages (room_id, created_at desc, id);
-- This is the application publication. The managed Realtime message publication is separate.
alter publication supabase_realtime set (publish = 'insert, update');
-- Application topic policies only. Hosted Realtime must enforce private channels.
create function public.focusroom_can_use_realtime_topic(p_topic text)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select case when p_topic ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.is_room_member(substring(p_topic from 6)::uuid) else false end;
$$;
revoke all on function public.focusroom_can_use_realtime_topic(text) from public, anon;
grant execute on function public.focusroom_can_use_realtime_topic(text) to authenticated;
commit;
