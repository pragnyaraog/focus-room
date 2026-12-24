begin;

create or replace function public.check_room_capacity()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  room public.study_rooms%rowtype;
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Room membership writes require READ COMMITTED' using errcode = '25001';
  end if;
  select * into room from public.study_rooms where id = new.room_id for update;
  if not found or room.status <> 'active' then
    raise exception 'Room is unavailable' using errcode = '23514';
  end if;
  if room.max_members is not null and
      (select count(*) from public.room_members where room_id = room.id) >= room.max_members then
    raise exception 'Room is full' using errcode = '23514';
  end if;
  return new;
end;
$$;

create function public.admit_focusroom_member(p_actor uuid, p_room_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  room public.study_rooms%rowtype;
begin
  if p_actor is null or (p_room_id is null) = (p_code is null)
      or (p_code is not null and p_code !~ '^[A-Z0-9]{6,8}$')
      or not exists (select 1 from public.profiles where id = p_actor) then
    return jsonb_build_object('status', 'denied');
  end if;
  select * into room from public.study_rooms
  where (p_room_id is not null and id = p_room_id)
     or (p_code is not null and room_code = p_code)
  for update;
  if not found or room.status <> 'active' then
    return jsonb_build_object('status', 'denied');
  end if;
  if exists (select 1 from public.room_members where room_id = room.id and user_id = p_actor) then
    return jsonb_build_object('status', 'admitted', 'room_id', room.id);
  end if;
  if room.is_private and room.created_by <> p_actor and p_code is null then
    return jsonb_build_object('status', 'denied');
  end if;
  if room.max_members is not null and
      (select count(*) from public.room_members where room_id = room.id) >= room.max_members then
    return jsonb_build_object('status', 'full');
  end if;
  insert into public.room_members (room_id, user_id, role)
  values (room.id, p_actor, case when room.created_by = p_actor
      then 'host'::public.member_role else 'member'::public.member_role end);
  return jsonb_build_object('status', 'admitted', 'room_id', room.id);
end;
$$;

create function public.leave_focusroom(p_room_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  room public.study_rooms%rowtype;
  actor uuid := auth.uid();
begin
  if actor is null then raise insufficient_privilege; end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Room lifecycle writes require READ COMMITTED' using errcode = '25001';
  end if;
  select * into room from public.study_rooms where id = p_room_id for update;
  if not found or not exists (
    select 1 from public.room_members where room_id = room.id and user_id = actor
  ) then return 'absent'; end if;
  if room.status = 'active' and room.created_by = actor and exists (
    select 1 from public.room_members where room_id = room.id and user_id <> actor
  ) then return 'last_host'; end if;
  delete from public.room_members where room_id = room.id and user_id = actor;
  if room.status = 'active' and not exists (select 1 from public.room_members where room_id = room.id) then
    update public.study_rooms set status = 'closed' where id = room.id;
  end if;
  return 'left';
end;
$$;

create function public.manage_focusroom(
  p_room_id uuid, p_action text, p_capacity integer default null, p_member uuid default null,
  p_role public.member_role default null
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  room public.study_rooms%rowtype;
  actor uuid := auth.uid();
  owner_call boolean;
  moderator_call boolean;
begin
  if actor is null then raise insufficient_privilege; end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Room lifecycle writes require READ COMMITTED' using errcode = '25001';
  end if;
  select * into room from public.study_rooms where id = p_room_id for update;
  if not found or room.status <> 'active' then raise insufficient_privilege; end if;
  owner_call := room.created_by = actor;
  moderator_call := exists (
    select 1 from public.room_members where room_id = room.id and user_id = actor and role = 'moderator'
  );
  if p_action = 'close' and owner_call then
    update public.study_rooms set status = 'closed' where id = room.id;
  elsif p_action = 'capacity' and owner_call then
    if p_capacity is null or p_capacity < 2 or p_capacity <
        (select count(*) from public.room_members where room_id = room.id) then
      raise exception 'Capacity is below the permitted minimum' using errcode = '22023';
    end if;
    update public.study_rooms set max_members = p_capacity where id = room.id;
  elsif p_action = 'role' and owner_call and p_member <> room.created_by and p_role in ('moderator','member') then
    update public.room_members set role = p_role
    where room_id = room.id and user_id = p_member and role in ('moderator','member');
    if not found then raise insufficient_privilege; end if;
  elsif p_action = 'remove' and (owner_call or moderator_call) and p_member <> room.created_by then
    delete from public.room_members
    where room_id = room.id and user_id = p_member and (owner_call or role = 'member') and role <> 'host';
    if not found then raise insufficient_privilege; end if;
  else
    raise insufficient_privilege;
  end if;
end;
$$;

create function public.get_focusroom_invite_code(p_room_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select room_code from public.study_rooms
  where id = p_room_id and created_by = auth.uid() and status = 'active';
$$;

create function public.check_focusroom_chat_writer()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.role() = 'authenticated' then
    if current_setting('transaction_isolation') <> 'read committed' then
      raise exception 'Room chat writes require READ COMMITTED' using errcode = '25001';
    end if;
    perform 1 from public.study_rooms where id = new.room_id and status = 'active' for share;
    if not found or not public.is_room_member(new.room_id) or new.sender_id is distinct from auth.uid()
      or new.type <> 'text' then raise insufficient_privilege; end if;
  end if;
  return new;
end;
$$;
create function public.focusroom_public_room_counts(p_rooms uuid[])
returns table(room_id uuid, member_count integer)
language sql stable security definer set search_path = ''
as $$
  select r.id, count(m.id)::integer from public.study_rooms r
  left join public.room_members m on m.room_id = r.id
  where auth.uid() is not null and not r.is_private and r.status = 'active'
    and cardinality(p_rooms) between 1 and 100 and r.id = any(p_rooms)
  group by r.id;
$$;
revoke all on function public.focusroom_public_room_counts(uuid[]) from public, anon;
grant execute on function public.focusroom_public_room_counts(uuid[]) to authenticated;

revoke all on function public.check_focusroom_chat_writer() from public, anon, authenticated, service_role;
create trigger focusroom_chat_writer before insert on public.room_messages
  for each row execute function public.check_focusroom_chat_writer();

revoke all on function public.admit_focusroom_member(uuid,uuid,text),
  public.leave_focusroom(uuid), public.manage_focusroom(uuid,text,integer,uuid,public.member_role),
  public.get_focusroom_invite_code(uuid) from public, anon, authenticated;
grant execute on function public.admit_focusroom_member(uuid,uuid,text) to service_role;
grant execute on function public.leave_focusroom(uuid),
  public.manage_focusroom(uuid,text,integer,uuid,public.member_role),
  public.get_focusroom_invite_code(uuid) to authenticated;
grant update (name, description, subject, is_private, difficulty, language, updated_at)
  on public.study_rooms to authenticated;
commit;
