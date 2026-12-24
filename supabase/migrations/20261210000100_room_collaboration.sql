-- Phase 4 application state. Apply after Phase 3 as the existing application owner.
begin;
create table focusroom_security.room_connections (
  room_id uuid references public.study_rooms(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  connection_id uuid not null unique,
  session_id uuid not null,
  aal text not null,
  expires_at timestamptz not null,
  media boolean not null default false,
  mic boolean not null default false,
  camera boolean not null default false,
  presenting boolean not null default false,
  signal_window timestamptz not null default clock_timestamp(),
  signal_count integer not null default 0,
  primary key (room_id, user_id)
);
create table focusroom_security.room_board (
  room_id uuid primary key references public.study_rooms(id) on delete cascade,
  revision integer not null default 0,
  epoch integer not null default 0,
  strokes jsonb not null default '[]'::jsonb
);
create table focusroom_security.room_clock (
  room_id uuid primary key references public.study_rooms(id) on delete cascade,
  phase text not null check (phase in ('focus', 'break')),
  state text not null check (state in ('running', 'paused', 'ended')),
  remaining integer not null,
  focus_minutes integer not null,
  break_minutes integer not null,
  deadline timestamptz
);
alter table focusroom_security.room_connections enable row level security;
alter table focusroom_security.room_board enable row level security;
alter table focusroom_security.room_clock enable row level security;
revoke all on focusroom_security.room_connections, focusroom_security.room_board, focusroom_security.room_clock
  from public, anon, authenticated, service_role;

-- Recipient authorization is checked again before each dispatch. Cached Realtime
-- authorization alone cannot authorize a new signal after removal or AAL step-up.
create function focusroom_security.room_connection_valid(c focusroom_security.room_connections)
returns boolean language sql volatile security definer set search_path = ''
as $$
  select c.expires_at > clock_timestamp() and exists (
    select from public.room_members m join public.study_rooms r on r.id = m.room_id
    where m.room_id = c.room_id and m.user_id = c.user_id and r.status = 'active'
  ) and (c.aal = 'aal2' or (c.aal = 'aal1' and not exists (
    select from auth.mfa_factors f where f.user_id = c.user_id and f.status = 'verified'
  )));
$$;

create function public.focusroom_collaboration_topic(p_topic text, p_extension text, p_write boolean)
returns boolean language sql volatile security definer set search_path = ''
as $$
  select public.focusroom_aal_allowed() and exists (
    select from focusroom_security.room_connections c
    where c.user_id = auth.uid() and c.session_id::text = auth.jwt()->>'session_id'
      and focusroom_security.room_connection_valid(c)
      and (
        (p_extension = 'broadcast' and not p_write and p_topic = 'focusroom-v4:signal:' || c.connection_id)
        or (p_extension = 'presence' and p_topic = 'focusroom-v4:presence:' || c.room_id)
      )
  );
$$;

create function public.focusroom_room_connect(
  p_room uuid, p_connection uuid, p_media boolean, p_mic boolean,
  p_camera boolean, p_presenting boolean, p_board_revision integer
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  c focusroom_security.room_connections;
  actor uuid := auth.uid();
  sid uuid := (auth.jwt()->>'session_id')::uuid;
  board jsonb;
  clients jsonb;
  timer jsonb;
  can_present boolean;
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Room collaboration writes require READ COMMITTED' using errcode = '25001';
  end if;
  perform 1 from public.study_rooms where id = p_room for update;
  if not found or sid is null or p_connection is null or not public.is_room_member(p_room) then
    raise insufficient_privilege;
  end if;
  select * into c from focusroom_security.room_connections where room_id = p_room and user_id = actor;
  if found and c.expires_at > clock_timestamp() and (c.connection_id <> p_connection or c.session_id <> sid) then
    raise exception 'Room already connected in another tab' using errcode = '55000';
  end if;
  delete from focusroom_security.room_connections where room_id = p_room and expires_at <= clock_timestamp();
  if coalesce(p_media, false) and (
    select count(*) from focusroom_security.room_connections x
    where x.room_id = p_room and x.user_id <> actor and x.media and focusroom_security.room_connection_valid(x)
  ) >= 4 then
    p_media := false;
  end if;
  can_present := coalesce(p_media and p_presenting, false) and not exists (
    select from focusroom_security.room_connections x
    where x.room_id = p_room and x.user_id <> actor and x.presenting and focusroom_security.room_connection_valid(x)
  );
  insert into focusroom_security.room_connections (
    room_id, user_id, connection_id, session_id, aal, expires_at, media, mic, camera, presenting
  ) values (
    p_room, actor, p_connection, sid, auth.jwt()->>'aal', clock_timestamp() + interval '20 seconds',
    coalesce(p_media, false), coalesce(p_media and p_mic, false), coalesce(p_media and p_camera, false), can_present
  )
  on conflict (room_id, user_id) do update set
    connection_id = excluded.connection_id, session_id = excluded.session_id, aal = excluded.aal,
    expires_at = excluded.expires_at, media = excluded.media, mic = excluded.mic,
    camera = excluded.camera, presenting = excluded.presenting;
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', m.user_id, 'role', m.role, 'name', p.full_name, 'avatar', p.avatar_url,
    'connection', x.connection_id, 'media', x.media, 'mic', x.mic, 'camera', x.camera, 'presenting', x.presenting
  ) order by m.user_id), '[]'::jsonb) into clients
  from public.room_members m join public.profiles p on p.id = m.user_id
  left join focusroom_security.room_connections x on x.room_id = m.room_id and x.user_id = m.user_id
    and focusroom_security.room_connection_valid(x)
  where m.room_id = p_room;
  select jsonb_build_object('revision', revision,'epoch',epoch,'strokes',strokes) into board
    from focusroom_security.room_board where room_id = p_room and revision is distinct from p_board_revision;
  if not exists (select from focusroom_security.room_board where room_id = p_room) then
    board := jsonb_build_object('revision', 0, 'epoch', 0, 'strokes', '[]'::jsonb);
  end if;
  select to_jsonb(t) - 'room_id' into timer from focusroom_security.room_clock t where room_id = p_room;
  return jsonb_build_object('participants', clients, 'media', coalesce(p_media, false), 'presenting', can_present,
    'board', board, 'timer', timer, 'now', clock_timestamp());
end;
$$;

create function public.focusroom_room_disconnect(p_room uuid, p_connection uuid)
returns void language sql security definer set search_path = ''
as $$
  delete from focusroom_security.room_connections
  where room_id = p_room and user_id = auth.uid() and connection_id = p_connection
    and session_id::text = auth.jwt()->>'session_id';
$$;

create function public.focusroom_room_signal(p_room uuid, p_connection uuid, p_to uuid, p_signal jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  recipient focusroom_security.room_connections;
  kind text := p_signal->>'kind';
begin
  -- Share the lifecycle lock so removal and closure cannot race dispatch.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Room collaboration writes require READ COMMITTED' using errcode = '25001';
  end if;
  perform 1 from public.study_rooms where id = p_room for update;
  if not found or not public.is_room_member(p_room) then raise insufficient_privilege; end if;
  if p_to is null or p_to = p_connection or p_signal is null or jsonb_typeof(p_signal) <> 'object'
    or octet_length(p_signal::text) > 32768 or kind is null or kind not in ('offer','answer','ice')
    then raise invalid_parameter_value; end if;
  if (kind in ('offer','answer') and coalesce(jsonb_typeof(p_signal->'sdp'), '') <> 'string')
    or (kind = 'ice' and (coalesce(jsonb_typeof(p_signal->'candidate'), '') <> 'object'
      or coalesce(jsonb_typeof(p_signal->'candidate'->'candidate'), '') <> 'string'))
    then raise invalid_parameter_value; end if;
  update focusroom_security.room_connections x set
    signal_count = case when signal_window < clock_timestamp() - interval '5 seconds' then 1 else signal_count + 1 end,
    signal_window = case when signal_window < clock_timestamp() - interval '5 seconds' then clock_timestamp() else signal_window end
  where room_id = p_room and user_id = auth.uid() and session_id::text = auth.jwt()->>'session_id'
    and connection_id = p_connection and media and expires_at > clock_timestamp()
    and (signal_count < 120 or signal_window < clock_timestamp() - interval '5 seconds');
  if not found then raise insufficient_privilege; end if;
  select * into recipient from focusroom_security.room_connections c where c.room_id = p_room
    and c.connection_id = p_to and c.media and focusroom_security.room_connection_valid(c);
  if not found then raise insufficient_privilege; end if;
  perform realtime.send(jsonb_build_object('from', p_connection, 'signal', p_signal),
    'signal', 'focusroom-v4:signal:' || p_to, true);
end;
$$;

create function focusroom_security.room_state_changed(p_room uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare target uuid;
begin
  for target in select c.connection_id from focusroom_security.room_connections c
    where c.room_id = p_room and focusroom_security.room_connection_valid(c)
    order by c.user_id limit 32
  loop
    perform realtime.send('{}'::jsonb, 'state', 'focusroom-v4:signal:' || target, true);
  end loop;
end;
$$;
revoke all on function focusroom_security.room_state_changed(uuid) from public, anon, authenticated, service_role;

create function public.focusroom_room_board(p_room uuid, p_action text, p_id uuid, p_stroke jsonb default null)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  board focusroom_security.room_board;
  entry jsonb;
  points jsonb;
  next_strokes jsonb;
  actor uuid := auth.uid();
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Room collaboration writes require READ COMMITTED' using errcode = '25001';
  end if;
  perform 1 from public.study_rooms where id = p_room for update;
  if not found or not public.is_room_member(p_room) then raise insufficient_privilege; end if;
  insert into focusroom_security.room_board(room_id) values (p_room) on conflict do nothing;
  select * into board from focusroom_security.room_board where room_id = p_room;
  if p_action = 'draw' then
    if p_id is null then raise invalid_parameter_value; end if;
    if exists (select from jsonb_array_elements(board.strokes) s where s->>'id' = p_id::text) then
      return board.revision;
    end if;
    if (p_stroke->>'epoch') is distinct from board.epoch::text then
      raise exception 'Board was cleared; reload before drawing' using errcode = '40001';
    end if;
    points := p_stroke->'points';
    if p_stroke is null or octet_length(p_stroke::text) > 8192
      or coalesce(jsonb_typeof(points), '') <> 'array'
      or coalesce(p_stroke->>'color', '') !~ '^#[0-9a-fA-F]{6}$'
      or coalesce(p_stroke->>'width', '') !~ '^([1-9]|1[0-6])$'
      or coalesce(jsonb_typeof(p_stroke->'erase'), '') <> 'boolean' then raise invalid_parameter_value; end if;
    if jsonb_array_length(points) not between 1 and 160
      or jsonb_array_length(board.strokes) >= 300 then raise invalid_parameter_value; end if;
    for entry in select value from jsonb_array_elements(points) loop
      if jsonb_typeof(entry) <> 'array' then raise invalid_parameter_value; end if;
      if jsonb_array_length(entry) <> 2 or jsonb_typeof(entry->0) <> 'number' or jsonb_typeof(entry->1) <> 'number'
        or (entry->>0)::numeric not between 0 and 1 or (entry->>1)::numeric not between 0 and 1
        then raise invalid_parameter_value; end if;
    end loop;
    next_strokes := board.strokes || jsonb_build_array(jsonb_build_object(
      'id', p_id, 'author', actor, 'points', points, 'color', p_stroke->>'color',
      'width', p_stroke->'width', 'erase', p_stroke->'erase', 'hidden', false
    ));
  elsif p_action in ('undo','redo') then
    if not exists (select from jsonb_array_elements(board.strokes) s
      where s->>'id' = p_id::text and s->>'author' = actor::text) then raise insufficient_privilege; end if;
    select jsonb_agg(case when s->>'id' = p_id::text then
      jsonb_set(s, '{hidden}', to_jsonb(p_action = 'undo')) else s end order by ord)
      into next_strokes from jsonb_array_elements(board.strokes) with ordinality as a(s, ord);
  elsif p_action = 'clear' then
    if not exists (select from public.room_members where room_id = p_room and user_id = actor
      and role in ('host', 'moderator')) then raise insufficient_privilege; end if;
    next_strokes := '[]'::jsonb;
  else
    raise invalid_parameter_value;
  end if;
  if octet_length(next_strokes::text) > 262144 then raise invalid_parameter_value; end if;
  update focusroom_security.room_board set strokes = next_strokes, revision = revision + 1,
    epoch = epoch + case when p_action = 'clear' then 1 else 0 end
    where room_id = p_room returning revision into board.revision;
  perform focusroom_security.room_state_changed(p_room);
  return board.revision;
end;
$$;

create function public.focusroom_room_clock(p_room uuid, p_action text, p_phase text, p_focus integer, p_break integer)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  timer focusroom_security.room_clock;
  current_timepoint timestamptz;
  seconds integer;
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Room collaboration writes require READ COMMITTED' using errcode = '25001';
  end if;
  perform 1 from public.study_rooms where id = p_room and created_by = auth.uid() for update;
  if not found or not public.is_room_member(p_room) then raise insufficient_privilege; end if;
  current_timepoint := clock_timestamp();
  select * into timer from focusroom_security.room_clock where room_id = p_room;
  if p_action = 'start' then
    if p_phase is null or p_phase not in ('focus','break') or p_focus is null or p_focus not between 1 and 120
      or p_break is null or p_break not between 1 and 60 then raise invalid_parameter_value; end if;
    seconds := 60 * case when p_phase = 'focus' then p_focus else p_break end;
    insert into focusroom_security.room_clock values (
      p_room, p_phase, 'running', seconds, p_focus, p_break, current_timepoint + make_interval(secs => seconds)
    ) on conflict (room_id) do update set phase = excluded.phase, state = excluded.state,
      remaining = excluded.remaining, focus_minutes = excluded.focus_minutes, break_minutes = excluded.break_minutes,
      deadline = excluded.deadline;
  elsif p_action = 'pause' and timer.state = 'running' then
    update focusroom_security.room_clock set state = 'paused', deadline = null,
      remaining = greatest(0, ceil(extract(epoch from timer.deadline - current_timepoint))::integer) where room_id = p_room;
  elsif p_action = 'resume' and timer.state = 'paused' and timer.remaining > 0 then
    update focusroom_security.room_clock set state = 'running',
      deadline = current_timepoint + make_interval(secs => timer.remaining) where room_id = p_room;
  elsif p_action = 'end' and timer.state in ('paused','running') then
    update focusroom_security.room_clock set state = 'ended', deadline = null, remaining = 0 where room_id = p_room;
  else
    raise invalid_parameter_value;
  end if;
  perform focusroom_security.room_state_changed(p_room);
end;
$$;

revoke all on function focusroom_security.room_connection_valid(focusroom_security.room_connections) from public, anon, authenticated, service_role;
revoke all on function public.focusroom_collaboration_topic(text,text,boolean),
  public.focusroom_room_connect(uuid,uuid,boolean,boolean,boolean,boolean,integer),
  public.focusroom_room_disconnect(uuid,uuid), public.focusroom_room_signal(uuid,uuid,uuid,jsonb),
  public.focusroom_room_board(uuid,text,uuid,jsonb), public.focusroom_room_clock(uuid,text,text,integer,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.focusroom_collaboration_topic(text,text,boolean),
  public.focusroom_room_connect(uuid,uuid,boolean,boolean,boolean,boolean,integer),
  public.focusroom_room_disconnect(uuid,uuid), public.focusroom_room_signal(uuid,uuid,uuid,jsonb),
  public.focusroom_room_board(uuid,text,uuid,jsonb), public.focusroom_room_clock(uuid,text,text,integer,integer)
  to authenticated;
commit;
