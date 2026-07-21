-- ═══════════════════════════════════════════════════════════════
-- FocusRoom — Row-Level Security Policies
-- Run AFTER study-rooms-schema.sql in Supabase SQL Editor.
-- ═══════════════════════════════════════════════════════════════

-- ── Enable RLS on all tables ──
alter table public.users                enable row level security;
alter table public.rooms                enable row level security;
alter table public.messages             enable row level security;
alter table public.whiteboard_snapshots enable row level security;
alter table public.room_members         enable row level security;

-- ══════════════════════════
-- users
-- ══════════════════════════
-- Anyone authenticated can read user profiles (needed for chat display names)
create policy "users: authenticated can read"
  on public.users for select
  using (auth.role() = 'authenticated');

-- Users can only update their own profile
create policy "users: update own"
  on public.users for update
  using (auth.uid() = id);

-- ══════════════════════════
-- rooms
-- ══════════════════════════
-- Public rooms are readable by all authenticated users
create policy "rooms: read public"
  on public.rooms for select
  using (
    auth.role() = 'authenticated'
    and (is_private = false or host_id = auth.uid())
  );

-- Private rooms: readable only by host or members
create policy "rooms: read private if member"
  on public.rooms for select
  using (
    auth.role() = 'authenticated'
    and is_private = true
    and (
      host_id = auth.uid()
      or exists (
        select 1 from public.room_members
        where room_members.room_id = rooms.id
          and room_members.user_id = auth.uid()
      )
    )
  );

-- Any authenticated user can create a room
create policy "rooms: insert"
  on public.rooms for insert
  with check (auth.role() = 'authenticated' and host_id = auth.uid());

-- Only the host can update or delete their room
create policy "rooms: update own"
  on public.rooms for update
  using (auth.uid() = host_id);

create policy "rooms: delete own"
  on public.rooms for delete
  using (auth.uid() = host_id);

-- ══════════════════════════
-- messages
-- ══════════════════════════
-- Participants (room_members) and hosts can read messages in a room
create policy "messages: read for room members"
  on public.messages for select
  using (
    auth.role() = 'authenticated'
    and (
      -- Room is public
      exists (
        select 1 from public.rooms r
        where r.id = messages.room_id and r.is_private = false
      )
      or
      -- User is a member or the host
      exists (
        select 1 from public.room_members rm
        where rm.room_id = messages.room_id and rm.user_id = auth.uid()
      )
      or
      exists (
        select 1 from public.rooms r
        where r.id = messages.room_id and r.host_id = auth.uid()
      )
    )
  );

-- Participants can insert their own messages
create policy "messages: insert as self"
  on public.messages for insert
  with check (
    auth.role() = 'authenticated'
    and user_id = auth.uid()
    and (
      exists (
        select 1 from public.rooms r
        where r.id = messages.room_id and r.is_private = false
      )
      or
      exists (
        select 1 from public.room_members rm
        where rm.room_id = messages.room_id and rm.user_id = auth.uid()
      )
      or
      exists (
        select 1 from public.rooms r
        where r.id = messages.room_id and r.host_id = auth.uid()
      )
    )
  );

-- Users can delete their own messages; hosts can delete any message in their room
create policy "messages: delete own or as host"
  on public.messages for delete
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.rooms r
      where r.id = messages.room_id and r.host_id = auth.uid()
    )
  );

-- ══════════════════════════
-- whiteboard_snapshots
-- ══════════════════════════
create policy "whiteboard: read for room members"
  on public.whiteboard_snapshots for select
  using (
    auth.role() = 'authenticated'
    and (
      exists (
        select 1 from public.rooms r
        where r.id = whiteboard_snapshots.room_id and r.is_private = false
      )
      or
      exists (
        select 1 from public.room_members rm
        where rm.room_id = whiteboard_snapshots.room_id and rm.user_id = auth.uid()
      )
      or
      exists (
        select 1 from public.rooms r
        where r.id = whiteboard_snapshots.room_id and r.host_id = auth.uid()
      )
    )
  );

create policy "whiteboard: upsert for room members"
  on public.whiteboard_snapshots for insert
  with check (
    auth.role() = 'authenticated'
    and (
      exists (
        select 1 from public.rooms r
        where r.id = whiteboard_snapshots.room_id and (r.is_private = false or r.host_id = auth.uid())
      )
      or
      exists (
        select 1 from public.room_members rm
        where rm.room_id = whiteboard_snapshots.room_id and rm.user_id = auth.uid()
      )
    )
  );

create policy "whiteboard: update for room members"
  on public.whiteboard_snapshots for update
  using (
    auth.role() = 'authenticated'
    and (
      exists (
        select 1 from public.rooms r
        where r.id = whiteboard_snapshots.room_id and (r.is_private = false or r.host_id = auth.uid())
      )
      or
      exists (
        select 1 from public.room_members rm
        where rm.room_id = whiteboard_snapshots.room_id and rm.user_id = auth.uid()
      )
    )
  );

-- ══════════════════════════
-- room_members
-- ══════════════════════════
create policy "room_members: read own"
  on public.room_members for select
  using (auth.uid() = user_id or exists (
    select 1 from public.rooms r where r.id = room_members.room_id and r.host_id = auth.uid()
  ));

create policy "room_members: insert self"
  on public.room_members for insert
  with check (auth.uid() = user_id);

create policy "room_members: delete self or host"
  on public.room_members for delete
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.rooms r where r.id = room_members.room_id and r.host_id = auth.uid()
    )
  );

-- ── Enable realtime for messages and whiteboard_snapshots ──
-- Run in Supabase Dashboard → Database → Replication → enable for these tables
-- or via SQL:
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.whiteboard_snapshots;
