-- Read-only inventory of rooms owned by accounts created by the automated
-- integration fixtures. Room names are displayed for review, never used to
-- decide whether a room is a fixture.
with fixture_users as (
  select id, email
  from auth.users
  where email ~ '^(phase4|focusroom-(owner|member|stranger)|phase3(-browser)?)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example[.]test$'
), fixture_rooms as (
  select r.id, r.name, r.created_by, owner.email as owner_email, r.created_at
  from public.study_rooms r
  join fixture_users owner on owner.id = r.created_by
)
select
  rooms.id as room_id,
  rooms.name as room_name,
  rooms.owner_email,
  rooms.created_at,
  count(m.id) as member_count,
  count(m.id) filter (where member_user.id is null) as unverified_member_count,
  coalesce(jsonb_agg(jsonb_build_object(
    'user_id', m.user_id,
    'email', member_user.email,
    'fixture_account', member_user.id is not null
  )) filter (where m.id is not null), '[]'::jsonb) as memberships
from fixture_rooms rooms
left join public.room_members m on m.room_id = rooms.id
left join fixture_users member_user on member_user.id = m.user_id
group by rooms.id, rooms.name, rooms.owner_email, rooms.created_at
order by rooms.created_at, rooms.id;
