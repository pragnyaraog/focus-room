begin;
set local search_path = public, pg_catalog;

CREATE OR REPLACE FUNCTION public.check_and_unlock_achievements(target_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  ach record;
  total_hours numeric;
  current_streak_val integer;
  partner_sessions integer;
  has_night boolean;
  has_early boolean;
begin
  if target_user_id is null or target_user_id is distinct from auth.uid() then
    raise insufficient_privilege;
  end if;
  select coalesce(sum(duration_seconds), 0) / 3600.0 into total_hours
  from public.study_sessions where user_id = target_user_id and ended_at is not null;

  select coalesce(current_streak, 0) into current_streak_val
  from public.study_streaks where user_id = target_user_id;

  select count(*) into partner_sessions
  from public.study_sessions where user_id = target_user_id and room_id is not null and ended_at is not null;

  select exists(
    select 1 from public.study_sessions
    where user_id = target_user_id and extract(hour from started_at) >= 22
  ) into has_night;

  select exists(
    select 1 from public.study_sessions
    where user_id = target_user_id and extract(hour from started_at) < 7
  ) into has_early;

  for ach in select * from public.achievements loop
    if (ach.requirement_type = 'total_hours' and total_hours >= ach.requirement_value)
      or (ach.requirement_type = 'streak_days' and current_streak_val >= ach.requirement_value)
      or (ach.requirement_type = 'sessions_with_partner' and partner_sessions >= ach.requirement_value)
      or (ach.requirement_type = 'night_session' and has_night)
      or (ach.requirement_type = 'early_session' and has_early)
    then
      insert into public.user_achievements (user_id, achievement_id)
      values (target_user_id, ach.id)
      on conflict (user_id, achievement_id) do nothing;
    end if;
  end loop;
end;
$function$;

CREATE OR REPLACE FUNCTION public.compute_compatibility_score(user_a uuid, user_b uuid)
 RETURNS TABLE(score numeric, shared_subjects text[])
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  prefs_a public.ai_match_preferences%rowtype;
  prefs_b public.ai_match_preferences%rowtype;
  subject_overlap text[];
  overlap_ratio numeric;
  timezone_match numeric;
  total_score numeric;
begin
  select * into prefs_a from public.ai_match_preferences where user_id = user_a;
  select * into prefs_b from public.ai_match_preferences where user_id = user_b;

  if prefs_a.user_id is null or prefs_b.user_id is null then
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
  from public.profiles a, public.profiles b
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

CREATE OR REPLACE FUNCTION public.create_notification_if_enabled(target_user_id uuid, notif_type public.notification_type, notif_title text, notif_body text, notif_action_url text DEFAULT NULL::text, notif_action_label text DEFAULT NULL::text, notif_room_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  prefs public.notification_preferences%rowtype;
  should_send boolean := true;
begin
  select * into prefs from public.notification_preferences where user_id = target_user_id;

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
    insert into public.notifications (user_id, type, title, body, action_url, action_label, related_room_id)
    values (target_user_id, notif_type, notif_title, notif_body, notif_action_url, notif_action_label, notif_room_id);
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_global_active_session_count()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT count(*)::integer FROM public.study_sessions WHERE ended_at IS NULL AND auth.uid() IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_room()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
AS $function$
begin
  insert into public.room_members (room_id, user_id, role)
  values (new.id, new.created_by, 'host');
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user_notification_prefs()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
AS $function$
begin
  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$function$;

-- Application-owned Auth hooks. Keep the trigger bindings and avoid deriving
-- new public usernames or display names from private Auth email addresses.
create or replace function public.handle_new_user_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, username, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    'student_' || replace(gen_random_uuid()::text,'-',''), new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do update set full_name = excluded.full_name, avatar_url = excluded.avatar_url;
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, username)
  values (new.id, new.raw_user_meta_data->>'full_name', 'student_' || replace(gen_random_uuid()::text,'-',''))
  on conflict (id) do nothing;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION public.notify_on_new_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  member record;
  sender_name text;
  room_name text;
begin
  select username into sender_name from public.profiles where id = new.sender_id;
  select name into room_name from public.study_rooms where id = new.room_id;

  for member in
    select user_id from public.room_members
    where room_id = new.room_id and user_id is distinct from new.sender_id
  loop
    perform public.create_notification_if_enabled(
      member.user_id,
      'new_message',
      coalesce(sender_name, 'A room member') || ' sent a message',
      'Open the room to read the message.',
      '/study-rooms/' || new.room_id,
      'View Message',
      new.room_id
    );
  end loop;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_on_room_join()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  joiner_name text;
  room_creator uuid;
  room_name text;
begin
  if new.role = 'host' then
    return new; -- skip notifying about the creator's own auto-add
  end if;

  select username into joiner_name from public.profiles where id = new.user_id;
  select created_by, name into room_creator, room_name from public.study_rooms where id = new.room_id;

  perform public.create_notification_if_enabled(
    room_creator,
    'study_partner_invite_accepted',
    coalesce(joiner_name, 'A room member') || ' joined your room',
    coalesce(joiner_name, 'A room member') || ' joined ' || room_name,
    '/study-rooms/' || new.room_id,
    'Go to Room',
    new.room_id
  );

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_task_completed_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = ''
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

create or replace function public.record_daily_activity(target_user_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  today date := (statement_timestamp() at time zone 'UTC')::date;
begin
  if target_user_id is null or target_user_id is distinct from auth.uid() then
    raise insufficient_privilege;
  end if;
  insert into public.study_streaks as streak (user_id, current_streak, longest_streak, last_active_date)
  values (target_user_id, 1, 1, today)
  on conflict (user_id) do update set
    current_streak = case when streak.last_active_date = today - 1 then streak.current_streak + 1 else 1 end,
    longest_streak = greatest(streak.longest_streak,
      case when streak.last_active_date = today - 1 then streak.current_streak + 1 else 1 end),
    last_active_date = today
  where streak.last_active_date is null or streak.last_active_date < today;
end;
$$;

create function public.get_my_focusroom_profile()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select to_jsonb(p) from public.profiles p where p.id = auth.uid();
$$;
revoke all on function public.get_my_focusroom_profile() from public, anon;
grant execute on function public.get_my_focusroom_profile(),
  public.record_daily_activity(uuid), public.check_and_unlock_achievements(uuid) to authenticated;

create or replace function public.get_accessible_document_ids(target_user_id uuid, target_room_id uuid default null)
returns uuid[] language sql stable security invoker set search_path = ''
as $$
  select coalesce(array_agg(d.id), '{}'::uuid[]) from public.documents d
  where auth.uid() = target_user_id and
    (d.owner_id = auth.uid() or (d.room_id = target_room_id and public.is_room_member(d.room_id)));
$$;
grant execute on function public.get_accessible_document_ids(uuid,uuid) to authenticated;
alter function public.handle_task_completion() set search_path = '';
alter function public.set_updated_at() set search_path = '';
commit;
