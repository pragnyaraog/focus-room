begin read only;
do $$
begin
  if not exists (select from pg_trigger where tgrelid = 'public.doubt_messages'::regclass
      and tgname = 'doubt_tutoring_context' and tgenabled <> 'D')
    or not exists (select from pg_constraint where conrelid = 'public.doubt_messages'::regclass
      and conname = 'doubt_tutoring_context' and convalidated)
    or has_function_privilege('authenticated','focusroom_security.stamp_doubt_tutoring_context()','EXECUTE')
    or has_function_privilege('anon','focusroom_security.stamp_doubt_tutoring_context()','EXECUTE')
    or has_table_privilege('authenticated','public.doubt_messages','UPDATE') then
    raise exception 'Unexpected tutoring provenance or message grants';
  end if;
end $$;
commit;
