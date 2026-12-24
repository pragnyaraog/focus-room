\set ON_ERROR_STOP on
\if :{?room_ids}
\else
  \echo 'Pass room_ids as a comma-separated list copied from preview-synthetic-rooms.sql.'
  \quit 2
\endif

begin;

create temporary table requested_fixture_rooms (id uuid primary key) on commit drop;
insert into requested_fixture_rooms (id)
select distinct unnest(string_to_array(:'room_ids', ',')::uuid[]);

do $$
declare
  requested_count integer;
  verified_count integer;
begin
  select count(*) into requested_count from requested_fixture_rooms;
  if requested_count = 0 then
    raise exception 'No room IDs were supplied; refusing cleanup';
  end if;

  select count(*) into verified_count
  from requested_fixture_rooms requested
  join public.study_rooms room on room.id = requested.id
  join auth.users owner on owner.id = room.created_by
  where owner.email ~ '^(phase4|focusroom-(owner|member|stranger)|phase3(-browser)?)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example[.]test$';

  if verified_count <> requested_count then
    raise exception 'At least one requested room is missing or is not owned by a verified integration fixture account';
  end if;

  if exists (
    select 1
    from requested_fixture_rooms requested
    join public.room_members membership on membership.room_id = requested.id
    left join auth.users member_user on member_user.id = membership.user_id
    where member_user.email is null
       or member_user.email !~ '^(phase4|focusroom-(owner|member|stranger)|phase3(-browser)?)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example[.]test$'
  ) then
    raise exception 'A requested room has a non-fixture member; refusing cleanup';
  end if;

  if exists (
    select 1
    from requested_fixture_rooms requested
    join public.room_messages message on message.room_id = requested.id
    left join auth.users sender on sender.id = message.sender_id
    where message.sender_id is not null
      and (sender.email is null or sender.email !~ '^(phase4|focusroom-(owner|member|stranger)|phase3(-browser)?)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example[.]test$')
  ) then
    raise exception 'A requested room has a non-fixture message sender; refusing cleanup';
  end if;
end $$;

-- This result is emitted inside the transaction immediately before deletion.
select room.id, room.name, owner.email as owner_email,
       count(membership.id) as fixture_memberships
from requested_fixture_rooms requested
join public.study_rooms room on room.id = requested.id
join auth.users owner on owner.id = room.created_by
left join public.room_members membership on membership.room_id = room.id
group by room.id, room.name, owner.email
order by room.id;

delete from public.room_members membership
using requested_fixture_rooms requested
where membership.room_id = requested.id;

-- room_messages has no room_id foreign key, so clean its rows explicitly.
delete from public.room_messages message
using requested_fixture_rooms requested
where message.room_id = requested.id;

delete from public.study_rooms room
using requested_fixture_rooms requested
where room.id = requested.id;

commit;
