-- Phase 3. Apply after the validated Phase 2 forward chain as the application object owner.
begin;
create function public.focusroom_aal_allowed()
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and (
    coalesce(auth.jwt()->>'aal', '') = 'aal2'
    or (
      auth.jwt()->>'aal' = 'aal1'
      and not exists (select from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
    )
  );
$$;
revoke all on function public.focusroom_aal_allowed() from public, anon, authenticated, service_role;
grant execute on function public.focusroom_aal_allowed() to authenticated;

-- The existing permissive policies still determine row ownership and membership.
do $$
declare
  relation text;
begin
  foreach relation in array array[
    'achievements', 'ai_match_preferences', 'ai_matches', 'analytics_events', 'calendar_events', 'document_chunks', 'documents', 'doubt_messages', 'doubt_sessions', 'match_messages', 'note_ai_history', 'note_public_links', 'note_shares', 'notes', 'notification_preferences', 'notifications', 'profiles', 'room_members', 'room_messages', 'study_partner_requests', 'study_partners', 'study_rooms', 'study_sessions', 'study_streaks', 'study_tasks', 'topic_scores', 'user_achievements', 'user_followers', 'user_presence', 'user_sessions'
  ] loop
    if not exists (
      select from pg_catalog.pg_class where oid = to_regclass(format('public.%I', relation)) and relrowsecurity
    ) then raise exception 'Phase 2 RLS required on %', relation; end if;
    execute format(
      'create policy focusroom_mfa_gate on public.%I as restrictive for all to authenticated
       using ((select public.focusroom_aal_allowed()))
       with check ((select public.focusroom_aal_allowed()))', relation);
  end loop;
  if to_regclass('public.focusroom_whiteboard_snapshots') is not null then
    raise exception 'The optional whiteboard proposal needs a separate AAL review before Phase 3';
  end if;
end $$;

-- Policy helpers keep their existing OIDs and add a direct-call gate.
create or replace function public.is_room_member(target_room_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.focusroom_aal_allowed() and exists (
    select 1 from public.room_members m join public.study_rooms r on r.id = m.room_id
    where m.room_id = target_room_id and m.user_id = auth.uid() and r.status = 'active'
  );
$$;

create or replace function public.focusroom_can_read_shared_note(p_note uuid, p_editor boolean default false)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.focusroom_aal_allowed() and exists (
    select 1 from public.notes n join public.note_shares s on s.note_id = n.id
    where n.id = p_note and n.deleted_at is null and s.shared_by = n.owner_id
      and s.shared_with = auth.uid() and (not p_editor or s.permission = 'editor')
  );
$$;

create or replace function public.focusroom_document_source_available(p_document uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.focusroom_aal_allowed() and exists (
    select 1 from public.documents d join storage.objects o on o.id = d.source_object_id
    where d.id = p_document and d.ingestion_status = 'ready'
      and (d.owner_id = auth.uid() or public.is_room_member(d.room_id))
      and o.bucket_id = 'documents' and o.name = d.file_url and o.owner_id = d.owner_id::text
      and o.version = d.source_object_version and o.metadata->>'mimetype' = d.source_mime_type
      and o.archived_at is null and not o.is_delete_marker
  );
$$;

-- Definer RPCs can bypass table RLS. Keep the implementations private and gate the public signatures.
alter function public.get_my_focusroom_profile() set schema focusroom_security;
revoke all on function focusroom_security.get_my_focusroom_profile() from public, anon, authenticated, service_role;
create function public.get_my_focusroom_profile()
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return focusroom_security.get_my_focusroom_profile();
end;
$$;
revoke all on function public.get_my_focusroom_profile() from public, anon, authenticated, service_role;
grant execute on function public.get_my_focusroom_profile() to authenticated;

alter function public.get_global_active_session_count() set schema focusroom_security;
revoke all on function focusroom_security.get_global_active_session_count() from public, anon, authenticated, service_role;
create function public.get_global_active_session_count()
returns integer language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return focusroom_security.get_global_active_session_count();
end;
$$;
revoke all on function public.get_global_active_session_count() from public, anon, authenticated, service_role;
grant execute on function public.get_global_active_session_count() to authenticated;

alter function public.check_and_unlock_achievements(uuid) set schema focusroom_security;
revoke all on function focusroom_security.check_and_unlock_achievements(uuid) from public, anon, authenticated, service_role;
create function public.check_and_unlock_achievements(target_user_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  perform focusroom_security.check_and_unlock_achievements($1);
end;
$$;
revoke all on function public.check_and_unlock_achievements(uuid) from public, anon, authenticated, service_role;
grant execute on function public.check_and_unlock_achievements(uuid) to authenticated;

alter function public.record_daily_activity(uuid) set schema focusroom_security;
revoke all on function focusroom_security.record_daily_activity(uuid) from public, anon, authenticated, service_role;
create function public.record_daily_activity(target_user_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  perform focusroom_security.record_daily_activity($1);
end;
$$;
revoke all on function public.record_daily_activity(uuid) from public, anon, authenticated, service_role;
grant execute on function public.record_daily_activity(uuid) to authenticated;

alter function public.leave_focusroom(uuid) set schema focusroom_security;
revoke all on function focusroom_security.leave_focusroom(uuid) from public, anon, authenticated, service_role;
create function public.leave_focusroom(p_room_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return focusroom_security.leave_focusroom($1);
end;
$$;
revoke all on function public.leave_focusroom(uuid) from public, anon, authenticated, service_role;
grant execute on function public.leave_focusroom(uuid) to authenticated;

alter function public.manage_focusroom(uuid,text,integer,uuid,public.member_role) set schema focusroom_security;
revoke all on function focusroom_security.manage_focusroom(uuid,text,integer,uuid,public.member_role) from public, anon, authenticated, service_role;
create function public.manage_focusroom(p_room_id uuid, p_action text, p_capacity integer default null, p_member uuid default null,
  p_role public.member_role default null)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  perform focusroom_security.manage_focusroom($1,$2,$3,$4,$5);
end;
$$;
revoke all on function public.manage_focusroom(uuid,text,integer,uuid,public.member_role) from public, anon, authenticated, service_role;
grant execute on function public.manage_focusroom(uuid,text,integer,uuid,public.member_role) to authenticated;

alter function public.get_focusroom_invite_code(uuid) set schema focusroom_security;
revoke all on function focusroom_security.get_focusroom_invite_code(uuid) from public, anon, authenticated, service_role;
create function public.get_focusroom_invite_code(p_room_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return focusroom_security.get_focusroom_invite_code($1);
end;
$$;
revoke all on function public.get_focusroom_invite_code(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_focusroom_invite_code(uuid) to authenticated;

alter function public.focusroom_public_room_counts(uuid[]) set schema focusroom_security;
revoke all on function focusroom_security.focusroom_public_room_counts(uuid[]) from public, anon, authenticated, service_role;
create function public.focusroom_public_room_counts(p_rooms uuid[])
returns table(room_id uuid, member_count integer) language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return query select * from focusroom_security.focusroom_public_room_counts($1);
end;
$$;
revoke all on function public.focusroom_public_room_counts(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.focusroom_public_room_counts(uuid[]) to authenticated;

alter function public.send_focusroom_match_message(uuid,text,boolean) set schema focusroom_security;
revoke all on function focusroom_security.send_focusroom_match_message(uuid,text,boolean) from public, anon, authenticated, service_role;
create function public.send_focusroom_match_message(p_match uuid, p_content text, p_invite boolean default false)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return focusroom_security.send_focusroom_match_message($1,$2,$3);
end;
$$;
revoke all on function public.send_focusroom_match_message(uuid,text,boolean) from public, anon, authenticated, service_role;
grant execute on function public.send_focusroom_match_message(uuid,text,boolean) to authenticated;

alter function public.respond_focusroom_match(uuid,boolean) set schema focusroom_security;
revoke all on function focusroom_security.respond_focusroom_match(uuid,boolean) from public, anon, authenticated, service_role;
create function public.respond_focusroom_match(p_match uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  perform focusroom_security.respond_focusroom_match($1,$2);
end;
$$;
revoke all on function public.respond_focusroom_match(uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.respond_focusroom_match(uuid,boolean) to authenticated;

alter function public.read_focusroom_match(uuid) set schema focusroom_security;
revoke all on function focusroom_security.read_focusroom_match(uuid) from public, anon, authenticated, service_role;
create function public.read_focusroom_match(p_match uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  perform focusroom_security.read_focusroom_match($1);
end;
$$;
revoke all on function public.read_focusroom_match(uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_focusroom_match(uuid) to authenticated;

alter function public.edit_shared_focusroom_note(uuid,text,text) set schema focusroom_security;
revoke all on function focusroom_security.edit_shared_focusroom_note(uuid,text,text) from public, anon, authenticated, service_role;
create function public.edit_shared_focusroom_note(p_note uuid, p_title text, p_content text)
returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return focusroom_security.edit_shared_focusroom_note($1,$2,$3);
end;
$$;
revoke all on function public.edit_shared_focusroom_note(uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function public.edit_shared_focusroom_note(uuid,text,text) to authenticated;

alter function public.finish_focusroom_session(uuid) set schema focusroom_security;
revoke all on function focusroom_security.finish_focusroom_session(uuid) from public, anon, authenticated, service_role;
create function public.finish_focusroom_session(p_session uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  return focusroom_security.finish_focusroom_session($1);
end;
$$;
revoke all on function public.finish_focusroom_session(uuid) from public, anon, authenticated, service_role;
grant execute on function public.finish_focusroom_session(uuid) to authenticated;

alter function public.respond_focusroom_follow(uuid,boolean) set schema focusroom_security;
revoke all on function focusroom_security.respond_focusroom_follow(uuid,boolean) from public, anon, authenticated, service_role;
create function public.respond_focusroom_follow(p_notification uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    raise insufficient_privilege using message = 'Additional authentication required';
  end if;
  perform focusroom_security.respond_focusroom_follow($1,$2);
end;
$$;
revoke all on function public.respond_focusroom_follow(uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.respond_focusroom_follow(uuid,boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
