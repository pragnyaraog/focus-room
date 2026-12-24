begin;

-- CPU admission is independent of the provider ledger. A failed parser consumes
-- an extraction attempt, never a paid embedding reservation.
create table focusroom_security.extraction_window (
  actor uuid primary key references auth.users(id) on delete cascade,
  minute_start timestamptz not null, day_start date not null,
  requests integer not null check(requests>0), attempts integer not null check(attempts>0)
);
alter table focusroom_security.extraction_window enable row level security;
revoke all on focusroom_security.extraction_window from public,anon,authenticated,service_role;

create function public.focusroom_check_ingestion(p_object uuid,p_token uuid,p_admit boolean)
returns boolean language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  actor_id uuid := auth.uid();
  minute_at timestamptz := date_trunc('minute',statement_timestamp());
  today date := statement_timestamp()::date;
  per_minute integer;
  per_day integer;
begin
  if actor_id is null or p_admit is null or not coalesce(public.focusroom_aal_allowed(),false) then return false; end if;
  if not exists (
    select from focusroom_security.document_ingestion j
    join storage.objects o on o.id=j.object_id and o.version=j.object_version and o.name=j.object_key
    where j.actor=actor_id and j.object_id=p_object and j.token=p_token and j.status='processing'
      and j.lease_until>clock_timestamp() and (j.room is null or exists (
        select from public.room_members m join public.study_rooms r on r.id=m.room_id
        where m.room_id=j.room and m.user_id=actor_id and r.status='active'
      ))
      and o.owner_id=actor_id::text and o.bucket_id='documents' and o.metadata->>'mimetype'=j.mime
      and o.archived_at is null and not o.is_delete_marker
  ) then return false; end if;
  if not p_admit then return true; end if;

  select p.minute_requests,p.daily_units into per_minute,per_day
    from focusroom_security.quota_policy p where p.operation='document';
  if not found then return false; end if;
  insert into focusroom_security.extraction_window as w(actor,minute_start,day_start,requests,attempts)
    values(actor_id,minute_at,today,1,1)
  on conflict(actor) do update set minute_start=excluded.minute_start,day_start=excluded.day_start,
    requests=case when w.minute_start<minute_at then 1 else w.requests+1 end,
    attempts=case when w.day_start<today then 1 else w.attempts+1 end
  where w.minute_start<=minute_at and w.day_start<=today
    and (w.minute_start<minute_at or w.requests<per_minute)
    and (w.day_start<today or w.attempts<per_day);
  return found;
end;
$$;
revoke all on function public.focusroom_check_ingestion(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.focusroom_check_ingestion(uuid,uuid,boolean) to authenticated;

-- Cover the actual sort/filter keys in the daily revision and library queries.
create index quiz_attempts_latest_complete on focusroom_security.quiz_attempts
  (actor,quiz_id,completed_at desc,id) where completed_at is not null;
create index flashcard_reviews_card_revision on focusroom_security.flashcard_reviews
  (deck_id,card,revision) include (actor,rating);
create index session_summaries_actor_cutoff on focusroom_security.session_summaries(actor,cutoff desc,id);
create index study_sessions_actor_finished on public.study_sessions(user_id,ended_at desc)
  where ended_at is not null;
notify pgrst,'reload schema';
commit;
