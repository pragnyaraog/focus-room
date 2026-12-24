-- Local read-only verification. Pass -v phase3_postflight=1 after application.
\if :{?phase3_postflight}
\else
\set phase3_postflight 0
\endif
begin read only;
select set_config('focusroom.audit_after', :'phase3_postflight', true) is not null as mode_loaded;
select set_config('focusroom.audit_signatures', array[
  'get_my_focusroom_profile()',
  'get_global_active_session_count()',
  'check_and_unlock_achievements(uuid)',
  'record_daily_activity(uuid)',
  'leave_focusroom(uuid)',
  'manage_focusroom(uuid,text,integer,uuid,public.member_role)',
  'get_focusroom_invite_code(uuid)',
  'focusroom_public_room_counts(uuid[])',
  'send_focusroom_match_message(uuid,text,boolean)',
  'respond_focusroom_match(uuid,boolean)',
  'read_focusroom_match(uuid)',
  'edit_shared_focusroom_note(uuid,text,text)',
  'finish_focusroom_session(uuid)',
  'respond_focusroom_follow(uuid,boolean)'
]::text, true) is not null as contract_loaded;
do $$
declare
  signature text;
  entry oid;
  impl oid;
begin
  if current_user <> 'postgres' or not has_schema_privilege(current_user, 'auth', 'USAGE')
    or not has_column_privilege(current_user, 'auth.mfa_factors', 'user_id', 'SELECT')
    or not has_column_privilege(current_user, 'auth.mfa_factors', 'status', 'SELECT')
    or not exists (select from pg_roles where rolname = current_user and (rolbypassrls or rolsuper))
    or to_regprocedure('auth.uid()') is null or to_regprocedure('auth.jwt()') is null then
    raise exception 'Application owner cannot evaluate managed Auth factor state';
  end if;
  if to_regnamespace('focusroom_security') is null
    or has_schema_privilege('authenticated','focusroom_security','USAGE')
    or has_schema_privilege('anon','focusroom_security','USAGE') then
    raise exception 'Expected private Phase 2 schema';
  end if;
  foreach signature in array current_setting('focusroom.audit_signatures')::text[] loop
    entry := to_regprocedure('public.' || signature);
    if entry is null or not has_function_privilege('authenticated',entry,'EXECUTE')
      or has_function_privilege('anon',entry,'EXECUTE')
      or not exists (select from pg_proc where oid = entry and prosecdef
        and pg_get_userbyid(proowner) = current_user) then
      raise exception 'Missing or unexpected public RPC contract: %', signature;
    end if;
    impl := to_regprocedure('focusroom_security.' || signature);
    if current_setting('focusroom.audit_after') = '1' then
      if impl is null or has_function_privilege('authenticated',impl,'EXECUTE')
        or has_function_privilege('anon',impl,'EXECUTE')
        or has_function_privilege('service_role',impl,'EXECUTE')
        or not exists (
          select from pg_proc a cross join pg_proc b
          where a.oid = entry and b.oid = impl and a.prorettype = b.prorettype
            and a.proretset = b.proretset and a.pronargdefaults = b.pronargdefaults
            and a.proargnames is not distinct from b.proargnames
            and a.proargmodes is not distinct from b.proargmodes
            and a.proallargtypes is not distinct from b.proallargtypes
        ) then raise exception 'Private implementation contract mismatch: %', signature; end if;
    elsif impl is not null then
      raise exception 'Phase 3 private implementation already exists: %', signature;
    end if;
  end loop;
  if current_setting('focusroom.audit_after') = '1' then
    if not exists (
      select from pg_proc where oid = to_regprocedure('public.focusroom_aal_allowed()')
        and prosecdef and pg_get_userbyid(proowner) = current_user
        and has_function_privilege('authenticated',oid,'EXECUTE')
        and not has_function_privilege('anon',oid,'EXECUTE')
    ) or not exists (
      select from pg_policies where schemaname = 'storage' and tablename = 'objects'
        and policyname = 'focusroom_mfa_storage' and permissive = 'RESTRICTIVE'
    ) or (select count(*) from pg_policies where schemaname = 'public'
          and policyname = 'focusroom_mfa_gate' and permissive = 'RESTRICTIVE') <> 30 then
      raise exception 'Missing required AAL policies or privilege gate';
    end if;
  end if;
end $$;
rollback;
