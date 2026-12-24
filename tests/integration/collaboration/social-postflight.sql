do $$
declare
  user_presence_rel regclass := 'public.user_presence'::regclass;
begin
  if to_regprocedure('public.focusroom_friend_directory(text)') is null
    or to_regprocedure('public.focusroom_set_presence(boolean,uuid)') is null
    or to_regprocedure('public.focusroom_member_room_counts(uuid[])') is null
    or to_regprocedure('public.focusroom_invite_friend(uuid,uuid)') is null then
    raise exception 'Friends, presence or room invitation RPC is missing';
  end if;
  if not (select relrowsecurity from pg_class where oid=user_presence_rel) then
    raise exception 'Presence RLS is disabled';
  end if;
  if not has_function_privilege('authenticated','public.focusroom_friend_directory(text)','EXECUTE')
    or has_function_privilege('anon','public.focusroom_friend_directory(text)','EXECUTE') then
    raise exception 'Friend directory function grants are unsafe';
  end if;
  if not has_function_privilege('authenticated','public.focusroom_set_presence(boolean,uuid)','EXECUTE')
    or has_function_privilege('anon','public.focusroom_set_presence(boolean,uuid)','EXECUTE') then
    raise exception 'Presence function grants are unsafe';
  end if;
  if not has_function_privilege('authenticated','public.focusroom_member_room_counts(uuid[])','EXECUTE')
    or has_function_privilege('anon','public.focusroom_member_room_counts(uuid[])','EXECUTE') then
    raise exception 'Member room count function grants are unsafe';
  end if;
  if not has_function_privilege('authenticated','public.focusroom_invite_friend(uuid,uuid)','EXECUTE')
    or has_function_privilege('anon','public.focusroom_invite_friend(uuid,uuid)','EXECUTE') then
    raise exception 'Invitation function grants are unsafe';
  end if;
  if not exists (select from pg_policy where polrelid=user_presence_rel and polname='focusroom_presence_select_friends')
    then
    raise exception 'Presence friendship isolation policies are missing';
  end if;
  if has_table_privilege('authenticated',user_presence_rel,'INSERT')
    or has_table_privilege('authenticated',user_presence_rel,'UPDATE') then
    raise exception 'Presence writes must go through the expiring authenticated RPC';
  end if;
  if not exists (select from pg_publication_tables where pubname='supabase_realtime'
    and schemaname='public' and tablename='user_presence') then
    raise exception 'Presence is not published to Supabase Realtime';
  end if;
  if not (select prosecdef from pg_proc where oid='public.admit_focusroom_member(uuid,uuid,text)'::regprocedure)
    or position('join_room' in pg_get_functiondef('public.admit_focusroom_member(uuid,uuid,text)'::regprocedure)) = 0 then
    raise exception 'Room admission does not retain private friend invitation checks';
  end if;
end $$;
