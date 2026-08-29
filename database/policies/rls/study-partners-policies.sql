-- ═══════════════════════════════════════════════════════════════
-- FocusRoom — Study Partner Tables: RLS Policies & Grants
-- Run this in your Supabase SQL Editor
-- NOTE: These tables already exist. This script only adds missing
--       grants and RLS policies so the app can read/write them.
-- ═══════════════════════════════════════════════════════════════

-- ── Grant table access to authenticated and service_role ──────
grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete
  on public.study_partner_requests
  to authenticated, service_role;

grant select, insert, update, delete
  on public.study_partners
  to authenticated, service_role;

grant select, insert, update, delete
  on public.user_presence
  to authenticated, service_role;

-- ── Enable RLS on all three tables ───────────────────────────
alter table public.study_partner_requests enable row level security;
alter table public.study_partners          enable row level security;
alter table public.user_presence           enable row level security;

-- ════════════════════════════════════════════════════════════════
-- study_partner_requests
-- Expected columns: id, sender_id, receiver_id, status, message, created_at, updated_at
-- ════════════════════════════════════════════════════════════════

-- Sender can see requests they sent
drop policy if exists "Users see requests they sent" on public.study_partner_requests;
create policy "Users see requests they sent"
  on public.study_partner_requests for select
  using (sender_id = (select auth.uid()));

-- Receiver can see requests sent to them
drop policy if exists "Users see requests they received" on public.study_partner_requests;
create policy "Users see requests they received"
  on public.study_partner_requests for select
  using (receiver_id = (select auth.uid()));

-- Anyone authenticated can send a new request (as long as they're the sender)
drop policy if exists "Users can send requests" on public.study_partner_requests;
create policy "Users can send requests"
  on public.study_partner_requests for insert
  with check (sender_id = (select auth.uid()));

-- Receiver can update status (accept/decline); sender can cancel (delete)
drop policy if exists "Users can update request status" on public.study_partner_requests;
create policy "Users can update request status"
  on public.study_partner_requests for update
  using (
    receiver_id = (select auth.uid()) or
    sender_id   = (select auth.uid())
  )
  with check (
    receiver_id = (select auth.uid()) or
    sender_id   = (select auth.uid())
  );

-- Sender can cancel (delete) a pending request; receiver can also delete
drop policy if exists "Users can delete their requests" on public.study_partner_requests;
create policy "Users can delete their requests"
  on public.study_partner_requests for delete
  using (
    sender_id   = (select auth.uid()) or
    receiver_id = (select auth.uid())
  );

-- ════════════════════════════════════════════════════════════════
-- study_partners
-- Expected columns: id, user_id_1, user_id_2, created_at
-- (or: id, user_a_id, user_b_id, created_at — adjust if different)
-- ════════════════════════════════════════════════════════════════

-- Partners can view their own partner rows
drop policy if exists "Partners can see their partner records" on public.study_partners;
create policy "Partners can see their partner records"
  on public.study_partners for select
  using (
    user_id_1 = (select auth.uid()) or
    user_id_2 = (select auth.uid())
  );

-- Service role inserts (via createAdminClient) on accept
drop policy if exists "Service can insert partner records" on public.study_partners;
create policy "Service can insert partner records"
  on public.study_partners for insert
  with check (
    user_id_1 = (select auth.uid()) or
    user_id_2 = (select auth.uid())
  );

-- Either partner can remove the partnership
drop policy if exists "Partners can delete their record" on public.study_partners;
create policy "Partners can delete their record"
  on public.study_partners for delete
  using (
    user_id_1 = (select auth.uid()) or
    user_id_2 = (select auth.uid())
  );

-- ════════════════════════════════════════════════════════════════
-- user_presence
-- Expected columns: user_id, status, last_seen, updated_at
-- ════════════════════════════════════════════════════════════════

-- All authenticated users can read presence (needed for online status)
drop policy if exists "Anyone can read user presence" on public.user_presence;
create policy "Anyone can read user presence"
  on public.user_presence for select
  using (true);

-- Users can only update their own presence
drop policy if exists "Users update their own presence" on public.user_presence;
create policy "Users update their own presence"
  on public.user_presence for update
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Users can insert their own presence row
drop policy if exists "Users insert their own presence" on public.user_presence;
create policy "Users insert their own presence"
  on public.user_presence for insert
  with check (user_id = (select auth.uid()));

-- ── Performance indexes ──────────────────────────────────────
create index if not exists spr_sender_idx
  on public.study_partner_requests (sender_id);

create index if not exists spr_receiver_idx
  on public.study_partner_requests (receiver_id);

create index if not exists sp_user1_idx
  on public.study_partners (user_id_1);

create index if not exists sp_user2_idx
  on public.study_partners (user_id_2);

create index if not exists up_user_idx
  on public.user_presence (user_id);
