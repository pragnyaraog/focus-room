-- REVIEW DRAFT. Requires replacement membership mutation policies and lifecycle
-- transaction in the same rollout. Verify against the catalog export before staging.
begin;

do $$
begin
  if pg_catalog.to_regclass('public.room_messages') is null
     or pg_catalog.to_regclass('public.room_members') is null
     or pg_catalog.to_regclass('public.study_rooms') is null
     or (select count(*) from pg_catalog.pg_policies
         where schemaname = 'public' and tablename = 'room_messages'
           and policyname in ('Anyone can insert room messages', 'Anyone can read room messages',
                              'room_messages_insert', 'room_messages_select')) <> 4
     or not exists (
       select 1 from pg_catalog.pg_class c
       where c.oid = pg_catalog.to_regclass('public.room_messages_with_sender')
         and c.relkind = 'v' and c.reloptions @> array['security_invoker=true']
     ) then
    raise exception 'Room chat schema fingerprint differs from the review draft';
  end if;

  if exists (
    select 1 from pg_catalog.pg_policies
    where schemaname = 'public' and tablename = 'room_messages'
      and cmd in ('ALL','SELECT','INSERT')
      and policyname not in ('Anyone can insert room messages', 'Anyone can read room messages',
                             'room_messages_insert', 'room_messages_select')
  ) then
    raise exception 'Additional room chat policies require review';
  end if;
end;
$$;

create function public.focusroom_chat_is_active_member(p_room_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members m
    join public.study_rooms r on r.id = m.room_id
    where m.room_id = p_room_id and m.user_id = (select auth.uid()) and r.status = 'active'
  );
$$;
revoke all on function public.focusroom_chat_is_active_member(uuid) from public, anon, authenticated;
grant execute on function public.focusroom_chat_is_active_member(uuid) to authenticated;

alter table public.room_messages enable row level security;
drop policy "Anyone can insert room messages" on public.room_messages;
drop policy "Anyone can read room messages" on public.room_messages;
drop policy room_messages_insert on public.room_messages;
drop policy room_messages_select on public.room_messages;

create policy focusroom_chat_read on public.room_messages
  for select to authenticated using (public.focusroom_chat_is_active_member(room_id));
create policy focusroom_chat_insert on public.room_messages
  for insert to authenticated with check (
    public.focusroom_chat_is_active_member(room_id)
    and sender_id = (select auth.uid())
    and type = 'text'
    and file_url is null
    and char_length(content) between 1 and 2000
    and btrim(content) <> ''
  );

-- Preserve the view definition, owner and security_invoker option. Existing triggers
-- stay installed. Verify trigger execution roles and sequence grants on staging.
revoke all privileges on public.room_messages, public.room_messages_with_sender from public, anon, authenticated;
grant select on public.room_messages, public.room_messages_with_sender to authenticated;
grant insert (room_id, sender_id, type, content) on public.room_messages to authenticated;

-- Validate effective grants, including inherited grants and explicit column ACLs.
do $$
begin
  if pg_catalog.has_any_column_privilege('anon', 'public.room_messages', 'SELECT,INSERT,UPDATE,REFERENCES')
    or pg_catalog.has_any_column_privilege('anon', 'public.room_messages_with_sender', 'SELECT')
    or pg_catalog.has_table_privilege('anon','public.room_messages','DELETE,TRUNCATE,TRIGGER')
    or pg_catalog.has_table_privilege('authenticated','public.room_messages','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
    or pg_catalog.has_any_column_privilege('authenticated','public.room_messages','UPDATE,REFERENCES') then
    raise exception 'Unexpected effective room chat privileges remain';
  end if;
end;
$$;
commit;
