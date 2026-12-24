begin read only;
set local timezone = 'America/New_York';
do $$
declare
  fixture record;
  actual record;
  instant timestamptz := '2026-03-07 12:00:00+00';
  relation text;
  app_role text;
  routine record;
begin
  foreach relation in array array['flashcard_decks','flashcard_claims','flashcard_state','flashcard_reviews'] loop
    if not (select relrowsecurity from pg_class where oid = ('focusroom_security.' || relation)::regclass)
      then raise exception 'Flashcard table lacks RLS'; end if;
    foreach app_role in array array['anon','authenticated','service_role'] loop
      if has_table_privilege(app_role, 'focusroom_security.' || relation, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        then raise exception 'Direct app access to flashcard table'; end if;
    end loop;
  end loop;
  for routine in select * from (values
    ('public.focusroom_flashcard_workspace(text,uuid,integer,uuid,integer,text,uuid)', 'authenticated', 'jsonb'),
    ('public.claim_focusroom_flashcards(uuid,uuid)', 'service_role', 'jsonb'),
    ('public.release_focusroom_flashcards(uuid,uuid)', 'service_role', 'void'),
    ('public.publish_focusroom_flashcards(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb)', 'service_role', 'uuid'),
    ('focusroom_security.flashcard_schedule(integer,integer,text,timestamptz)', null, 'record'),
    ('focusroom_security.flashcard_progress(uuid,timestamptz)', null, 'jsonb'),
    ('focusroom_security.flashcard_ratings(uuid,uuid)', null, 'jsonb'),
    ('focusroom_security.flashcard_queue(uuid,timestamptz,boolean)', null, 'record')
  ) as expected(signature, grantee, result_type) loop
    if not exists (
      select 1 from pg_catalog.pg_proc p where p.oid = routine.signature::regprocedure
        and p.prorettype = routine.result_type::regtype
        and p.prosecdef = (routine.grantee is not null)
        and p.proconfig @> array['search_path=""']
    ) then raise exception 'Unexpected function configuration for %', routine.signature; end if;
    foreach app_role in array array['anon','authenticated','service_role'] loop
      if has_function_privilege(app_role, routine.signature, 'EXECUTE')
          is distinct from coalesce(app_role = routine.grantee, false)
        then raise exception 'Unexpected execute privilege for % on %', app_role, routine.signature; end if;
    end loop;
  end loop;
  perform q.card, q.revision, q.queue_position
    from focusroom_security.flashcard_queue(null::uuid, instant, false) q;
  if not exists (select 1 from focusroom_security.quota_policy where operation = 'flashcard_generation')
    then raise exception 'Flashcard quota policy missing'; end if;

  for fixture in select * from (values
    (0,0,'again',0,1,600), (0,1,'again',0,2,600), (5,2,'again',0,3,600),
    (0,0,'hard',1,0,86400), (0,2,'good',3,2,259200), (0,0,'easy',7,0,604800),
    (3,1,'hard',4,1,345600), (5,0,'good',10,0,864000), (7,0,'easy',21,0,1814400),
    (179,0,'easy',180,0,15552000)
  ) as cases(old_days, old_lapses, rating, days, lapses, seconds) loop
    select * into actual from focusroom_security.flashcard_schedule(
      fixture.old_days, fixture.old_lapses, fixture.rating, instant);
    if row(actual.days, actual.lapses, extract(epoch from actual.due_at - instant))
         is distinct from row(fixture.days, fixture.lapses, fixture.seconds::numeric)
      then raise exception 'Flashcard scheduler fixture failed'; end if;
  end loop;
end $$;
commit;
