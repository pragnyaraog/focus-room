begin;
alter table public.match_messages
  add column type text not null default 'text' check (type in ('text','invite')),
  add column is_read boolean not null default false;
create index focusroom_match_history on public.match_messages (match_id, created_at, id);
create index focusroom_match_text_key on public.ai_matches ((id::text));

create function public.focusroom_can_read_match_message(p_match text, p_sender uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.ai_matches a where a.id::text = p_match
      and auth.uid() in (a.user_a_id, a.user_b_id)
      and p_sender in (a.user_a_id, a.user_b_id)
  );
$$;
revoke all on function public.focusroom_can_read_match_message(text,uuid) from public, anon;
grant execute on function public.focusroom_can_read_match_message(text,uuid) to authenticated;
create policy focusroom_match_read on public.match_messages for select to authenticated
  using (public.focusroom_can_read_match_message(match_id, sender_id));
grant select on public.match_messages to authenticated;

-- Serialize generation for both orientations without converting stored text keys.
create function public.suggest_focusroom_match(p_actor uuid, p_partner uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  match_key uuid;
  result record;
begin
  if p_actor is null or p_partner is null or p_actor = p_partner then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(
    least(p_actor,p_partner)::text || greatest(p_actor,p_partner)::text, 290164
  ));
  select id into match_key from public.ai_matches
  where (user_a_id,user_b_id) in ((p_actor,p_partner),(p_partner,p_actor))
  order by (status = 'accepted') desc, created_at, id limit 1;
  if found then return match_key; end if;
  select * into result from public.compute_compatibility_score(p_actor,p_partner);
  if result.score is null or result.score <= 0 or cardinality(result.shared_subjects) = 0 then return null; end if;
  insert into public.ai_matches (user_a_id,user_b_id,compatibility_score,shared_subjects,match_reason)
  values (p_actor,p_partner,result.score,result.shared_subjects,'Suggested based on shared study subjects.')
  returning id into match_key;
  return match_key;
end;
$$;

create function public.send_focusroom_match_message(p_match uuid, p_content text, p_invite boolean default false)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  pairing public.ai_matches%rowtype;
  msg public.match_messages%rowtype;
  recipient uuid;
begin
  if actor is null or p_invite is null or p_content is null or length(p_content) not between 1 and 2000 or btrim(p_content) = '' then
    raise invalid_parameter_value;
  end if;
  select * into pairing from public.ai_matches
  where id = p_match and actor in (user_a_id,user_b_id) for update;
  if not found then raise insufficient_privilege; end if;
  if p_invite then
    if pairing.status <> 'pending' or actor <> pairing.user_a_id or exists (
      select 1 from public.match_messages where match_id = p_match::text and type = 'invite'
    ) then raise insufficient_privilege; end if;
  elsif pairing.status <> 'accepted' then raise insufficient_privilege;
  end if;
  recipient := case when actor = pairing.user_a_id then pairing.user_b_id else pairing.user_a_id end;
  insert into public.match_messages (match_id,sender_id,content,type)
  values (p_match::text,actor,btrim(p_content),case when p_invite then 'invite' else 'text' end)
  returning * into msg;
  perform public.create_notification_if_enabled(recipient,
    case when p_invite then 'room_invite'::public.notification_type else 'new_message'::public.notification_type end,
    case when p_invite then 'Study invitation' else 'New study partner message' end,
    'Open matching to view the conversation.', '/ai-matching?chat=' || p_match, 'Open matching');
  return to_jsonb(msg);
end;
$$;

create function public.respond_focusroom_match(p_match uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or p_accept is null then raise insufficient_privilege; end if;
  update public.ai_matches a
  set status = case when p_accept then 'accepted'::public.match_status else 'rejected'::public.match_status end
  where a.id = p_match and a.user_b_id = auth.uid() and a.status = 'pending'
    and exists (select 1 from public.match_messages m
      where m.match_id = a.id::text and m.sender_id = a.user_a_id and m.type = 'invite');
  if not found then raise insufficient_privilege; end if;
end;
$$;

create function public.read_focusroom_match(p_match uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  partner uuid;
begin
  select case when user_a_id = actor then user_b_id else user_a_id end into partner
  from public.ai_matches where id = p_match and actor in (user_a_id,user_b_id);
  if not found then raise insufficient_privilege; end if;
  update public.match_messages set is_read = true
  where match_id = p_match::text and sender_id = partner and not is_read;
end;
$$;
revoke all on function public.suggest_focusroom_match(uuid,uuid),
  public.send_focusroom_match_message(uuid,text,boolean), public.respond_focusroom_match(uuid,boolean),
  public.read_focusroom_match(uuid) from public, anon, authenticated;
grant execute on function public.suggest_focusroom_match(uuid,uuid) to service_role;
grant execute on function public.send_focusroom_match_message(uuid,text,boolean),
  public.respond_focusroom_match(uuid,boolean), public.read_focusroom_match(uuid) to authenticated;
alter publication supabase_realtime add table public.match_messages;
commit;
