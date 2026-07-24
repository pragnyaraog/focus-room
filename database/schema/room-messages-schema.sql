-- ═══════════════════════════════════════════════════════════════
-- FocusRoom — Room Messages Table, View & Permissions Setup
-- Run this in your Supabase SQL Editor (https://app.supabase.com -> SQL Editor)
-- ═══════════════════════════════════════════════════════════════

-- 1. Create `room_messages` table
create table if not exists public.room_messages (
  id          uuid primary key default gen_random_uuid(),
  room_id     text not null,
  sender_id   uuid references auth.users(id) on delete set null,
  type        text not null default 'text',
  content     text not null check (char_length(content) between 1 and 4000),
  file_url    text,
  created_at  timestamptz not null default now()
);

-- 2. Drop strict FK constraint on room_id so test/custom room IDs insert without errors
alter table public.room_messages drop constraint if exists room_messages_room_id_fkey;

-- 3. Grant explicit table permissions (Fixes 'permission denied for table room_messages')
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.room_messages to anon, authenticated, service_role;

-- 4. Enable RLS and add public policies
alter table public.room_messages enable row level security;

drop policy if exists "Anyone can read room messages" on public.room_messages;
create policy "Anyone can read room messages"
  on public.room_messages for select
  using (true);

drop policy if exists "Anyone can insert room messages" on public.room_messages;
create policy "Anyone can insert room messages"
  on public.room_messages for insert
  with check (true);

-- 5. Create `room_messages_with_sender` view
create or replace view public.room_messages_with_sender as
select
  m.id,
  m.room_id,
  m.sender_id,
  m.type,
  m.content,
  m.file_url,
  m.created_at,
  coalesce(p.full_name, u.name, 'User') as sender_full_name,
  coalesce(p.username, split_part(u.name, ' ', 1), 'User') as sender_username,
  coalesce(p.avatar_url, u.avatar_url) as sender_avatar_url
from public.room_messages m
left join public.profiles p on m.sender_id = p.id
left join public.users u on m.sender_id = u.id;

grant select, all on public.room_messages_with_sender to anon, authenticated, service_role;

-- 6. Enable Realtime publication
alter publication supabase_realtime add table public.room_messages;
