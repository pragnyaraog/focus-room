do $$
begin
  if to_regclass('public.user_followers') is null or to_regclass('public.user_presence') is null
    or to_regclass('public.notifications') is null or to_regclass('public.study_rooms') is null
    or to_regclass('public.room_members') is null then
    raise exception 'The existing Phase 2 social and room schema is required';
  end if;
  if to_regprocedure('public.focusroom_aal_allowed()') is null then
    raise exception 'The validated MFA assurance routine is required';
  end if;
  if to_regprocedure('public.focusroom_friend_directory(text)') is not null then
    raise exception 'Friends forward migration is already present; skip migration';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.user_presence'::regclass) then
    raise exception 'Presence RLS must remain enabled';
  end if;
end $$;
