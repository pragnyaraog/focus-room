-- Fresh-install starting schema. Install forward migrations before exposing the API.

begin;

set local search_path = public, extensions, pg_catalog;

do $$ begin
  if current_user <> 'postgres' then
    raise exception 'Fresh application baseline must run as postgres';
  end if;
  if to_regtype('public.vector') is null or to_regprocedure('extensions.uuid_generate_v4()') is null then
    raise exception 'Provision pgvector in public and uuid-ossp in extensions before the application baseline';
  end if;
end $$;

create type public.achievement_requirement_type as enum ('streak_days', 'total_hours', 'sessions_with_partner', 'night_session', 'early_session');

create type public.doubt_sender as enum ('user', 'ai');

create type public.match_status as enum ('pending', 'accepted', 'rejected', 'expired');

create type public.member_role as enum ('host', 'moderator', 'member');

create type public.message_type as enum ('text', 'file', 'system', 'ai');

create type public.notification_type as enum ('study_partner_invite_accepted', 'ai_coach_suggestion', 'new_message', 'room_invite', 'session_reminder', 'mention');

create type public.room_status as enum ('active', 'archived', 'closed');

create type public.task_priority as enum ('low', 'medium', 'high');

create table public.achievements (
  "id" uuid default uuid_generate_v4() not null,
  "code" text not null,
  "title" text not null,
  "description" text,
  "icon" text,
  "requirement_type" achievement_requirement_type not null,
  "requirement_value" numeric,
  "sort_order" integer default 0 not null
);

alter table public.achievements enable row level security;

create table public.ai_match_preferences (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid not null,
  "subjects" text[] default '{}'::text[],
  "goals" text,
  "preferred_group_size" integer,
  "availability" jsonb default '{}'::jsonb,
  "updated_at" timestamp with time zone default now() not null,
  "exam" text,
  "languages" text[] default '{}'::text[]
);

alter table public.ai_match_preferences enable row level security;

create table public.ai_matches (
  "id" uuid default uuid_generate_v4() not null,
  "user_a_id" uuid not null,
  "user_b_id" uuid not null,
  "compatibility_score" numeric(5,2),
  "status" match_status default 'pending'::match_status not null,
  "created_at" timestamp with time zone default now() not null,
  "match_reason" text,
  "shared_subjects" text[] default '{}'::text[]
);

alter table public.ai_matches enable row level security;

create table public.analytics_events (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid,
  "event_type" text not null,
  "metadata" jsonb default '{}'::jsonb,
  "created_at" timestamp with time zone default now() not null
);

alter table public.analytics_events enable row level security;

create table public.calendar_events (
  "id" uuid default uuid_generate_v4() not null,
  "owner_id" uuid not null,
  "room_id" uuid,
  "title" text not null,
  "description" text,
  "start_time" timestamp with time zone not null,
  "end_time" timestamp with time zone not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null
);

alter table public.calendar_events enable row level security;

create table public.document_chunks (
  "id" uuid default uuid_generate_v4() not null,
  "document_id" uuid not null,
  "content" text not null,
  "embedding" vector(768),
  "chunk_index" integer not null,
  "created_at" timestamp with time zone default now() not null
);

alter table public.document_chunks enable row level security;

create table public.documents (
  "id" uuid default uuid_generate_v4() not null,
  "owner_id" uuid not null,
  "room_id" uuid,
  "title" text not null,
  "file_url" text not null,
  "created_at" timestamp with time zone default now() not null
);

alter table public.documents enable row level security;

create table public.doubt_messages (
  "id" uuid default uuid_generate_v4() not null,
  "session_id" uuid not null,
  "sender" doubt_sender not null,
  "content" text not null,
  "created_at" timestamp with time zone default now() not null
);

alter table public.doubt_messages enable row level security;

create table public.doubt_sessions (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid not null,
  "room_id" uuid,
  "title" text,
  "created_at" timestamp with time zone default now() not null
);

alter table public.doubt_sessions enable row level security;

create table public.match_messages (
  "id" uuid default gen_random_uuid() not null,
  "match_id" text not null,
  "sender_id" uuid,
  "content" text not null,
  "created_at" timestamp with time zone default now()
);

alter table public.match_messages enable row level security;

create table public.note_ai_history (
  "id" uuid default gen_random_uuid() not null,
  "note_id" uuid not null,
  "summary" text not null,
  "created_at" timestamp with time zone default now()
);

alter table public.note_ai_history enable row level security;

create table public.note_public_links (
  "id" uuid default gen_random_uuid() not null,
  "note_id" uuid not null,
  "token" text not null,
  "created_by" uuid not null,
  "expires_at" timestamp with time zone,
  "created_at" timestamp with time zone default now()
);

alter table public.note_public_links enable row level security;

create table public.note_shares (
  "id" uuid default gen_random_uuid() not null,
  "note_id" uuid not null,
  "shared_by" uuid not null,
  "shared_with" uuid not null,
  "permission" text not null,
  "created_at" timestamp with time zone default now()
);

alter table public.note_shares enable row level security;

create table public.notes (
  "id" uuid default uuid_generate_v4() not null,
  "owner_id" uuid not null,
  "room_id" uuid,
  "title" text not null,
  "content" text,
  "file_url" text,
  "is_shared" boolean default false not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "subject" text,
  "is_pinned" boolean default false,
  "is_public" boolean default false,
  "deleted_at" timestamp with time zone
);

alter table public.notes enable row level security;

create table public.notification_preferences (
  "user_id" uuid not null,
  "session_reminders" boolean default true not null,
  "study_partner_invites" boolean default true not null,
  "ai_coach_suggestions" boolean default false not null,
  "new_messages" boolean default true not null,
  "room_invites" boolean default true not null,
  "weekly_progress_summary" boolean default false not null,
  "product_updates" boolean default false not null,
  "updated_at" timestamp with time zone default now() not null
);

alter table public.notification_preferences enable row level security;

create table public.notifications (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid not null,
  "type" notification_type not null,
  "title" text not null,
  "body" text,
  "action_url" text,
  "action_label" text,
  "related_room_id" uuid,
  "is_read" boolean default false not null,
  "created_at" timestamp with time zone default now() not null,
  "actor_id" uuid
);

alter table public.notifications enable row level security;

create table public.profiles (
  "id" uuid not null,
  "username" text not null,
  "full_name" text,
  "avatar_url" text,
  "bio" text,
  "study_interests" text[] default '{}'::text[],
  "education_level" text,
  "timezone" text default 'UTC'::text,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "study_style" text[] default '{}'::text[]
);

alter table public.profiles enable row level security;

create table public.room_members (
  "id" uuid default uuid_generate_v4() not null,
  "room_id" uuid not null,
  "user_id" uuid not null,
  "role" member_role default 'member'::member_role not null,
  "joined_at" timestamp with time zone default now() not null
);

alter table public.room_members enable row level security;

create table public.room_messages (
  "id" uuid default uuid_generate_v4() not null,
  "room_id" uuid not null,
  "sender_id" uuid,
  "type" message_type default 'text'::message_type not null,
  "content" text not null,
  "file_url" text,
  "created_at" timestamp with time zone default now() not null
);

alter table public.room_messages enable row level security;

create table public.study_partner_requests (
  "id" uuid default gen_random_uuid() not null,
  "sender_id" uuid not null,
  "receiver_id" uuid not null,
  "status" text default 'pending'::text not null,
  "created_at" timestamp with time zone default now(),
  "updated_at" timestamp with time zone default now()
);

alter table public.study_partner_requests enable row level security;

create table public.study_partners (
  "id" uuid default gen_random_uuid() not null,
  "user1_id" uuid not null,
  "user2_id" uuid not null,
  "created_at" timestamp with time zone default now()
);

alter table public.study_partners enable row level security;

create table public.study_rooms (
  "id" uuid default uuid_generate_v4() not null,
  "name" text not null,
  "description" text,
  "subject" text,
  "status" room_status default 'active'::room_status not null,
  "is_private" boolean default false not null,
  "max_members" integer default 20,
  "created_by" uuid not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "difficulty" text default 'Easy'::text,
  "language" text default 'English'::text,
  "room_code" text
);

alter table public.study_rooms enable row level security;

create table public.study_sessions (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid not null,
  "room_id" uuid,
  "started_at" timestamp with time zone default now() not null,
  "ended_at" timestamp with time zone,
  "duration_seconds" integer,
  "subject" text,
  "topic" text,
  "planned_duration_seconds" integer
);

alter table public.study_sessions enable row level security;

create table public.study_streaks (
  "user_id" uuid not null,
  "current_streak" integer default 0 not null,
  "longest_streak" integer default 0 not null,
  "last_active_date" date,
  "updated_at" timestamp with time zone default now() not null
);

alter table public.study_streaks enable row level security;

create table public.study_tasks (
  "id" uuid default uuid_generate_v4() not null,
  "owner_id" uuid not null,
  "title" text not null,
  "subject" text,
  "priority" task_priority default 'medium'::task_priority not null,
  "due_date" date,
  "is_completed" boolean default false not null,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null
);

alter table public.study_tasks enable row level security;

create table public.topic_scores (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid not null,
  "subject" text not null,
  "topic" text not null,
  "score_percentage" numeric(5,2) not null,
  "recorded_at" timestamp with time zone default now() not null
);

alter table public.topic_scores enable row level security;

create table public.user_achievements (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid not null,
  "achievement_id" uuid not null,
  "unlocked_at" timestamp with time zone default now() not null
);

alter table public.user_achievements enable row level security;

create table public.user_followers (
  "id" uuid default gen_random_uuid() not null,
  "follower_id" uuid,
  "following_id" uuid,
  "created_at" timestamp with time zone default now(),
  "status" text default 'pending'::text not null
);

alter table public.user_followers enable row level security;

create table public.user_presence (
  "user_id" uuid not null,
  "status" text default 'offline'::text,
  "current_room_id" uuid,
  "last_seen" timestamp with time zone default now(),
  "updated_at" timestamp with time zone default now()
);

alter table public.user_presence enable row level security;

create table public.user_sessions (
  "id" uuid default uuid_generate_v4() not null,
  "user_id" uuid not null,
  "device_label" text not null,
  "location_label" text,
  "last_active_at" timestamp with time zone default now() not null,
  "is_current" boolean default false not null,
  "created_at" timestamp with time zone default now() not null
);

alter table public.user_sessions enable row level security;

alter table public.achievements add constraint "achievements_code_key" UNIQUE (code);

alter table public.achievements add constraint "achievements_pkey" PRIMARY KEY (id);

alter table public.ai_match_preferences add constraint "ai_match_preferences_pkey" PRIMARY KEY (id);

alter table public.ai_match_preferences add constraint "ai_match_preferences_user_id_key" UNIQUE (user_id);

alter table public.ai_matches add constraint "ai_matches_check" CHECK ((user_a_id <> user_b_id));

alter table public.ai_matches add constraint "ai_matches_pkey" PRIMARY KEY (id);

alter table public.analytics_events add constraint "analytics_events_pkey" PRIMARY KEY (id);

alter table public.calendar_events add constraint "calendar_events_pkey" PRIMARY KEY (id);

alter table public.document_chunks add constraint "document_chunks_pkey" PRIMARY KEY (id);

alter table public.documents add constraint "documents_pkey" PRIMARY KEY (id);

alter table public.doubt_messages add constraint "doubt_messages_pkey" PRIMARY KEY (id);

alter table public.doubt_sessions add constraint "doubt_sessions_pkey" PRIMARY KEY (id);

alter table public.match_messages add constraint "match_messages_pkey" PRIMARY KEY (id);

alter table public.note_ai_history add constraint "note_ai_history_pkey" PRIMARY KEY (id);

alter table public.note_public_links add constraint "note_public_links_pkey" PRIMARY KEY (id);

alter table public.note_public_links add constraint "note_public_links_token_key" UNIQUE (token);

alter table public.note_shares add constraint "note_shares_permission_check" CHECK ((permission = ANY (ARRAY['viewer'::text, 'editor'::text])));

alter table public.note_shares add constraint "note_shares_pkey" PRIMARY KEY (id);

alter table public.notes add constraint "notes_pkey" PRIMARY KEY (id);

alter table public.notification_preferences add constraint "notification_preferences_pkey" PRIMARY KEY (user_id);

alter table public.notifications add constraint "notifications_pkey" PRIMARY KEY (id);

alter table public.profiles add constraint "profiles_pkey" PRIMARY KEY (id);

alter table public.profiles add constraint "profiles_username_key" UNIQUE (username);

alter table public.room_members add constraint "room_members_pkey" PRIMARY KEY (id);

alter table public.room_members add constraint "room_members_room_id_user_id_key" UNIQUE (room_id, user_id);

alter table public.room_messages add constraint "room_messages_pkey" PRIMARY KEY (id);

alter table public.study_partner_requests add constraint "study_partner_requests_pkey" PRIMARY KEY (id);

alter table public.study_partner_requests add constraint "study_partner_requests_sender_id_receiver_id_key" UNIQUE (sender_id, receiver_id);

alter table public.study_partner_requests add constraint "study_partner_requests_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text])));

alter table public.study_partners add constraint "study_partners_pkey" PRIMARY KEY (id);

alter table public.study_partners add constraint "study_partners_user1_id_user2_id_key" UNIQUE (user1_id, user2_id);

alter table public.study_rooms add constraint "study_rooms_difficulty_check" CHECK ((difficulty = ANY (ARRAY['Easy'::text, 'Medium'::text, 'Hard'::text])));

alter table public.study_rooms add constraint "study_rooms_language_check" CHECK ((language = ANY (ARRAY['English'::text, 'Hindi'::text, 'Telugu'::text, 'other'::text])));

alter table public.study_rooms add constraint "study_rooms_pkey" PRIMARY KEY (id);

alter table public.study_rooms add constraint "study_rooms_room_code_key" UNIQUE (room_code);

alter table public.study_sessions add constraint "study_sessions_pkey" PRIMARY KEY (id);

alter table public.study_streaks add constraint "study_streaks_pkey" PRIMARY KEY (user_id);

alter table public.study_tasks add constraint "study_tasks_pkey" PRIMARY KEY (id);

alter table public.topic_scores add constraint "topic_scores_pkey" PRIMARY KEY (id);

alter table public.topic_scores add constraint "topic_scores_score_percentage_check" CHECK (((score_percentage >= (0)::numeric) AND (score_percentage <= (100)::numeric)));

alter table public.user_achievements add constraint "user_achievements_pkey" PRIMARY KEY (id);

alter table public.user_achievements add constraint "user_achievements_user_id_achievement_id_key" UNIQUE (user_id, achievement_id);

alter table public.user_followers add constraint "user_followers_follower_id_following_id_key" UNIQUE (follower_id, following_id);

alter table public.user_followers add constraint "user_followers_pkey" PRIMARY KEY (id);

alter table public.user_presence add constraint "user_presence_pkey" PRIMARY KEY (user_id);

alter table public.user_sessions add constraint "user_sessions_pkey" PRIMARY KEY (id);

alter table public.ai_match_preferences add constraint "ai_match_preferences_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.ai_matches add constraint "ai_matches_user_a_id_fkey" FOREIGN KEY (user_a_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.ai_matches add constraint "ai_matches_user_b_id_fkey" FOREIGN KEY (user_b_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.analytics_events add constraint "analytics_events_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.calendar_events add constraint "calendar_events_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.calendar_events add constraint "calendar_events_room_id_fkey" FOREIGN KEY (room_id) REFERENCES study_rooms(id) ON DELETE SET NULL;

alter table public.document_chunks add constraint "document_chunks_document_id_fkey" FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE;

alter table public.documents add constraint "documents_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.documents add constraint "documents_room_id_fkey" FOREIGN KEY (room_id) REFERENCES study_rooms(id) ON DELETE SET NULL;

alter table public.doubt_messages add constraint "doubt_messages_session_id_fkey" FOREIGN KEY (session_id) REFERENCES doubt_sessions(id) ON DELETE CASCADE;

alter table public.doubt_sessions add constraint "doubt_sessions_room_id_fkey" FOREIGN KEY (room_id) REFERENCES study_rooms(id) ON DELETE SET NULL;

alter table public.doubt_sessions add constraint "doubt_sessions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.match_messages add constraint "match_messages_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES auth.users(id);

alter table public.note_ai_history add constraint "note_ai_history_note_id_fkey" FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE;

alter table public.note_public_links add constraint "note_public_links_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.note_public_links add constraint "note_public_links_note_id_fkey" FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE;

alter table public.note_shares add constraint "note_shares_note_id_fkey" FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE;

alter table public.note_shares add constraint "note_shares_shared_by_fkey" FOREIGN KEY (shared_by) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.note_shares add constraint "note_shares_shared_with_fkey" FOREIGN KEY (shared_with) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.notes add constraint "notes_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.notes add constraint "notes_room_id_fkey" FOREIGN KEY (room_id) REFERENCES study_rooms(id) ON DELETE SET NULL;

alter table public.notification_preferences add constraint "notification_preferences_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.notifications add constraint "notifications_actor_id_fkey" FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.notifications add constraint "notifications_related_room_id_fkey" FOREIGN KEY (related_room_id) REFERENCES study_rooms(id) ON DELETE SET NULL;

alter table public.notifications add constraint "notifications_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.profiles add constraint "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.room_members add constraint "room_members_room_id_fkey" FOREIGN KEY (room_id) REFERENCES study_rooms(id) ON DELETE CASCADE;

alter table public.room_members add constraint "room_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.room_messages add constraint "room_messages_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.study_partner_requests add constraint "study_partner_requests_receiver_id_fkey" FOREIGN KEY (receiver_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.study_partner_requests add constraint "study_partner_requests_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.study_partners add constraint "study_partners_user1_id_fkey" FOREIGN KEY (user1_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.study_partners add constraint "study_partners_user2_id_fkey" FOREIGN KEY (user2_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.study_rooms add constraint "study_rooms_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.study_sessions add constraint "study_sessions_room_id_fkey" FOREIGN KEY (room_id) REFERENCES study_rooms(id) ON DELETE SET NULL;

alter table public.study_sessions add constraint "study_sessions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.study_streaks add constraint "study_streaks_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.study_tasks add constraint "study_tasks_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.topic_scores add constraint "topic_scores_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.user_achievements add constraint "user_achievements_achievement_id_fkey" FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE;

alter table public.user_achievements add constraint "user_achievements_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.user_followers add constraint "user_followers_follower_id_fkey" FOREIGN KEY (follower_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.user_followers add constraint "user_followers_following_id_fkey" FOREIGN KEY (following_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.user_presence add constraint "user_presence_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.user_sessions add constraint "user_sessions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

CREATE INDEX idx_ai_matches_users ON public.ai_matches USING btree (user_a_id, user_b_id);

CREATE INDEX idx_analytics_events_type_created ON public.analytics_events USING btree (event_type, created_at);

CREATE INDEX idx_analytics_events_user_id ON public.analytics_events USING btree (user_id, created_at);

CREATE INDEX idx_calendar_events_owner_id ON public.calendar_events USING btree (owner_id, start_time);

CREATE INDEX idx_document_chunks_document_id ON public.document_chunks USING btree (document_id);

CREATE INDEX idx_document_chunks_embedding ON public.document_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists='100');

CREATE INDEX idx_doubt_messages_session_id ON public.doubt_messages USING btree (session_id, created_at);

CREATE INDEX idx_ai_history_note ON public.note_ai_history USING btree (note_id);

CREATE INDEX idx_public_links_note ON public.note_public_links USING btree (note_id);

CREATE INDEX idx_note_shares_note ON public.note_shares USING btree (note_id);

CREATE INDEX idx_notes_owner ON public.notes USING btree (owner_id);

CREATE INDEX idx_notes_owner_id ON public.notes USING btree (owner_id);

CREATE INDEX idx_notes_subject ON public.notes USING btree (subject);

CREATE INDEX idx_notifications_user_created ON public.notifications USING btree (user_id, created_at DESC);

CREATE INDEX idx_notifications_user_unread ON public.notifications USING btree (user_id) WHERE (is_read = false);

CREATE INDEX idx_room_members_room_id ON public.room_members USING btree (room_id);

CREATE INDEX idx_room_members_user_id ON public.room_members USING btree (user_id);

CREATE INDEX idx_room_messages_room_id ON public.room_messages USING btree (room_id, created_at);

CREATE INDEX idx_study_sessions_user_id ON public.study_sessions USING btree (user_id);

CREATE INDEX idx_study_sessions_user_started ON public.study_sessions USING btree (user_id, started_at);

CREATE INDEX idx_study_tasks_owner_id ON public.study_tasks USING btree (owner_id, due_date);

CREATE INDEX study_tasks_due_date_idx ON public.study_tasks USING btree (due_date);

CREATE INDEX study_tasks_owner_idx ON public.study_tasks USING btree (owner_id);

CREATE INDEX idx_topic_scores_user ON public.topic_scores USING btree (user_id, topic);

CREATE INDEX idx_user_followers_follower_id ON public.user_followers USING btree (follower_id);

CREATE INDEX idx_user_followers_following_id ON public.user_followers USING btree (following_id);

CREATE INDEX idx_user_followers_status ON public.user_followers USING btree (status);

CREATE INDEX idx_user_sessions_user ON public.user_sessions USING btree (user_id, last_active_at DESC);

CREATE OR REPLACE FUNCTION public.check_and_unlock_achievements(target_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  ach record;
  total_hours numeric;
  current_streak_val integer;
  partner_sessions integer;
  has_night boolean;
  has_early boolean;
begin
  select coalesce(sum(duration_seconds), 0) / 3600.0 into total_hours
  from study_sessions where user_id = target_user_id and ended_at is not null;

  select coalesce(current_streak, 0) into current_streak_val
  from study_streaks where user_id = target_user_id;

  select count(*) into partner_sessions
  from study_sessions where user_id = target_user_id and room_id is not null and ended_at is not null;

  select exists(
    select 1 from study_sessions
    where user_id = target_user_id and extract(hour from started_at) >= 22
  ) into has_night;

  select exists(
    select 1 from study_sessions
    where user_id = target_user_id and extract(hour from started_at) < 7
  ) into has_early;

  for ach in select * from achievements loop
    if (ach.requirement_type = 'total_hours' and total_hours >= ach.requirement_value)
      or (ach.requirement_type = 'streak_days' and current_streak_val >= ach.requirement_value)
      or (ach.requirement_type = 'sessions_with_partner' and partner_sessions >= ach.requirement_value)
      or (ach.requirement_type = 'night_session' and has_night)
      or (ach.requirement_type = 'early_session' and has_early)
    then
      insert into user_achievements (user_id, achievement_id)
      values (target_user_id, ach.id)
      on conflict (user_id, achievement_id) do nothing;
    end if;
  end loop;
end;
$function$;

revoke all on function public.check_and_unlock_achievements(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_room_capacity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  current_count integer;
  room_max integer;
begin
  select count(*), (select max_members from study_rooms where id = new.room_id)
  into current_count, room_max
  from room_members
  where room_id = new.room_id;

  if room_max is not null and current_count >= room_max then
    raise exception 'ROOM_FULL: This room has reached its maximum capacity of % members', room_max;
  end if;

  return new;
end;
$function$;

revoke all on function public.check_room_capacity() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.compute_compatibility_score(user_a uuid, user_b uuid)
 RETURNS TABLE(score numeric, shared_subjects text[])
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  prefs_a ai_match_preferences%rowtype;
  prefs_b ai_match_preferences%rowtype;
  subject_overlap text[];
  overlap_ratio numeric;
  timezone_match numeric;
  total_score numeric;
begin
  select * into prefs_a from ai_match_preferences where user_id = user_a;
  select * into prefs_b from ai_match_preferences where user_id = user_b;

  if prefs_a is null or prefs_b is null then
    return query select 0::numeric, array[]::text[];
    return;
  end if;

  select array(
    select unnest(prefs_a.subjects)
    intersect
    select unnest(prefs_b.subjects)
  )
  into subject_overlap;

  overlap_ratio := coalesce(
    array_length(subject_overlap, 1)::numeric /
    nullif(
      greatest(
        array_length(prefs_a.subjects, 1),
        array_length(prefs_b.subjects, 1)
      ),
      0
    ),
    0
  );

  select case
    when a.timezone = b.timezone then 1.0
    else 0.3
  end
  into timezone_match
  from profiles a, profiles b
  where a.id = user_a
    and b.id = user_b;

  total_score := round(
    (overlap_ratio * 70 + timezone_match * 30)::numeric,
    2
  );

  return query
  select total_score,
         coalesce(subject_overlap, array[]::text[]);
end;
$function$;

revoke all on function public.compute_compatibility_score(uuid,uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_notification_if_enabled(target_user_id uuid, notif_type notification_type, notif_title text, notif_body text, notif_action_url text DEFAULT NULL::text, notif_action_label text DEFAULT NULL::text, notif_room_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  prefs notification_preferences%rowtype;
  should_send boolean := true;
begin
  select * into prefs from notification_preferences where user_id = target_user_id;

  if found then
    should_send := case notif_type
      when 'session_reminder' then prefs.session_reminders
      when 'study_partner_invite_accepted' then prefs.study_partner_invites
      when 'ai_coach_suggestion' then prefs.ai_coach_suggestions
      when 'new_message' then prefs.new_messages
      when 'room_invite' then prefs.room_invites
      else true
    end;
  end if;

  if should_send then
    insert into notifications (user_id, type, title, body, action_url, action_label, related_room_id)
    values (target_user_id, notif_type, notif_title, notif_body, notif_action_url, notif_action_label, notif_room_id);
  end if;
end;
$function$;

revoke all on function public.create_notification_if_enabled(uuid,notification_type,text,text,text,text,uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_room_member(target_room_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select exists (
    select 1 from room_members
    where room_id = target_room_id
    and user_id = auth.uid()
  );
$function$;

revoke all on function public.is_room_member(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_accessible_document_ids(target_user_id uuid, target_room_id uuid DEFAULT NULL::uuid)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select array_agg(id) from documents
  where owner_id = target_user_id
     or (target_room_id is not null and room_id = target_room_id and is_room_member(target_room_id));
$function$;

revoke all on function public.get_accessible_document_ids(uuid,uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_global_active_session_count()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  SELECT count(*)::integer FROM public.study_sessions WHERE ended_at IS NULL;
$function$;

revoke all on function public.get_global_active_session_count() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_room()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.room_members (room_id, user_id, role)
  values (new.id, new.created_by, 'host');
  return new;
end;
$function$;

revoke all on function public.handle_new_room() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user_notification_prefs()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$function$;

revoke all on function public.handle_new_user_notification_prefs() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id, full_name, username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    updated_at = now();
  return new;
end;
$function$;

revoke all on function public.handle_new_user_profile() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  insert into public.profiles (id, full_name, username)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    split_part(new.email, '@', 1)
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_task_completion()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.is_completed = true and old.is_completed = false then
    new.completed_at = now();
  elsif new.is_completed = false then
    new.completed_at = null;
  end if;
  return new;
end;
$function$;

revoke all on function public.handle_task_completion() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.match_document_chunks(query_embedding vector, match_document_ids uuid[], match_count integer DEFAULT 5)
 RETURNS TABLE(chunk_id uuid, document_id uuid, content text, similarity double precision)
 LANGUAGE sql
 STABLE
AS $function$
  select
    document_chunks.id,
    document_chunks.document_id,
    document_chunks.content,
    1 - (document_chunks.embedding <=> query_embedding) as similarity
  from document_chunks
  where document_chunks.document_id = any(match_document_ids)
  order by document_chunks.embedding <=> query_embedding
  limit match_count;
$function$;

revoke all on function public.match_document_chunks(vector,uuid[],integer) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_on_new_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  member record;
  sender_name text;
  room_name text;
begin
  select username into sender_name from profiles where id = new.sender_id;
  select name into room_name from study_rooms where id = new.room_id;

  for member in
    select user_id from room_members
    where room_id = new.room_id and user_id != new.sender_id
  loop
    perform create_notification_if_enabled(
      member.user_id,
      'new_message',
      sender_name || ' sent a message',
      left(new.content, 100),
      '/study-rooms/' || new.room_id,
      'View Message',
      new.room_id
    );
  end loop;

  return new;
end;
$function$;

revoke all on function public.notify_on_new_message() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_on_room_join()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  joiner_name text;
  room_creator uuid;
  room_name text;
begin
  if new.role = 'host' then
    return new; -- skip notifying about the creator's own auto-add
  end if;

  select username into joiner_name from profiles where id = new.user_id;
  select created_by, name into room_creator, room_name from study_rooms where id = new.room_id;

  perform create_notification_if_enabled(
    room_creator,
    'study_partner_invite_accepted',
    joiner_name || ' joined your room',
    joiner_name || ' joined ' || room_name,
    '/study-rooms/' || new.room_id,
    'Go to Room',
    new.room_id
  );

  return new;
end;
$function$;

revoke all on function public.notify_on_room_join() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_daily_activity(target_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  today date := current_date;
  last_date date;
  streak_row study_streaks%rowtype;
begin
  select * into streak_row from study_streaks where user_id = target_user_id;

  if not found then
    insert into study_streaks (user_id, current_streak, longest_streak, last_active_date)
    values (target_user_id, 1, 1, today);
    return;
  end if;

  last_date := streak_row.last_active_date;

  if last_date = today then
    -- Already recorded today, no change needed
    return;
  elsif last_date = today - interval '1 day' then
    -- Consecutive day, increment streak
    update study_streaks
    set current_streak = current_streak + 1,
        longest_streak = greatest(longest_streak, current_streak + 1),
        last_active_date = today
    where user_id = target_user_id;
  else
    -- Streak broken, restart at 1
    update study_streaks
    set current_streak = 1,
        last_active_date = today
    where user_id = target_user_id;
  end if;
end;
$function$;

revoke all on function public.record_daily_activity(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_task_completed_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  IF NEW.is_completed = TRUE AND (OLD.is_completed = FALSE OR OLD.is_completed IS NULL) THEN
    NEW.completed_at = NOW();
  ELSIF NEW.is_completed = FALSE THEN
    NEW.completed_at = NULL;
  END IF;
  RETURN NEW;
END;
$function$;

revoke all on function public.set_task_completed_at() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

CREATE TRIGGER on_auth_user_created_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user_profile();

CREATE TRIGGER trg_ai_match_preferences_updated_at BEFORE UPDATE ON public.ai_match_preferences FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_calendar_events_updated_at BEFORE UPDATE ON public.calendar_events FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_notes_updated_at BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_notification_preferences_updated_at BEFORE UPDATE ON public.notification_preferences FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER on_profile_created_add_notification_prefs AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION handle_new_user_notification_prefs();

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER before_room_member_insert BEFORE INSERT ON public.room_members FOR EACH ROW EXECUTE FUNCTION check_room_capacity();

CREATE TRIGGER on_room_member_joined AFTER INSERT ON public.room_members FOR EACH ROW EXECUTE FUNCTION notify_on_room_join();

CREATE TRIGGER on_new_room_message AFTER INSERT ON public.room_messages FOR EACH ROW EXECUTE FUNCTION notify_on_new_message();

CREATE TRIGGER on_study_room_created AFTER INSERT ON public.study_rooms FOR EACH ROW EXECUTE FUNCTION handle_new_room();

CREATE TRIGGER trg_study_rooms_updated_at BEFORE UPDATE ON public.study_rooms FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_study_streaks_updated_at BEFORE UPDATE ON public.study_streaks FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER before_study_task_update BEFORE UPDATE ON public.study_tasks FOR EACH ROW EXECUTE FUNCTION handle_task_completion();

CREATE TRIGGER trg_study_tasks_updated_at BEFORE UPDATE ON public.study_tasks FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_task_completed_at BEFORE UPDATE ON public.study_tasks FOR EACH ROW EXECUTE FUNCTION set_task_completed_at();

create policy "achievements_select_all" on public.achievements as PERMISSIVE for SELECT to authenticated using (true);

create policy "ai_match_preferences_insert_own" on public.ai_match_preferences as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "ai_match_preferences_select_own" on public.ai_match_preferences as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "ai_match_preferences_update_own" on public.ai_match_preferences as PERMISSIVE for UPDATE to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));

create policy "ai_matches_select_own" on public.ai_matches as PERMISSIVE for SELECT to authenticated using (((user_a_id = auth.uid()) OR (user_b_id = auth.uid())));

create policy "ai_matches_update_own" on public.ai_matches as PERMISSIVE for UPDATE to authenticated using (((user_a_id = auth.uid()) OR (user_b_id = auth.uid()))) with check (((user_a_id = auth.uid()) OR (user_b_id = auth.uid())));

create policy "analytics_events_insert_own" on public.analytics_events as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "analytics_events_select_own" on public.analytics_events as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "calendar_events_delete_own" on public.calendar_events as PERMISSIVE for DELETE to authenticated using ((owner_id = auth.uid()));

create policy "calendar_events_insert_own" on public.calendar_events as PERMISSIVE for INSERT to authenticated with check ((owner_id = auth.uid()));

create policy "calendar_events_select" on public.calendar_events as PERMISSIVE for SELECT to authenticated using (((owner_id = auth.uid()) OR ((room_id IS NOT NULL) AND is_room_member(room_id))));

create policy "calendar_events_update_own" on public.calendar_events as PERMISSIVE for UPDATE to authenticated using ((owner_id = auth.uid())) with check ((owner_id = auth.uid()));

create policy "document_chunks_select" on public.document_chunks as PERMISSIVE for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM documents d
  WHERE ((d.id = document_chunks.document_id) AND ((d.owner_id = auth.uid()) OR ((d.room_id IS NOT NULL) AND is_room_member(d.room_id)))))));

create policy "documents_delete_own" on public.documents as PERMISSIVE for DELETE to authenticated using ((owner_id = auth.uid()));

create policy "documents_insert_own" on public.documents as PERMISSIVE for INSERT to authenticated with check ((owner_id = auth.uid()));

create policy "documents_select" on public.documents as PERMISSIVE for SELECT to authenticated using (((owner_id = auth.uid()) OR ((room_id IS NOT NULL) AND is_room_member(room_id))));

create policy "doubt_messages_insert" on public.doubt_messages as PERMISSIVE for INSERT to authenticated with check ((EXISTS ( SELECT 1
   FROM doubt_sessions s
  WHERE ((s.id = doubt_messages.session_id) AND (s.user_id = auth.uid())))));

create policy "doubt_messages_select" on public.doubt_messages as PERMISSIVE for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM doubt_sessions s
  WHERE ((s.id = doubt_messages.session_id) AND (s.user_id = auth.uid())))));

create policy "doubt_sessions_delete_own" on public.doubt_sessions as PERMISSIVE for DELETE to authenticated using ((user_id = auth.uid()));

create policy "doubt_sessions_insert_own" on public.doubt_sessions as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "doubt_sessions_select_own" on public.doubt_sessions as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "Allow authenticated insert on match_messages" on public.match_messages as PERMISSIVE for INSERT to public with check ((auth.role() = 'authenticated'::text));

create policy "Allow authenticated read on match_messages" on public.match_messages as PERMISSIVE for SELECT to public using ((auth.role() = 'authenticated'::text));

create policy "note_ai_history_delete" on public.note_ai_history as PERMISSIVE for DELETE to authenticated using ((EXISTS ( SELECT 1
   FROM notes
  WHERE ((notes.id = note_ai_history.note_id) AND (notes.owner_id = auth.uid())))));

create policy "note_ai_history_insert" on public.note_ai_history as PERMISSIVE for INSERT to authenticated with check ((EXISTS ( SELECT 1
   FROM notes
  WHERE ((notes.id = note_ai_history.note_id) AND (notes.owner_id = auth.uid())))));

create policy "note_ai_history_select" on public.note_ai_history as PERMISSIVE for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM notes
  WHERE ((notes.id = note_ai_history.note_id) AND (notes.owner_id = auth.uid())))));

create policy "note_public_links_delete" on public.note_public_links as PERMISSIVE for DELETE to authenticated using ((created_by = auth.uid()));

create policy "note_public_links_insert" on public.note_public_links as PERMISSIVE for INSERT to authenticated with check ((created_by = auth.uid()));

create policy "note_public_links_select" on public.note_public_links as PERMISSIVE for SELECT to authenticated using ((created_by = auth.uid()));

create policy "note_public_links_update" on public.note_public_links as PERMISSIVE for UPDATE to authenticated using ((created_by = auth.uid())) with check ((created_by = auth.uid()));

create policy "note_shares_delete" on public.note_shares as PERMISSIVE for DELETE to authenticated using ((shared_by = auth.uid()));

create policy "note_shares_insert" on public.note_shares as PERMISSIVE for INSERT to authenticated with check ((shared_by = auth.uid()));

create policy "note_shares_select" on public.note_shares as PERMISSIVE for SELECT to authenticated using (((shared_by = auth.uid()) OR (shared_with = auth.uid())));

create policy "note_shares_update" on public.note_shares as PERMISSIVE for UPDATE to authenticated using ((shared_by = auth.uid())) with check ((shared_by = auth.uid()));

create policy "notes_delete_own" on public.notes as PERMISSIVE for DELETE to authenticated using ((owner_id = auth.uid()));

create policy "notes_insert_own" on public.notes as PERMISSIVE for INSERT to authenticated with check ((owner_id = auth.uid()));

create policy "notes_select" on public.notes as PERMISSIVE for SELECT to public using (((owner_id = auth.uid()) OR ((is_shared = true) AND (room_id IS NOT NULL) AND is_room_member(room_id)) OR (EXISTS ( SELECT 1
   FROM note_shares
  WHERE ((note_shares.note_id = notes.id) AND (note_shares.shared_with = auth.uid()))))));

create policy "notes_update_own" on public.notes as PERMISSIVE for UPDATE to authenticated using ((owner_id = auth.uid())) with check ((owner_id = auth.uid()));

create policy "notification_preferences_insert_own" on public.notification_preferences as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "notification_preferences_select_own" on public.notification_preferences as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "notification_preferences_update_own" on public.notification_preferences as PERMISSIVE for UPDATE to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));

create policy "notifications_select_own" on public.notifications as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "notifications_update_own" on public.notifications as PERMISSIVE for UPDATE to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));

create policy "Profiles are viewable by everyone" on public.profiles as PERMISSIVE for SELECT to public using (true);

create policy "Users can insert their own profile" on public.profiles as PERMISSIVE for INSERT to public with check ((( SELECT auth.uid() AS uid) = id));

create policy "Users can update own profile" on public.profiles as PERMISSIVE for UPDATE to public using ((auth.uid() = id));

create policy "Users can update their own profile" on public.profiles as PERMISSIVE for UPDATE to public using ((( SELECT auth.uid() AS uid) = id)) with check ((( SELECT auth.uid() AS uid) = id));

create policy "profiles_insert_own" on public.profiles as PERMISSIVE for INSERT to authenticated with check ((id = auth.uid()));

create policy "profiles_select_authenticated" on public.profiles as PERMISSIVE for SELECT to authenticated using (true);

create policy "profiles_update_own" on public.profiles as PERMISSIVE for UPDATE to authenticated using ((id = auth.uid())) with check ((id = auth.uid()));

create policy "room_members_delete_self" on public.room_members as PERMISSIVE for DELETE to authenticated using ((user_id = auth.uid()));

create policy "room_members_insert_self" on public.room_members as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "room_members_select" on public.room_members as PERMISSIVE for SELECT to authenticated using (is_room_member(room_id));

create policy "Anyone can insert room messages" on public.room_messages as PERMISSIVE for INSERT to public with check (true);

create policy "Anyone can read room messages" on public.room_messages as PERMISSIVE for SELECT to public using (true);

create policy "room_messages_insert" on public.room_messages as PERMISSIVE for INSERT to authenticated with check ((is_room_member(room_id) AND (sender_id = auth.uid())));

create policy "room_messages_select" on public.room_messages as PERMISSIVE for SELECT to authenticated using (is_room_member(room_id));

create policy "study_rooms_delete_owner" on public.study_rooms as PERMISSIVE for DELETE to authenticated using ((created_by = auth.uid()));

create policy "study_rooms_insert_own" on public.study_rooms as PERMISSIVE for INSERT to authenticated with check ((created_by = auth.uid()));

create policy "study_rooms_select" on public.study_rooms as PERMISSIVE for SELECT to authenticated using (((is_private = false) OR is_room_member(id) OR (created_by = auth.uid())));

create policy "study_rooms_update_owner" on public.study_rooms as PERMISSIVE for UPDATE to authenticated using ((created_by = auth.uid())) with check ((created_by = auth.uid()));

create policy "study_sessions_insert_own" on public.study_sessions as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "study_sessions_select_own" on public.study_sessions as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "study_sessions_update_own" on public.study_sessions as PERMISSIVE for UPDATE to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));

create policy "study_streaks_select_own" on public.study_streaks as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "Users can delete own tasks" on public.study_tasks as PERMISSIVE for DELETE to public using ((auth.uid() = owner_id));

create policy "Users can insert own tasks" on public.study_tasks as PERMISSIVE for INSERT to public with check ((auth.uid() = owner_id));

create policy "Users can update own tasks" on public.study_tasks as PERMISSIVE for UPDATE to public using ((auth.uid() = owner_id));

create policy "Users can view own tasks" on public.study_tasks as PERMISSIVE for SELECT to public using ((auth.uid() = owner_id));

create policy "study_tasks_delete_own" on public.study_tasks as PERMISSIVE for DELETE to authenticated using ((owner_id = auth.uid()));

create policy "study_tasks_insert_own" on public.study_tasks as PERMISSIVE for INSERT to authenticated with check ((owner_id = auth.uid()));

create policy "study_tasks_select_own" on public.study_tasks as PERMISSIVE for SELECT to authenticated using ((owner_id = auth.uid()));

create policy "study_tasks_update_own" on public.study_tasks as PERMISSIVE for UPDATE to authenticated using ((owner_id = auth.uid())) with check ((owner_id = auth.uid()));

create policy "topic_scores_insert_own" on public.topic_scores as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "topic_scores_select_own" on public.topic_scores as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "user_achievements_select_own" on public.user_achievements as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create policy "Anyone can view followers" on public.user_followers as PERMISSIVE for SELECT to public using ((auth.role() = 'authenticated'::text));

create policy "Authenticated users can create follow relationship" on public.user_followers as PERMISSIVE for INSERT to public with check ((( SELECT auth.uid() AS uid) = follower_id));

create policy "Followers relationships viewable by everyone" on public.user_followers as PERMISSIVE for SELECT to public using (true);

create policy "Users can delete their own follow relationship" on public.user_followers as PERMISSIVE for DELETE to public using (((( SELECT auth.uid() AS uid) = follower_id) OR (( SELECT auth.uid() AS uid) = following_id)));

create policy "Users can manage their own follows" on public.user_followers as PERMISSIVE for ALL to public using ((auth.uid() = follower_id)) with check ((auth.uid() = follower_id));

create policy "Users can update follow relationship" on public.user_followers as PERMISSIVE for UPDATE to public using (((( SELECT auth.uid() AS uid) = following_id) OR (( SELECT auth.uid() AS uid) = follower_id)));

create policy "Users can delete their own sessions" on public.user_sessions as PERMISSIVE for DELETE to public using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Users can insert their own sessions" on public.user_sessions as PERMISSIVE for INSERT to public with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Users can update their own sessions" on public.user_sessions as PERMISSIVE for UPDATE to public using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Users can view their own sessions" on public.user_sessions as PERMISSIVE for SELECT to public using ((( SELECT auth.uid() AS uid) = user_id));

create policy "user_sessions_delete_own" on public.user_sessions as PERMISSIVE for DELETE to authenticated using ((user_id = auth.uid()));

create policy "user_sessions_insert_own" on public.user_sessions as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

create policy "user_sessions_select_own" on public.user_sessions as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));

create view public.room_messages_with_sender with (security_invoker=true) as  SELECT rm.id,
    rm.room_id,
    rm.sender_id,
    rm.type,
    rm.content,
    rm.file_url,
    rm.created_at,
    p.username AS sender_username,
    p.full_name AS sender_full_name,
    p.avatar_url AS sender_avatar_url
   FROM (room_messages rm
     LEFT JOIN profiles p ON ((p.id = rm.sender_id)));

revoke all on public.achievements, public.ai_match_preferences, public.ai_matches, public.analytics_events, public.calendar_events, public.document_chunks, public.documents, public.doubt_messages, public.doubt_sessions, public.match_messages, public.note_ai_history, public.note_public_links, public.note_shares, public.notes, public.notification_preferences, public.notifications, public.profiles, public.room_members, public.room_messages, public.study_partner_requests, public.study_partners, public.study_rooms, public.study_sessions, public.study_streaks, public.study_tasks, public.topic_scores, public.user_achievements, public.user_followers, public.user_presence, public.user_sessions, public.room_messages_with_sender from public, anon, authenticated;



alter publication supabase_realtime add table public.doubt_messages;

alter publication supabase_realtime add table public.notifications;

alter publication supabase_realtime add table public.room_members;

alter publication supabase_realtime add table public.room_messages;

commit;
