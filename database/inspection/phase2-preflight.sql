-- Read-only approval gate. Compare the targeted fingerprints with a fresh export.
begin read only;
set local statement_timeout = '15s';
set local search_path = public, extensions, pg_catalog;

with expected(schema_name, relation_name, policy_name, command, permissive) as (
  values
    ('public', 'achievements', 'achievements_select_all', 'SELECT', 'PERMISSIVE'),
    ('public', 'ai_match_preferences', 'ai_match_preferences_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'ai_match_preferences', 'ai_match_preferences_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'ai_match_preferences', 'ai_match_preferences_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'ai_matches', 'ai_matches_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'ai_matches', 'ai_matches_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'analytics_events', 'analytics_events_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'analytics_events', 'analytics_events_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'calendar_events', 'calendar_events_delete_own', 'DELETE', 'PERMISSIVE'),
    ('public', 'calendar_events', 'calendar_events_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'calendar_events', 'calendar_events_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'calendar_events', 'calendar_events_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'document_chunks', 'document_chunks_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'documents', 'documents_delete_own', 'DELETE', 'PERMISSIVE'),
    ('public', 'documents', 'documents_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'documents', 'documents_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'doubt_messages', 'doubt_messages_insert', 'INSERT', 'PERMISSIVE'),
    ('public', 'doubt_messages', 'doubt_messages_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'doubt_sessions', 'doubt_sessions_delete_own', 'DELETE', 'PERMISSIVE'),
    ('public', 'doubt_sessions', 'doubt_sessions_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'doubt_sessions', 'doubt_sessions_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'match_messages', 'Allow authenticated insert on match_messages', 'INSERT', 'PERMISSIVE'),
    ('public', 'match_messages', 'Allow authenticated read on match_messages', 'SELECT', 'PERMISSIVE'),
    ('public', 'note_ai_history', 'note_ai_history_delete', 'DELETE', 'PERMISSIVE'),
    ('public', 'note_ai_history', 'note_ai_history_insert', 'INSERT', 'PERMISSIVE'),
    ('public', 'note_ai_history', 'note_ai_history_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'note_public_links', 'note_public_links_delete', 'DELETE', 'PERMISSIVE'),
    ('public', 'note_public_links', 'note_public_links_insert', 'INSERT', 'PERMISSIVE'),
    ('public', 'note_public_links', 'note_public_links_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'note_public_links', 'note_public_links_update', 'UPDATE', 'PERMISSIVE'),
    ('public', 'note_shares', 'note_shares_delete', 'DELETE', 'PERMISSIVE'),
    ('public', 'note_shares', 'note_shares_insert', 'INSERT', 'PERMISSIVE'),
    ('public', 'note_shares', 'note_shares_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'note_shares', 'note_shares_update', 'UPDATE', 'PERMISSIVE'),
    ('public', 'notes', 'notes_delete_own', 'DELETE', 'PERMISSIVE'),
    ('public', 'notes', 'notes_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'notes', 'notes_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'notes', 'notes_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'notification_preferences', 'notification_preferences_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'notification_preferences', 'notification_preferences_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'notification_preferences', 'notification_preferences_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'notifications', 'notifications_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'notifications', 'notifications_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'profiles', 'Profiles are viewable by everyone', 'SELECT', 'PERMISSIVE'),
    ('public', 'profiles', 'Users can insert their own profile', 'INSERT', 'PERMISSIVE'),
    ('public', 'profiles', 'Users can update own profile', 'UPDATE', 'PERMISSIVE'),
    ('public', 'profiles', 'Users can update their own profile', 'UPDATE', 'PERMISSIVE'),
    ('public', 'profiles', 'profiles_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'profiles', 'profiles_select_authenticated', 'SELECT', 'PERMISSIVE'),
    ('public', 'profiles', 'profiles_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'room_members', 'room_members_delete_self', 'DELETE', 'PERMISSIVE'),
    ('public', 'room_members', 'room_members_insert_self', 'INSERT', 'PERMISSIVE'),
    ('public', 'room_members', 'room_members_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'room_messages', 'Anyone can insert room messages', 'INSERT', 'PERMISSIVE'),
    ('public', 'room_messages', 'Anyone can read room messages', 'SELECT', 'PERMISSIVE'),
    ('public', 'room_messages', 'room_messages_insert', 'INSERT', 'PERMISSIVE'),
    ('public', 'room_messages', 'room_messages_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'study_rooms', 'study_rooms_delete_owner', 'DELETE', 'PERMISSIVE'),
    ('public', 'study_rooms', 'study_rooms_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'study_rooms', 'study_rooms_select', 'SELECT', 'PERMISSIVE'),
    ('public', 'study_rooms', 'study_rooms_update_owner', 'UPDATE', 'PERMISSIVE'),
    ('public', 'study_sessions', 'study_sessions_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'study_sessions', 'study_sessions_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'study_sessions', 'study_sessions_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'study_streaks', 'study_streaks_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'study_tasks', 'Users can delete own tasks', 'DELETE', 'PERMISSIVE'),
    ('public', 'study_tasks', 'Users can insert own tasks', 'INSERT', 'PERMISSIVE'),
    ('public', 'study_tasks', 'Users can update own tasks', 'UPDATE', 'PERMISSIVE'),
    ('public', 'study_tasks', 'Users can view own tasks', 'SELECT', 'PERMISSIVE'),
    ('public', 'study_tasks', 'study_tasks_delete_own', 'DELETE', 'PERMISSIVE'),
    ('public', 'study_tasks', 'study_tasks_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'study_tasks', 'study_tasks_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'study_tasks', 'study_tasks_update_own', 'UPDATE', 'PERMISSIVE'),
    ('public', 'topic_scores', 'topic_scores_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'topic_scores', 'topic_scores_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'user_achievements', 'user_achievements_select_own', 'SELECT', 'PERMISSIVE'),
    ('public', 'user_followers', 'Anyone can view followers', 'SELECT', 'PERMISSIVE'),
    ('public', 'user_followers', 'Authenticated users can create follow relationship', 'INSERT', 'PERMISSIVE'),
    ('public', 'user_followers', 'Followers relationships viewable by everyone', 'SELECT', 'PERMISSIVE'),
    ('public', 'user_followers', 'Users can delete their own follow relationship', 'DELETE', 'PERMISSIVE'),
    ('public', 'user_followers', 'Users can manage their own follows', 'ALL', 'PERMISSIVE'),
    ('public', 'user_followers', 'Users can update follow relationship', 'UPDATE', 'PERMISSIVE'),
    ('public', 'user_sessions', 'Users can delete their own sessions', 'DELETE', 'PERMISSIVE'),
    ('public', 'user_sessions', 'Users can insert their own sessions', 'INSERT', 'PERMISSIVE'),
    ('public', 'user_sessions', 'Users can update their own sessions', 'UPDATE', 'PERMISSIVE'),
    ('public', 'user_sessions', 'Users can view their own sessions', 'SELECT', 'PERMISSIVE'),
    ('public', 'user_sessions', 'user_sessions_delete_own', 'DELETE', 'PERMISSIVE'),
    ('public', 'user_sessions', 'user_sessions_insert_own', 'INSERT', 'PERMISSIVE'),
    ('public', 'user_sessions', 'user_sessions_select_own', 'SELECT', 'PERMISSIVE'),
    ('storage', 'objects', 'Anyone can view avatars', 'SELECT', 'PERMISSIVE'),
    ('storage', 'objects', 'Authenticated users can upload avatars', 'INSERT', 'PERMISSIVE'),
    ('storage', 'objects', 'Avatar images are publicly accessible', 'SELECT', 'PERMISSIVE'),
    ('storage', 'objects', 'Users can delete their own avatars', 'DELETE', 'PERMISSIVE'),
    ('storage', 'objects', 'Users can update their own avatar', 'UPDATE', 'PERMISSIVE'),
    ('storage', 'objects', 'Users can update their own avatars', 'UPDATE', 'PERMISSIVE'),
    ('storage', 'objects', 'Users can upload their own avatar', 'INSERT', 'PERMISSIVE'),
    ('storage', 'objects', 'avatars_delete_own_folder', 'DELETE', 'PERMISSIVE'),
    ('storage', 'objects', 'avatars_insert_own_folder', 'INSERT', 'PERMISSIVE'),
    ('storage', 'objects', 'avatars_public_read', 'SELECT', 'PERMISSIVE'),
    ('storage', 'objects', 'avatars_update_own_folder', 'UPDATE', 'PERMISSIVE'),
    ('storage', 'objects', 'chat_files_insert_room_members', 'INSERT', 'PERMISSIVE'),
    ('storage', 'objects', 'chat_files_select_room_members', 'SELECT', 'PERMISSIVE'),
    ('storage', 'objects', 'documents_delete_own', 'DELETE', 'PERMISSIVE'),
    ('storage', 'objects', 'documents_insert_own', 'INSERT', 'PERMISSIVE'),
    ('storage', 'objects', 'documents_select_own', 'SELECT', 'PERMISSIVE')
), observed as (
  select schemaname::text, tablename::text, policyname::text, cmd, permissive
  from pg_catalog.pg_policies
  where (schemaname = 'public' and tablename in ('achievements', 'ai_match_preferences', 'ai_matches', 'analytics_events', 'calendar_events', 'document_chunks', 'documents', 'doubt_messages', 'doubt_sessions', 'match_messages', 'note_ai_history', 'note_public_links', 'note_shares', 'notes', 'notification_preferences', 'notifications', 'profiles', 'room_members', 'room_messages', 'room_messages_with_sender', 'study_partner_requests', 'study_partners', 'study_rooms', 'study_sessions', 'study_streaks', 'study_tasks', 'topic_scores', 'user_achievements', 'user_followers', 'user_presence', 'user_sessions'))
     or (schemaname = 'storage' and tablename = 'objects')
), drift as (
  (select * from expected except select * from observed)
  union all
  (select * from observed except select * from expected)
)
select count(*) as policy_name_or_command_drift from drift;

with expected(relation_name, column_name, data_type, nullable) as (
  values
    ('achievements', 'id', 'uuid', 'NO'),
    ('achievements', 'code', 'text', 'NO'),
    ('achievements', 'title', 'text', 'NO'),
    ('achievements', 'description', 'text', 'YES'),
    ('achievements', 'icon', 'text', 'YES'),
    ('achievements', 'requirement_type', 'achievement_requirement_type', 'NO'),
    ('achievements', 'requirement_value', 'numeric', 'YES'),
    ('achievements', 'sort_order', 'integer', 'NO'),
    ('ai_match_preferences', 'id', 'uuid', 'NO'),
    ('ai_match_preferences', 'user_id', 'uuid', 'NO'),
    ('ai_match_preferences', 'subjects', 'text[]', 'YES'),
    ('ai_match_preferences', 'goals', 'text', 'YES'),
    ('ai_match_preferences', 'preferred_group_size', 'integer', 'YES'),
    ('ai_match_preferences', 'availability', 'jsonb', 'YES'),
    ('ai_match_preferences', 'updated_at', 'timestamp with time zone', 'NO'),
    ('ai_match_preferences', 'exam', 'text', 'YES'),
    ('ai_match_preferences', 'languages', 'text[]', 'YES'),
    ('ai_matches', 'id', 'uuid', 'NO'),
    ('ai_matches', 'user_a_id', 'uuid', 'NO'),
    ('ai_matches', 'user_b_id', 'uuid', 'NO'),
    ('ai_matches', 'compatibility_score', 'numeric(5,2)', 'YES'),
    ('ai_matches', 'status', 'match_status', 'NO'),
    ('ai_matches', 'created_at', 'timestamp with time zone', 'NO'),
    ('ai_matches', 'match_reason', 'text', 'YES'),
    ('ai_matches', 'shared_subjects', 'text[]', 'YES'),
    ('analytics_events', 'id', 'uuid', 'NO'),
    ('analytics_events', 'user_id', 'uuid', 'YES'),
    ('analytics_events', 'event_type', 'text', 'NO'),
    ('analytics_events', 'metadata', 'jsonb', 'YES'),
    ('analytics_events', 'created_at', 'timestamp with time zone', 'NO'),
    ('calendar_events', 'id', 'uuid', 'NO'),
    ('calendar_events', 'owner_id', 'uuid', 'NO'),
    ('calendar_events', 'room_id', 'uuid', 'YES'),
    ('calendar_events', 'title', 'text', 'NO'),
    ('calendar_events', 'description', 'text', 'YES'),
    ('calendar_events', 'start_time', 'timestamp with time zone', 'NO'),
    ('calendar_events', 'end_time', 'timestamp with time zone', 'NO'),
    ('calendar_events', 'created_at', 'timestamp with time zone', 'NO'),
    ('calendar_events', 'updated_at', 'timestamp with time zone', 'NO'),
    ('document_chunks', 'id', 'uuid', 'NO'),
    ('document_chunks', 'document_id', 'uuid', 'NO'),
    ('document_chunks', 'content', 'text', 'NO'),
    ('document_chunks', 'embedding', 'vector(768)', 'YES'),
    ('document_chunks', 'chunk_index', 'integer', 'NO'),
    ('document_chunks', 'created_at', 'timestamp with time zone', 'NO'),
    ('documents', 'id', 'uuid', 'NO'),
    ('documents', 'owner_id', 'uuid', 'NO'),
    ('documents', 'room_id', 'uuid', 'YES'),
    ('documents', 'title', 'text', 'NO'),
    ('documents', 'file_url', 'text', 'NO'),
    ('documents', 'created_at', 'timestamp with time zone', 'NO'),
    ('doubt_messages', 'id', 'uuid', 'NO'),
    ('doubt_messages', 'session_id', 'uuid', 'NO'),
    ('doubt_messages', 'sender', 'doubt_sender', 'NO'),
    ('doubt_messages', 'content', 'text', 'NO'),
    ('doubt_messages', 'created_at', 'timestamp with time zone', 'NO'),
    ('doubt_sessions', 'id', 'uuid', 'NO'),
    ('doubt_sessions', 'user_id', 'uuid', 'NO'),
    ('doubt_sessions', 'room_id', 'uuid', 'YES'),
    ('doubt_sessions', 'title', 'text', 'YES'),
    ('doubt_sessions', 'created_at', 'timestamp with time zone', 'NO'),
    ('match_messages', 'id', 'uuid', 'NO'),
    ('match_messages', 'match_id', 'text', 'NO'),
    ('match_messages', 'sender_id', 'uuid', 'YES'),
    ('match_messages', 'content', 'text', 'NO'),
    ('match_messages', 'created_at', 'timestamp with time zone', 'YES'),
    ('note_ai_history', 'id', 'uuid', 'NO'),
    ('note_ai_history', 'note_id', 'uuid', 'NO'),
    ('note_ai_history', 'summary', 'text', 'NO'),
    ('note_ai_history', 'created_at', 'timestamp with time zone', 'YES'),
    ('note_public_links', 'id', 'uuid', 'NO'),
    ('note_public_links', 'note_id', 'uuid', 'NO'),
    ('note_public_links', 'token', 'text', 'NO'),
    ('note_public_links', 'created_by', 'uuid', 'NO'),
    ('note_public_links', 'expires_at', 'timestamp with time zone', 'YES'),
    ('note_public_links', 'created_at', 'timestamp with time zone', 'YES'),
    ('note_shares', 'id', 'uuid', 'NO'),
    ('note_shares', 'note_id', 'uuid', 'NO'),
    ('note_shares', 'shared_by', 'uuid', 'NO'),
    ('note_shares', 'shared_with', 'uuid', 'NO'),
    ('note_shares', 'permission', 'text', 'NO'),
    ('note_shares', 'created_at', 'timestamp with time zone', 'YES'),
    ('notes', 'id', 'uuid', 'NO'),
    ('notes', 'owner_id', 'uuid', 'NO'),
    ('notes', 'room_id', 'uuid', 'YES'),
    ('notes', 'title', 'text', 'NO'),
    ('notes', 'content', 'text', 'YES'),
    ('notes', 'file_url', 'text', 'YES'),
    ('notes', 'is_shared', 'boolean', 'NO'),
    ('notes', 'created_at', 'timestamp with time zone', 'NO'),
    ('notes', 'updated_at', 'timestamp with time zone', 'NO'),
    ('notes', 'subject', 'text', 'YES'),
    ('notes', 'is_pinned', 'boolean', 'YES'),
    ('notes', 'is_public', 'boolean', 'YES'),
    ('notes', 'deleted_at', 'timestamp with time zone', 'YES'),
    ('notification_preferences', 'user_id', 'uuid', 'NO'),
    ('notification_preferences', 'session_reminders', 'boolean', 'NO'),
    ('notification_preferences', 'study_partner_invites', 'boolean', 'NO'),
    ('notification_preferences', 'ai_coach_suggestions', 'boolean', 'NO'),
    ('notification_preferences', 'new_messages', 'boolean', 'NO'),
    ('notification_preferences', 'room_invites', 'boolean', 'NO'),
    ('notification_preferences', 'weekly_progress_summary', 'boolean', 'NO'),
    ('notification_preferences', 'product_updates', 'boolean', 'NO'),
    ('notification_preferences', 'updated_at', 'timestamp with time zone', 'NO'),
    ('notifications', 'id', 'uuid', 'NO'),
    ('notifications', 'user_id', 'uuid', 'NO'),
    ('notifications', 'type', 'notification_type', 'NO'),
    ('notifications', 'title', 'text', 'NO'),
    ('notifications', 'body', 'text', 'YES'),
    ('notifications', 'action_url', 'text', 'YES'),
    ('notifications', 'action_label', 'text', 'YES'),
    ('notifications', 'related_room_id', 'uuid', 'YES'),
    ('notifications', 'is_read', 'boolean', 'NO'),
    ('notifications', 'created_at', 'timestamp with time zone', 'NO'),
    ('notifications', 'actor_id', 'uuid', 'YES'),
    ('profiles', 'id', 'uuid', 'NO'),
    ('profiles', 'username', 'text', 'NO'),
    ('profiles', 'full_name', 'text', 'YES'),
    ('profiles', 'avatar_url', 'text', 'YES'),
    ('profiles', 'bio', 'text', 'YES'),
    ('profiles', 'study_interests', 'text[]', 'YES'),
    ('profiles', 'education_level', 'text', 'YES'),
    ('profiles', 'timezone', 'text', 'YES'),
    ('profiles', 'created_at', 'timestamp with time zone', 'NO'),
    ('profiles', 'updated_at', 'timestamp with time zone', 'NO'),
    ('profiles', 'study_style', 'text[]', 'YES'),
    ('room_members', 'id', 'uuid', 'NO'),
    ('room_members', 'room_id', 'uuid', 'NO'),
    ('room_members', 'user_id', 'uuid', 'NO'),
    ('room_members', 'role', 'member_role', 'NO'),
    ('room_members', 'joined_at', 'timestamp with time zone', 'NO'),
    ('room_messages', 'id', 'uuid', 'NO'),
    ('room_messages', 'room_id', 'uuid', 'NO'),
    ('room_messages', 'sender_id', 'uuid', 'YES'),
    ('room_messages', 'type', 'message_type', 'NO'),
    ('room_messages', 'content', 'text', 'NO'),
    ('room_messages', 'file_url', 'text', 'YES'),
    ('room_messages', 'created_at', 'timestamp with time zone', 'NO'),
    ('room_messages_with_sender', 'id', 'uuid', 'YES'),
    ('room_messages_with_sender', 'room_id', 'uuid', 'YES'),
    ('room_messages_with_sender', 'sender_id', 'uuid', 'YES'),
    ('room_messages_with_sender', 'type', 'message_type', 'YES'),
    ('room_messages_with_sender', 'content', 'text', 'YES'),
    ('room_messages_with_sender', 'file_url', 'text', 'YES'),
    ('room_messages_with_sender', 'created_at', 'timestamp with time zone', 'YES'),
    ('room_messages_with_sender', 'sender_username', 'text', 'YES'),
    ('room_messages_with_sender', 'sender_full_name', 'text', 'YES'),
    ('room_messages_with_sender', 'sender_avatar_url', 'text', 'YES'),
    ('study_partner_requests', 'id', 'uuid', 'NO'),
    ('study_partner_requests', 'sender_id', 'uuid', 'NO'),
    ('study_partner_requests', 'receiver_id', 'uuid', 'NO'),
    ('study_partner_requests', 'status', 'text', 'NO'),
    ('study_partner_requests', 'created_at', 'timestamp with time zone', 'YES'),
    ('study_partner_requests', 'updated_at', 'timestamp with time zone', 'YES'),
    ('study_partners', 'id', 'uuid', 'NO'),
    ('study_partners', 'user1_id', 'uuid', 'NO'),
    ('study_partners', 'user2_id', 'uuid', 'NO'),
    ('study_partners', 'created_at', 'timestamp with time zone', 'YES'),
    ('study_rooms', 'id', 'uuid', 'NO'),
    ('study_rooms', 'name', 'text', 'NO'),
    ('study_rooms', 'description', 'text', 'YES'),
    ('study_rooms', 'subject', 'text', 'YES'),
    ('study_rooms', 'status', 'room_status', 'NO'),
    ('study_rooms', 'is_private', 'boolean', 'NO'),
    ('study_rooms', 'max_members', 'integer', 'YES'),
    ('study_rooms', 'created_by', 'uuid', 'NO'),
    ('study_rooms', 'created_at', 'timestamp with time zone', 'NO'),
    ('study_rooms', 'updated_at', 'timestamp with time zone', 'NO'),
    ('study_rooms', 'difficulty', 'text', 'YES'),
    ('study_rooms', 'language', 'text', 'YES'),
    ('study_rooms', 'room_code', 'text', 'YES'),
    ('study_sessions', 'id', 'uuid', 'NO'),
    ('study_sessions', 'user_id', 'uuid', 'NO'),
    ('study_sessions', 'room_id', 'uuid', 'YES'),
    ('study_sessions', 'started_at', 'timestamp with time zone', 'NO'),
    ('study_sessions', 'ended_at', 'timestamp with time zone', 'YES'),
    ('study_sessions', 'duration_seconds', 'integer', 'YES'),
    ('study_sessions', 'subject', 'text', 'YES'),
    ('study_sessions', 'topic', 'text', 'YES'),
    ('study_sessions', 'planned_duration_seconds', 'integer', 'YES'),
    ('study_streaks', 'user_id', 'uuid', 'NO'),
    ('study_streaks', 'current_streak', 'integer', 'NO'),
    ('study_streaks', 'longest_streak', 'integer', 'NO'),
    ('study_streaks', 'last_active_date', 'date', 'YES'),
    ('study_streaks', 'updated_at', 'timestamp with time zone', 'NO'),
    ('study_tasks', 'id', 'uuid', 'NO'),
    ('study_tasks', 'owner_id', 'uuid', 'NO'),
    ('study_tasks', 'title', 'text', 'NO'),
    ('study_tasks', 'subject', 'text', 'YES'),
    ('study_tasks', 'priority', 'task_priority', 'NO'),
    ('study_tasks', 'due_date', 'date', 'YES'),
    ('study_tasks', 'is_completed', 'boolean', 'NO'),
    ('study_tasks', 'completed_at', 'timestamp with time zone', 'YES'),
    ('study_tasks', 'created_at', 'timestamp with time zone', 'NO'),
    ('study_tasks', 'updated_at', 'timestamp with time zone', 'NO'),
    ('topic_scores', 'id', 'uuid', 'NO'),
    ('topic_scores', 'user_id', 'uuid', 'NO'),
    ('topic_scores', 'subject', 'text', 'NO'),
    ('topic_scores', 'topic', 'text', 'NO'),
    ('topic_scores', 'score_percentage', 'numeric(5,2)', 'NO'),
    ('topic_scores', 'recorded_at', 'timestamp with time zone', 'NO'),
    ('user_achievements', 'id', 'uuid', 'NO'),
    ('user_achievements', 'user_id', 'uuid', 'NO'),
    ('user_achievements', 'achievement_id', 'uuid', 'NO'),
    ('user_achievements', 'unlocked_at', 'timestamp with time zone', 'NO'),
    ('user_followers', 'id', 'uuid', 'NO'),
    ('user_followers', 'follower_id', 'uuid', 'YES'),
    ('user_followers', 'following_id', 'uuid', 'YES'),
    ('user_followers', 'created_at', 'timestamp with time zone', 'YES'),
    ('user_followers', 'status', 'text', 'NO'),
    ('user_presence', 'user_id', 'uuid', 'NO'),
    ('user_presence', 'status', 'text', 'YES'),
    ('user_presence', 'current_room_id', 'uuid', 'YES'),
    ('user_presence', 'last_seen', 'timestamp with time zone', 'YES'),
    ('user_presence', 'updated_at', 'timestamp with time zone', 'YES'),
    ('user_sessions', 'id', 'uuid', 'NO'),
    ('user_sessions', 'user_id', 'uuid', 'NO'),
    ('user_sessions', 'device_label', 'text', 'NO'),
    ('user_sessions', 'location_label', 'text', 'YES'),
    ('user_sessions', 'last_active_at', 'timestamp with time zone', 'NO'),
    ('user_sessions', 'is_current', 'boolean', 'NO'),
    ('user_sessions', 'created_at', 'timestamp with time zone', 'NO')
), observed as (
  select c.relname::text, a.attname::text, pg_catalog.format_type(a.atttypid, a.atttypmod),
    case when a.attnotnull then 'NO' else 'YES' end
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute a on a.attrelid = c.oid
  where n.nspname = 'public' and c.relname in ('achievements', 'ai_match_preferences', 'ai_matches', 'analytics_events', 'calendar_events', 'document_chunks', 'documents', 'doubt_messages', 'doubt_sessions', 'match_messages', 'note_ai_history', 'note_public_links', 'note_shares', 'notes', 'notification_preferences', 'notifications', 'profiles', 'room_members', 'room_messages', 'room_messages_with_sender', 'study_partner_requests', 'study_partners', 'study_rooms', 'study_sessions', 'study_streaks', 'study_tasks', 'topic_scores', 'user_achievements', 'user_followers', 'user_presence', 'user_sessions')
    and a.attnum > 0 and not a.attisdropped
), drift as (
  (select * from expected except select * from observed)
  union all
  (select * from observed except select * from expected)
)
select count(*) as column_shape_drift from drift;

select n.nspname as schema_name, c.relname, pg_get_userbyid(c.relowner) as owner_name,
       r.rolsuper or pg_has_role(current_user,c.relowner,'USAGE') as current_role_can_manage_policies
from pg_class c join pg_namespace n on n.oid = c.relnamespace
join pg_roles r on r.rolname = current_user
where (n.nspname,c.relname) in (('storage','objects'),('realtime','messages'));

select e.extname, n.nspname as extension_schema, d.classid::regclass as catalog_class,
       count(*) as owned_objects
from pg_depend d
join pg_extension e on e.oid = d.refobjid and d.refclassid = 'pg_extension'::regclass
join pg_namespace n on n.oid = e.extnamespace
where d.deptype = 'e'
group by e.extname, n.nspname, d.classid
order by e.extname, d.classid;

-- Any row returned here blocks version-bound document authorization.
with expected(name, data_type) as (
  values ('id','uuid'), ('bucket_id','text'), ('name','text'), ('owner_id','text'),
    ('version','text'), ('metadata','jsonb'), ('archived_at','timestamp with time zone'),
    ('is_delete_marker','boolean')
)
select e.name, e.data_type as expected_type, format_type(a.atttypid, a.atttypmod) as actual_type
from expected e
left join pg_attribute a on a.attrelid = to_regclass('storage.objects')
  and a.attname = e.name and a.attnum > 0 and not a.attisdropped
where format_type(a.atttypid, a.atttypmod) is distinct from e.data_type;

select has_table_privilege('postgres', 'auth.users', 'TRIGGER') as can_install_signup_triggers,
       has_column_privilege('postgres', 'auth.users', 'id', 'REFERENCES') as can_reference_auth_id,
       has_table_privilege('postgres', 'storage.objects', 'SELECT') as can_verify_source,
       has_any_column_privilege('postgres', 'storage.objects', 'UPDATE') as can_lock_source,
       to_regprocedure('realtime.topic()') is not null as realtime_topic_exists,
       exists (select 1 from pg_publication where pubname = 'supabase_realtime'
         and pg_get_userbyid(pubowner) = 'postgres' and not puballtables) as app_publication_ready;

select to_regclass('supabase_migrations.schema_migrations') is not null as cli_history_exists,
       to_regprocedure('public.reserve_focusroom_quota(uuid,text,integer)') is not null as quota_already_installed,
       has_schema_privilege('anon','public','CREATE') or
         has_schema_privilege('authenticated','public','CREATE') as browser_can_create_api_objects;

select c.relname, c.reltuples::bigint as estimated_rows,
       pg_total_relation_size(c.oid) as total_relation_bytes
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('room_messages','match_messages','documents','document_chunks')
order by c.relname;

select count(*) filter (where room_code is null) as missing_codes,
       count(*) filter (where room_code is not null and room_code !~ '^[A-Z0-9]{4,8}$') as unsupported_code_shapes,
       count(*) filter (where room_code ~ '^[A-Z0-9]{4,5}$') as legacy_short_codes
from public.study_rooms;
select count(*) filter (where m.role = 'host' and m.user_id <> r.created_by) as nonowner_hosts,
       count(*) filter (where m.user_id = r.created_by and m.role <> 'host') as owner_role_mismatches
from public.room_members m join public.study_rooms r on r.id = m.room_id;
select count(*) filter (where not exists (
    select 1 from public.room_members m where m.room_id = r.id and m.user_id = r.created_by
      and m.role = 'host'
  )) as active_without_owner_host,
  count(*) filter (where r.max_members is not null and r.max_members <
    (select count(*) from public.room_members m where m.room_id = r.id)
  ) as active_over_capacity
from public.study_rooms r where r.status = 'active';

select count(*) filter (where owner_id is null) as missing_storage_owner,
       count(*) filter (where owner_id is distinct from split_part(name, '/', 1)) as prefix_owner_mismatches
from storage.objects where bucket_id = 'documents';

with targets(name) as (
  values ('study_rooms'), ('room_members'), ('room_messages'), ('room_messages_with_sender'),
         ('ai_matches'), ('match_messages'), ('direct_messages'), ('documents'),
         ('document_chunks'), ('notes'), ('note_shares'), ('note_public_links')
), relations as (
  select name, pg_catalog.to_regclass('public.' || name) as oid from targets
), fingerprints as (
  select r.name, c.relkind, c.relrowsecurity, c.relforcerowsecurity, c.reloptions,
    (select md5(coalesce(string_agg(con.conname || ':' || pg_catalog.pg_get_constraintdef(con.oid),
      E'\n' order by con.conname), '')) from pg_catalog.pg_constraint con where con.conrelid = c.oid) as constraint_hash,
    (select md5(coalesce(string_agg(format('%s:%s:%s:%s:%s:%s', p.policyname, p.cmd, p.permissive, p.roles, p.qual, p.with_check),
      E'\n' order by p.policyname), '')) from pg_catalog.pg_policies p
      where p.schemaname = 'public' and p.tablename = r.name) as policy_hash,
    (select md5(coalesce(string_agg(format('%s:%s:%s:%s:%s', a.attname,
      pg_catalog.format_type(a.atttypid, a.atttypmod), a.attnotnull,
      pg_catalog.pg_get_expr(d.adbin, d.adrelid), a.attacl),
      E'\n' order by a.attnum), ''))
      from pg_catalog.pg_attribute a left join pg_catalog.pg_attrdef d
        on d.adrelid = a.attrelid and d.adnum = a.attnum
      where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as column_hash,
    md5(coalesce(c.relacl::text, '')) as relation_acl_hash,
    case when c.oid is not null then pg_catalog.has_table_privilege('anon', c.oid, 'TRUNCATE') end as anon_truncate,
    case when c.oid is not null then pg_catalog.has_table_privilege('authenticated', c.oid, 'TRUNCATE') end as authenticated_truncate
  from relations r left join pg_catalog.pg_class c on c.oid = r.oid
)
select * from fingerprints order by name;
commit;
