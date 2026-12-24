begin;
insert into focusroom_security.quota_policy(operation,minute_requests,daily_units,requires_global_cap,global_daily_units)
values ('session_summary',2,10,true,null);

-- Keep references and counts, never duplicate message text or drawing data.
create table focusroom_security.session_summaries (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null references auth.users(id) on delete cascade,
  membership uuid not null references public.room_members(id) on delete cascade,
  room uuid not null references public.study_rooms(id) on delete cascade,
  study_session uuid not null references public.study_sessions(id) on delete cascade,
  cutoff timestamptz not null,
  live boolean not null,
  fingerprint text not null,
  board jsonb,
  picks jsonb not null,
  created_at timestamptz not null default now(),
  unique(actor,study_session)
);
alter table focusroom_security.session_summaries enable row level security;
revoke all on focusroom_security.session_summaries from public,anon,authenticated,service_role;

-- The session belongs to the caller. A membership loss invalidates even saved references.
create function focusroom_security.summary_window(p_actor uuid,p_session uuid,p_until timestamptz,p_capture boolean)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  s public.study_sessions%rowtype;
  m uuid;
  r public.study_rooms%rowtype;
  stop_at timestamptz;
  messages jsonb;
  more boolean;
  drawing jsonb;
  evidence jsonb;
begin
  select * into s from public.study_sessions where id=p_session and user_id=p_actor for share;
  if not found or s.room_id is null then return null; end if;
  select * into r from public.study_rooms where id=s.room_id and status='active' for share;
  if not found then return null; end if;
  select rm.id into m from public.room_members rm where rm.room_id=r.id and rm.user_id=p_actor
    and rm.joined_at <= s.started_at for share;
  if not found then return null; end if;
  -- An abandoned timer is not evidence of an ongoing room session.
  if p_capture and s.ended_at is null and (
    not exists (select 1 from focusroom_security.room_connections c where c.user_id=p_actor
      and c.room_id=r.id and focusroom_security.room_connection_valid(c))
    or exists (select 1 from public.study_sessions newer where newer.user_id=p_actor
      and newer.room_id=r.id and newer.started_at>s.started_at)
  ) then return null; end if;
  stop_at := coalesce(p_until,s.ended_at,statement_timestamp());
  if stop_at < s.started_at or stop_at > statement_timestamp() or stop_at > s.ended_at
    or (s.ended_at is not null and s.duration_seconds is distinct from floor(extract(epoch from s.ended_at-s.started_at))::integer)
    then return null; end if;

  -- Use complete messages only. Cap work before aggregating or sending text to the provider.
  with recent as (
    select c.id,c.created_at,c.content from public.room_messages c
    where c.room_id=r.id and c.type='text' and c.file_url is null and c.sender_id is not null
      and c.created_at between s.started_at and stop_at and char_length(c.content) between 1 and 2000 and c.content ~ '[^[:space:]]'
    order by c.created_at desc,c.id desc limit 41
  ), ranked as (
    select recent.*,row_number() over w as seq,sum(char_length(content)) over w as chars
    from recent window w as (order by created_at desc,id desc)
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'at',created_at,'text',content)
    order by created_at,id) filter(where seq<=40 and chars<=12000),'[]'::jsonb),
    coalesce(bool_or(seq>40 or chars>12000),false) into messages,more from ranked;

  if s.ended_at is null then
    select jsonb_build_object('revision',b.revision,
      'pen',(select count(*) from jsonb_array_elements(b.strokes) e where e->>'hidden'='false' and e->>'erase'='false'),
      'eraser',(select count(*) from jsonb_array_elements(b.strokes) e where e->>'hidden'='false' and e->>'erase'='true'))
      into drawing from focusroom_security.room_board b where b.room_id=r.id;
  end if;
  evidence := jsonb_build_object('session',s.id,'room',r.id,'membership',m,'started',s.started_at,'until',stop_at,
    'seconds',floor(extract(epoch from stop_at-s.started_at))::bigint,'messages',messages,'partial',more,
    'name',left(r.name,100),'subject',left(coalesce(s.subject,r.subject),100),'topic',left(s.topic,150));
  return evidence || jsonb_build_object('fingerprint',encode(sha256(convert_to(evidence::text,'UTF8')),'hex'),
    'board',drawing,'live',s.ended_at is null);
end;
$$;
revoke all on function focusroom_security.summary_window(uuid,uuid,timestamptz,boolean) from public,anon,authenticated,service_role;

create function public.focusroom_session_summaries(p_action text,p_room uuid default null,p_session uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  saved focusroom_security.session_summaries%rowtype;
  snapshot jsonb;
  entries jsonb;
  preview jsonb;
  denied jsonb := jsonb_build_object('status','unavailable');
begin
  if actor_id is null or not coalesce(public.focusroom_aal_allowed(),false) then return denied; end if;
  if p_action='list' then
    select coalesce(jsonb_agg(to_jsonb(items) order by items.started desc),'[]'::jsonb) into entries from (
      select s.id,s.started_at as started,s.ended_at is null as live,left(r.name,100) as name,
        a.id is not null as saved
      from public.study_sessions s join public.study_rooms r on r.id=s.room_id and r.status='active'
      join public.room_members m on m.room_id=r.id and m.user_id=actor_id and m.joined_at<=s.started_at
      left join focusroom_security.session_summaries a on a.study_session=s.id and a.actor=actor_id and a.membership=m.id
      where s.user_id=actor_id and (p_room is null or r.id=p_room)
        and (a.id is not null or s.ended_at is not null or (
          exists (select 1 from focusroom_security.room_connections c where c.user_id=actor_id
            and c.room_id=r.id and focusroom_security.room_connection_valid(c))
          and not exists (select 1 from public.study_sessions newer where newer.user_id=actor_id
            and newer.room_id=r.id and newer.started_at>s.started_at)))
      order by s.started_at desc,s.id limit 30
    ) items;
    return jsonb_build_object('status','ok','sessions',entries);
  end if;
  select * into saved from focusroom_security.session_summaries a where a.actor=actor_id and a.study_session=p_session;
  if p_action='open' and saved.id is null then return denied; end if;
  if p_action is null or p_action not in ('open','prepare') then raise invalid_parameter_value; end if;
  snapshot := focusroom_security.summary_window(actor_id,p_session,
    case when p_action='open' then saved.cutoff end,p_action='prepare');
  if snapshot is null or (p_room is not null and snapshot->>'room'<>p_room::text) then return denied; end if;
  if p_action='prepare' then return jsonb_build_object('status','ok','source',snapshot); end if;
  if saved.fingerprint is distinct from snapshot->>'fingerprint' then return denied; end if;
  -- Preview only the matching current revision, without author IDs or undone strokes.
  select jsonb_agg(e.stroke - 'author' order by e.ord) into preview
    from focusroom_security.room_board b
    cross join lateral jsonb_array_elements(b.strokes) with ordinality as e(stroke,ord)
    where b.room_id=saved.room and b.revision=(saved.board->>'revision')::integer
      and e.stroke->>'hidden'='false';
  return jsonb_build_object('status','ok','source',snapshot || jsonb_build_object('board',
    case when saved.board is not null then saved.board || jsonb_build_object('strokes',preview) end,'live',saved.live),
    'picks',saved.picks);
end;
$$;

-- Only server-validated selections can be published. Rebuild the evidence at the exact original cutoff.
create function public.publish_focusroom_session_summary(p_actor uuid,p_aal text,p_session uuid,
  p_until timestamptz,p_fingerprint text,p_live boolean,p_board jsonb,p_picks jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  snapshot jsonb;
  result_id uuid;
  pick jsonb;
begin
  if p_actor is null or not coalesce(p_aal='aal2' or (p_aal='aal1' and not exists (
    select 1 from auth.mfa_factors where user_id=p_actor and status='verified')),false)
    then raise insufficient_privilege; end if;
  snapshot := focusroom_security.summary_window(p_actor,p_session,p_until,true);
  if snapshot is null or snapshot->>'fingerprint' is distinct from p_fingerprint
    or (snapshot->>'live')::boolean is distinct from p_live
    or snapshot->'board' is distinct from coalesce(p_board,'null'::jsonb)
    then raise insufficient_privilege; end if;
  if jsonb_typeof(p_picks) is distinct from 'array' or jsonb_array_length(p_picks) not between 0 and 12
    or (jsonb_array_length(snapshot->'messages')>0 and jsonb_array_length(p_picks)=0)
    then raise invalid_parameter_value; end if;
  for pick in select value from jsonb_array_elements(p_picks) loop
    if not coalesce(pick->>'kind' in ('topic','concept','discussion','review'),false)
      or pick - 'kind' - 'id' - 'start' - 'length' <> '{}'::jsonb
      or jsonb_typeof(pick->'start') is distinct from 'number'
      or jsonb_typeof(pick->'length') is distinct from 'number'
      or (pick->>'start')::integer < 0 or (pick->>'length')::integer not between 1 and 300
      or not exists (select 1 from jsonb_array_elements(snapshot->'messages') e where e->>'id'=pick->>'id'
        and (pick->>'start')::integer + (pick->>'length')::integer <= char_length(e->>'text'))
      then raise invalid_parameter_value; end if;
  end loop;
  insert into focusroom_security.session_summaries as a(actor,membership,room,study_session,cutoff,live,fingerprint,board,picks)
    values(p_actor,(snapshot->>'membership')::uuid,(snapshot->>'room')::uuid,p_session,p_until,p_live,p_fingerprint,p_board,p_picks)
    on conflict(actor,study_session) do update set cutoff=excluded.cutoff,live=excluded.live,
      fingerprint=excluded.fingerprint,board=excluded.board,picks=excluded.picks,created_at=now()
      where a.cutoff<=excluded.cutoff
    returning id into result_id;
  return result_id;
end;
$$;
revoke all on function public.focusroom_session_summaries(text,uuid,uuid),
  public.publish_focusroom_session_summary(uuid,text,uuid,timestamptz,text,boolean,jsonb,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.focusroom_session_summaries(text,uuid,uuid) to authenticated;
grant execute on function public.publish_focusroom_session_summary(uuid,text,uuid,timestamptz,text,boolean,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
