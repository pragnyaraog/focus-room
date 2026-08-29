-- ═══════════════════════════════════════════════════════════════
-- FocusRoom — Notifications & Preferences Schema
-- Run this script in your Supabase SQL Editor (https://app.supabase.com -> SQL Editor)
-- ═══════════════════════════════════════════════════════════════

-- 1. Create `notifications` table if it does not exist
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null,
  title       text not null,
  message     text default '',
  is_read     boolean not null default false,
  created_at  timestamptz not null default now(),
  entity_type text,
  entity_id   text,
  metadata    jsonb
);

-- 2. Create `notification_preferences` table if it does not exist
create table if not exists public.notification_preferences (
  user_id                  uuid primary key references auth.users(id) on delete cascade,
  session_reminders        boolean not null default true,
  study_partner_invites    boolean not null default true,
  ai_coach_suggestions     boolean not null default false,
  new_messages             boolean not null default true,
  room_invites             boolean not null default true,
  weekly_progress_summary  boolean not null default false,
  product_updates          boolean not null default false,
  updated_at               timestamptz not null default now()
);

-- 3. Enable RLS on both tables
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;

-- 4. RLS Policies for `notifications`
drop policy if exists "Users can view their own notifications" on public.notifications;
create policy "Users can view their own notifications"
  on public.notifications for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own notifications" on public.notifications;
create policy "Users can update their own notifications"
  on public.notifications for update
  using ((select auth.uid()) = user_id);

-- 5. RLS Policies for `notification_preferences`
drop policy if exists "Users can view their own preferences" on public.notification_preferences;
create policy "Users can view their own preferences"
  on public.notification_preferences for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own preferences" on public.notification_preferences;
create policy "Users can update their own preferences"
  on public.notification_preferences for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own preferences" on public.notification_preferences;
create policy "Users can insert their own preferences"
  on public.notification_preferences for insert
  with check ((select auth.uid()) = user_id);

-- 6. Indexes for optimized performance
create index if not exists notifications_user_id_created_at_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_id_is_read_idx
  on public.notifications (user_id, is_read);
