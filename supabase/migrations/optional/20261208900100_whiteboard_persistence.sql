-- Optional proposal. Apply after defining board conflict resolution and retention.
begin;
create table public.focusroom_whiteboard_snapshots (
  room_id uuid primary key references public.study_rooms(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 262144),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default statement_timestamp()
);
alter table public.focusroom_whiteboard_snapshots enable row level security;
revoke all on public.focusroom_whiteboard_snapshots from public, anon, authenticated;
grant select on public.focusroom_whiteboard_snapshots to authenticated;
create policy whiteboard_member_read on public.focusroom_whiteboard_snapshots to authenticated
  using (public.is_room_member(room_id));
create function public.save_focusroom_whiteboard(p_room uuid, p_revision bigint, p_snapshot jsonb)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare saved_revision bigint;
begin
  perform 1 from public.study_rooms where id = p_room for update;
  if not public.is_room_member(p_room) then raise insufficient_privilege; end if;
  if p_revision = 0 then
    insert into public.focusroom_whiteboard_snapshots (room_id,snapshot,updated_by)
    values (p_room,p_snapshot,auth.uid()) on conflict (room_id) do nothing
    returning revision into saved_revision;
  else
    update public.focusroom_whiteboard_snapshots
    set snapshot = p_snapshot, revision = revision + 1,
      updated_by = auth.uid(), updated_at = statement_timestamp()
    where room_id = p_room and revision = p_revision returning revision into saved_revision;
  end if;
  if saved_revision is null then raise exception 'Whiteboard revision conflict' using errcode = '40001'; end if;
  return saved_revision;
end;
$$;
revoke all on function public.save_focusroom_whiteboard(uuid,bigint,jsonb) from public, anon;
grant execute on function public.save_focusroom_whiteboard(uuid,bigint,jsonb) to authenticated;
commit;
