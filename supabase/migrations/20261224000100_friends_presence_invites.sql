begin;

-- Existing follower relationships remain the canonical friend graph. These
-- routines expose only accepted friends and short-lived presence to each user.
create or replace function public.focusroom_friend_directory(p_query text default '')
returns table(user_id uuid, full_name text, username text, avatar_url text,
              relation text, request_notification_id uuid, is_online boolean, current_room_id uuid)
language sql stable security definer set search_path = ''
as $$
  with actor as (select auth.uid() as id), candidates as (
    select p.id, p.full_name, p.username, p.avatar_url,
      case
        when exists (select from public.user_followers f where f.status = 'accepted'
          and ((f.follower_id = a.id and f.following_id = p.id) or (f.following_id = a.id and f.follower_id = p.id))) then 'accepted'
        when exists (select from public.user_followers f where f.status = 'pending' and f.follower_id = a.id and f.following_id = p.id) then 'pending_sent'
        when exists (select from public.user_followers f where f.status = 'pending' and f.follower_id = p.id and f.following_id = a.id) then 'pending_received'
        else 'none'
      end as relation,
      (select n.id from public.notifications n where n.user_id = a.id and n.actor_id = p.id
        and n.type = 'room_invite' and n.action_label = 'accept_decline'
        order by n.created_at desc limit 1) as request_notification_id,
      coalesce(exists (select from public.user_followers f where f.status='accepted'
        and ((f.follower_id=a.id and f.following_id=p.id) or (f.following_id=a.id and f.follower_id=p.id)))
        and pr.status='online' and pr.updated_at > statement_timestamp() - interval '90 seconds', false) as is_online,
      case when exists (select from public.user_followers f where f.status='accepted'
        and ((f.follower_id=a.id and f.following_id=p.id) or (f.following_id=a.id and f.follower_id=p.id)))
        and pr.updated_at > statement_timestamp() - interval '90 seconds' then pr.current_room_id else null end as current_room_id
    from public.profiles p cross join actor a
    left join public.user_presence pr on pr.user_id = p.id
    where a.id is not null and p.id <> a.id
      and (p_query = '' or p.username ilike '%' || p_query || '%' or p.full_name ilike '%' || p_query || '%')
      and (p_query <> '' or exists (select from public.user_followers f where f.status = 'accepted'
        and ((f.follower_id = a.id and f.following_id = p.id) or (f.following_id = a.id and f.follower_id = p.id)))
        or exists (select from public.user_followers f where f.status = 'pending' and a.id in (f.follower_id, f.following_id)
          and p.id in (f.follower_id, f.following_id)))
  )
  select c.id,c.full_name,c.username,c.avatar_url,c.relation,c.request_notification_id,c.is_online,c.current_room_id
  from candidates c where public.focusroom_aal_allowed()
  order by (c.relation = 'accepted' and c.is_online) desc, lower(coalesce(c.full_name,c.username)), c.id limit 30;
$$;

create or replace function public.focusroom_set_presence(p_online boolean, p_room uuid default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not coalesce(public.focusroom_aal_allowed(), false) then raise insufficient_privilege; end if;
  if p_room is not null and not public.is_room_member(p_room) then raise insufficient_privilege; end if;
  insert into public.user_presence(user_id,status,current_room_id,last_seen,updated_at)
  values (actor,case when p_online then 'online' else 'offline' end,case when p_online then p_room else null end,
    statement_timestamp(),statement_timestamp())
  on conflict (user_id) do update set status=excluded.status,current_room_id=excluded.current_room_id,
    last_seen=excluded.last_seen,updated_at=excluded.updated_at;
end;
$$;

create or replace function public.focusroom_member_room_counts(p_rooms uuid[])
returns table(room_id uuid, member_count integer, max_members integer)
language sql stable security definer set search_path = ''
as $$
  select r.id,count(member.user_id)::integer,r.max_members
  from public.study_rooms r
  join public.room_members own on own.room_id=r.id and own.user_id=auth.uid()
  left join public.room_members member on member.room_id=r.id
  where public.focusroom_aal_allowed() and r.status='active'
    and cardinality(p_rooms) between 1 and 100 and r.id=any(p_rooms)
  group by r.id,r.max_members;
$$;

create or replace function public.focusroom_invite_friend(p_room uuid, p_friend uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null or p_friend is null or actor = p_friend or not coalesce(public.focusroom_aal_allowed(), false)
    or not exists (select from public.user_followers f where f.status='accepted'
      and ((f.follower_id=actor and f.following_id=p_friend) or (f.following_id=actor and f.follower_id=p_friend)))
    or not exists (select from public.study_rooms r join public.room_members m on m.room_id=r.id
      where r.id=p_room and r.status='active' and m.user_id=actor) then raise insufficient_privilege; end if;
  if exists (select from public.notification_preferences n where n.user_id=p_friend and not n.room_invites) then
    return false;
  end if;
  if exists (select from public.room_members m where m.room_id=p_room and m.user_id=p_friend) then
    raise insufficient_privilege;
  end if;
  insert into public.notifications(user_id,actor_id,type,title,body,action_url,action_label,related_room_id)
  values (p_friend,actor,'room_invite','Study room invitation','A friend invited you to join a study room.',
    '/study-rooms/invitation/' || p_room::text,'join_room',p_room);
  return true;
end;
$$;

-- Room invites admit only the named recipient, after the same serialized
-- capacity check used by public joining. A normal room-code admission remains
-- valid and unchanged.
create or replace function public.admit_focusroom_member(p_actor uuid, p_room_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  room public.study_rooms%rowtype;
  invited boolean := false;
begin
  if p_actor is null or (p_room_id is null) = (p_code is null)
      or (p_code is not null and p_code !~ '^[A-Z0-9]{6,8}$')
      or not exists (select 1 from public.profiles where id = p_actor) then
    return jsonb_build_object('status', 'denied');
  end if;
  select * into room from public.study_rooms
  where (p_room_id is not null and id = p_room_id) or (p_code is not null and room_code = p_code)
  for update;
  if not found or room.status <> 'active' then return jsonb_build_object('status', 'denied'); end if;
  if exists (select 1 from public.room_members where room_id = room.id and user_id = p_actor) then
    return jsonb_build_object('status', 'admitted', 'room_id', room.id);
  end if;
  if room.is_private and room.created_by <> p_actor and p_code is null then
    select exists (select 1 from public.notifications n where n.user_id=p_actor and n.related_room_id=room.id
      and n.type='room_invite' and n.action_label='join_room' and not n.is_read) into invited;
    if not invited then return jsonb_build_object('status', 'denied'); end if;
  end if;
  if room.max_members is not null and
      (select count(*) from public.room_members where room_id = room.id) >= room.max_members then
    return jsonb_build_object('status', 'full');
  end if;
  insert into public.room_members (room_id, user_id, role)
  values (room.id, p_actor, case when room.created_by = p_actor then 'host'::public.member_role else 'member'::public.member_role end);
  if invited then
    update public.notifications set is_read=true, action_label='joined_room'
    where user_id=p_actor and related_room_id=room.id and type='room_invite' and action_label='join_room' and not is_read;
  end if;
  return jsonb_build_object('status', 'admitted', 'room_id', room.id);
end;
$$;

-- Public Realtime changes remain protected by RLS and MFA; presence expires
-- after 90 seconds even if the client disappears without sending offline.
create policy focusroom_presence_select_friends on public.user_presence for select to authenticated
  using (user_id = auth.uid() or exists (select from public.user_followers f where f.status='accepted'
    and ((f.follower_id=auth.uid() and f.following_id=user_id) or (f.following_id=auth.uid() and f.follower_id=user_id))));
grant select on public.user_presence to authenticated;

revoke all on function public.focusroom_friend_directory(text), public.focusroom_set_presence(boolean,uuid),
  public.focusroom_member_room_counts(uuid[]),
  public.focusroom_invite_friend(uuid,uuid) from public,anon;
grant execute on function public.focusroom_friend_directory(text), public.focusroom_set_presence(boolean,uuid),
  public.focusroom_member_room_counts(uuid[]),
  public.focusroom_invite_friend(uuid,uuid) to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename='user_presence') then
    alter publication supabase_realtime add table public.user_presence;
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
