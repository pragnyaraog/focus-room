-- ═══════════════════════════════════════════════════════════════
-- FocusRoom — User Followers Table & Relationship Setup
-- Run this script in your Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════════

-- 1. Create `user_followers` table if it does not exist
create table if not exists public.user_followers (
  id           uuid primary key default gen_random_uuid(),
  follower_id  uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  status       text not null default 'pending', -- 'pending' | 'accepted'
  created_at   timestamptz not null default now(),
  constraint prevent_self_follow check (follower_id <> following_id),
  constraint unique_user_follow unique (follower_id, following_id)
);

-- Ensure `status` column exists if table was created previously
alter table public.user_followers add column if not exists status text not null default 'pending';

-- Ensure `actor_id` column exists on notifications table
alter table public.notifications add column if not exists actor_id uuid references public.profiles(id) on delete cascade;
alter table public.notifications add column if not exists action_label text;

-- 2. Indexes for fast query performance
create index if not exists idx_user_followers_follower_id on public.user_followers(follower_id);
create index if not exists idx_user_followers_following_id on public.user_followers(following_id);
create index if not exists idx_user_followers_status on public.user_followers(status);

-- 3. Grant permissions to authenticated and service roles
grant usage on schema public to anon, authenticated;
grant all on table public.user_followers to authenticated, service_role;
grant select on table public.user_followers to anon;

-- 4. Enable Row Level Security (RLS)
alter table public.user_followers enable row level security;

-- 5. RLS Policies
drop policy if exists "Followers relationships viewable by everyone" on public.user_followers;
create policy "Followers relationships viewable by everyone"
  on public.user_followers for select
  using (true);

drop policy if exists "Authenticated users can create follow relationship" on public.user_followers;
create policy "Authenticated users can create follow relationship"
  on public.user_followers for insert
  with check ((select auth.uid()) = follower_id);

drop policy if exists "Users can update follow relationship" on public.user_followers;
create policy "Users can update follow relationship"
  on public.user_followers for update
  using ((select auth.uid()) = following_id or (select auth.uid()) = follower_id);

drop policy if exists "Users can delete their own follow relationship" on public.user_followers;
create policy "Users can delete their own follow relationship"
  on public.user_followers for delete
  using ((select auth.uid()) = follower_id or (select auth.uid()) = following_id);
