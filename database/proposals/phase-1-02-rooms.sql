-- PROPOSAL ONLY. Requires Phase 2's authoritative schema review before use.
-- Assumes study_rooms(id, created_by, is_private, status, max_members, room_code),
-- room_members(room_id, user_id, role, joined_at) and room_messages(room_id, sender_id, content, type).
-- Required before adaptation: unique canonical room codes, unique (room_id,user_id),
-- an owner-safe room creation trigger, reviewed RLS and no alternate privileged admission path.
begin;

create function public.admit_focusroom_member(p_actor uuid, p_room_id uuid, p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  target public.study_rooms%rowtype;
begin
  if p_actor is null or (p_room_id is null) = (p_code is null) or
      (p_code is not null and p_code !~ '^[A-Z0-9]{6,8}$') then
    return jsonb_build_object('status', 'denied');
  end if;

  -- Serialize admissions to the same room, including admission by code.
  select * into strict target from public.study_rooms
  where (p_room_id is not null and id = p_room_id)
     or (p_code is not null and room_code = p_code)
  for update;

  if target.status is null or target.status not in ('active', 'closed') then
    return jsonb_build_object('status', 'denied');
  end if;
  if exists (select 1 from public.room_members where room_id = target.id and user_id = p_actor) then
    if target.status = 'closed' then
      update public.study_rooms set status = 'active', updated_at = now() where id = target.id;
    end if;
    return jsonb_build_object('status', 'admitted', 'room_id', target.id);
  end if;

  if target.is_private is distinct from false and target.created_by is distinct from p_actor and p_code is null then
    return jsonb_build_object('status', 'denied');
  end if;
  if target.max_members is null or (select count(*) from public.room_members where room_id = target.id) >= target.max_members then
    return jsonb_build_object('status', 'full');
  end if;

  -- Use the room's authoritative owner field. Caller-supplied roles are impossible.
  if target.created_by = p_actor then
    insert into public.room_members (room_id, user_id, role, joined_at)
    values (target.id, p_actor, 'host', now());
  else
    insert into public.room_members (room_id, user_id, role, joined_at)
    values (target.id, p_actor, 'member', now());
  end if;
  if target.status = 'closed' then
    update public.study_rooms set status = 'active', updated_at = now() where id = target.id;
  end if;
  return jsonb_build_object('status', 'admitted', 'room_id', target.id);
exception
  when no_data_found or too_many_rows then return jsonb_build_object('status', 'denied');
end;
$$;
revoke all on function public.admit_focusroom_member(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.admit_focusroom_member(uuid, uuid, text) to service_role;

-- Must be owned by the reviewed database role that can inspect the current tables
-- despite RLS. The authenticated caller can only ask about their own membership.
create function public.focusroom_has_active_membership(p_room_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.room_members m join public.study_rooms r on r.id = m.room_id
    where m.room_id = p_room_id and m.user_id = (select auth.uid()) and r.status = 'active'
  );
$$;
revoke all on function public.focusroom_has_active_membership(uuid) from public, anon;
grant execute on function public.focusroom_has_active_membership(uuid) to authenticated;

-- Review inherited privileges, column grants, the owner trigger and any legacy
-- RPCs/triggers with elevated rights. Ordinary direct membership writes are denied.
revoke insert, update on public.room_members from public, anon, authenticated;
create policy focusroom_direct_membership_insert_denied on public.room_members
  as restrictive for insert to authenticated with check (false);
create policy focusroom_direct_membership_update_denied on public.room_members
  as restrictive for update to authenticated using (false) with check (false);

-- Strip access to invite credentials from browser queries, including select('*').
-- Review other consumers before changing grants. New codes are generated below.
revoke select, insert, update on public.study_rooms from public, anon, authenticated;
revoke select (room_code), insert (room_code), update (room_code) on public.study_rooms from public, anon, authenticated;
grant select (id, name, description, subject, is_private, status, max_members, created_by,
  created_at, updated_at, difficulty, language) on public.study_rooms to authenticated;
-- Keep INSERT(room_code) temporarily for the application payload; the trigger replaces it.
grant insert (name, description, subject, is_private, status, max_members, created_by,
  difficulty, language, room_code) on public.study_rooms to authenticated;
grant update (name, description, subject, is_private, status, max_members, updated_at)
  on public.study_rooms to authenticated;

create function focusroom_security.assign_room_code()
returns trigger language plpgsql set search_path = ''
as $$
declare
  random_bytes bytea := uuid_send(gen_random_uuid());
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
begin
  new.room_code := '';
  for i in 0..7 loop
    new.room_code := new.room_code || substr(alphabet, 1 + (get_byte(random_bytes, i + (case when i >= 6 then 3 else 0 end)) % 32), 1);
  end loop;
  return new;
end;
$$;

create trigger focusroom_assign_room_code
before insert on public.study_rooms
for each row execute function focusroom_security.assign_room_code();

alter table public.study_rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_messages enable row level security;

create policy focusroom_room_select_guard on public.study_rooms
  as restrictive for select to authenticated
  using (is_private = false or created_by = (select auth.uid()) or public.focusroom_has_active_membership(id));
create policy focusroom_room_create_guard on public.study_rooms
  as restrictive for insert to authenticated with check (created_by = (select auth.uid()));
create policy focusroom_room_update_guard on public.study_rooms
  as restrictive for update to authenticated using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));
create policy focusroom_room_delete_guard on public.study_rooms
  as restrictive for delete to authenticated using (created_by = (select auth.uid()));

revoke all on public.room_messages from public, anon;
revoke update, delete on public.room_messages from authenticated;
create policy focusroom_chat_read_guard on public.room_messages
  as restrictive for select to authenticated using (public.focusroom_has_active_membership(room_id));
create policy focusroom_chat_insert_guard on public.room_messages
  as restrictive for insert to authenticated with check (
    public.focusroom_has_active_membership(room_id)
    and sender_id = (select auth.uid())
    and type = 'text'
    and char_length(content) between 1 and 2000
    and btrim(content) <> ''
    and file_url is null
  );

-- Existing membership reads need an explicit verified permissive policy. This
-- guard blocks private roster disclosure to a nonmember, including direct API reads.
create function public.focusroom_can_view_roster(p_room_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.study_rooms r
    where r.id = p_room_id and (
      r.is_private = false or r.created_by = (select auth.uid()) or
      exists (select from public.room_members m
              where m.room_id = r.id and m.user_id = (select auth.uid()))
    )
  );
$$;
revoke all on function public.focusroom_can_view_roster(uuid) from public, anon;
grant execute on function public.focusroom_can_view_roster(uuid) to authenticated;
revoke select on public.room_members from public, anon;
create policy focusroom_roster_read_guard on public.room_members
  as restrictive for select to authenticated using (public.focusroom_can_view_roster(room_id));

-- Match existing permissive policies and publication membership to this security
-- design. Inventory and lock down legacy rooms/messages and sender views separately.
commit;
