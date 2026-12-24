begin;

-- A checkmark is self-reported. It cannot change scores, review intervals or activity.
create table focusroom_security.revision_completions (
  actor uuid not null references auth.users(id) on delete cascade,
  plan_day date not null,
  task_key text not null check (length(task_key) between 1 and 60),
  completed_at timestamptz not null default clock_timestamp(),
  primary key(actor,plan_day,task_key)
);
alter table focusroom_security.revision_completions enable row level security;
revoke all on focusroom_security.revision_completions from public,anon,authenticated,service_role;

create function public.focusroom_daily_revision(p_key text default null,p_done boolean default null,p_day date default null)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  uid_value uuid := auth.uid();
  instant timestamptz := statement_timestamp();
  today date := instant::date;
  item record;
  evidence jsonb;
  topics jsonb;
  cards jsonb;
  resources jsonb := '[]'::jsonb;
  activity jsonb;
  checked jsonb;
  denied jsonb := jsonb_build_object('status','unavailable');
begin
  if uid_value is null or not coalesce(public.focusroom_aal_allowed(),false) then return denied; end if;
  if p_key is not null then
    if p_day is distinct from today or p_done is null or length(p_key)>60 then return denied; end if;
    perform pg_advisory_xact_lock(hashtextextended(uid_value::text,51805));
  elsif p_day is not null or p_done is not null then return denied; end if;

  -- Exclude incomplete attempts. Group answers by their actual source, never expose answer keys.
  for item in
    select q.*,last_score.completed_at,last_score.answers,last_score.correct,last_score.incorrect,last_score.unanswered
    from focusroom_security.quizzes q
    left join lateral (
      select a.* from focusroom_security.quiz_attempts a
      where a.actor=uid_value and a.quiz_id=q.id and a.completed_at<=instant
      order by a.completed_at desc,a.id limit 1
    ) last_score on true
    where q.actor=uid_value
    order by coalesce(last_score.completed_at,q.created_at) desc,q.id limit 30
  loop
    if not coalesce(focusroom_security.quiz_sources_live(uid_value,item.document_ids,item.sources,false),false)
      then continue; end if;
    topics := '[]'::jsonb;
    if item.completed_at is not null then
      select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]'::jsonb) into topics from (
        select d.id,left(d.title,120) as title,
          count(*) filter(where item.answers ? (e.num::text)) as answered,
          count(*) filter(where (item.answers->>(e.num::text))=(e.question->>'correct')) as correct
        from jsonb_array_elements(item.questions) with ordinality as e(question,num)
        join public.document_chunks c on c.id=(e.question->>'chunk_id')::uuid
        join public.documents d on d.id=c.document_id and d.owner_id=uid_value and d.id=any(item.document_ids)
        group by d.id,d.title
      ) t;
    end if;
    resources := resources || jsonb_build_array(jsonb_build_object(
      'key','quiz:'||item.id,'title',item.title,'count',item.question_count,'correct',item.correct,
      'wrong',item.incorrect,'skipped',item.unanswered,'topics',topics,'documents',item.document_ids));
  end loop;

  -- Prioritize decks with scheduled reviews, even if they predate newer decks.
  for item in
    select d.* from focusroom_security.flashcard_decks d where d.actor=uid_value
    order by (select min(s.due_at) from focusroom_security.flashcard_state s
      where s.deck_id=d.id and s.due_at<=instant) nulls last,d.created_at desc,d.id limit 30
  loop
    if not coalesce(focusroom_security.quiz_sources_live(uid_value,item.document_ids,item.sources,false),false)
      then continue; end if;
    select jsonb_build_object('due',count(*) filter(where s.revision>0 and s.due_at<=instant),
      'new',count(*) filter(where s.revision=0),'oldest',min(s.due_at) filter(where s.due_at<=instant),
      'reviewed',count(r.card),'difficult',count(*) filter(where r.rating in ('again','hard')))
      into cards
    from focusroom_security.flashcard_state s
    left join focusroom_security.flashcard_reviews r on r.deck_id=s.deck_id and r.card=s.card
      and r.actor=uid_value and r.revision=s.revision
    where s.deck_id=item.id;
    resources := resources || jsonb_build_array(cards || jsonb_build_object('key','deck:'||item.id,
      'title',item.title,'documents',item.document_ids));
  end loop;

  for item in select n.* from focusroom_security.study_notes n where n.actor=uid_value
      order by n.updated_at desc,n.id limit 20 loop
    if focusroom_security.study_note_sources_live(uid_value,item.document_ids,item.sources,false) then
      resources := resources || jsonb_build_array(jsonb_build_object('key','study:'||item.id,
        'title',item.title,'documents',item.document_ids));
    end if;
  end loop;
  for item in select n.id,n.title,n.subject from public.notes n where n.owner_id=uid_value and n.deleted_at is null
      and (n.room_id is null or public.is_room_member(n.room_id))
      and (nullif(btrim(n.content),'') is not null or n.file_url is not null)
      order by n.is_pinned desc,n.updated_at desc,n.id limit 20 loop
    resources := resources || jsonb_build_array(jsonb_build_object('key','note:'||item.id,
      'title',coalesce(nullif(left(btrim(item.title),120),''),'Untitled note'),'subject',left(item.subject,100)));
  end loop;

  for item in select a.* from focusroom_security.session_summaries a where a.actor=uid_value
      order by a.cutoff desc,a.id limit 10 loop
    evidence := focusroom_security.summary_window(uid_value,item.study_session,item.cutoff,false);
    if evidence is not null and evidence->>'fingerprint'=item.fingerprint
        and evidence->>'membership'=item.membership::text then
      resources := resources || jsonb_build_array(jsonb_build_object('key','summary:'||item.study_session,
        'title',coalesce(nullif(evidence->>'topic',''),evidence->>'name'),'subject',evidence->>'subject',
        'messages',jsonb_array_length(evidence->'messages')));
    end if;
  end loop;

  select jsonb_build_object('sessions',count(*),'days',count(distinct s.ended_at::date),
    'typicalMinutes',round(percentile_cont(0.5) within group(order by s.duration_seconds) / 60.0))
    into activity from public.study_sessions s where s.user_id=uid_value
      and s.ended_at>=today-6 and s.ended_at<=instant and s.duration_seconds between 60 and 14400
      and s.duration_seconds=floor(extract(epoch from s.ended_at-s.started_at));

  if p_key is not null then
    if p_key not in ('start:notes','start:documents','start:recall') and not exists (
      select 1 from jsonb_array_elements(resources) e where e->>'key'=p_key
    ) then return denied; end if;
    if p_done then
      insert into focusroom_security.revision_completions(actor,plan_day,task_key)
        values(uid_value,today,p_key) on conflict do nothing;
    else
      delete from focusroom_security.revision_completions
        where actor=uid_value and plan_day=today and task_key=p_key;
    end if;
  end if;
  select coalesce(jsonb_agg(c.task_key order by c.completed_at,c.task_key),'[]'::jsonb) into checked
    from focusroom_security.revision_completions c
    where c.actor=uid_value and c.plan_day=today and (c.task_key like 'start:%'
      or exists (select 1 from jsonb_array_elements(resources) e where e->>'key'=c.task_key));
  return jsonb_build_object('status','ok','day',today,'resources',resources,'activity',activity,'checked',checked);
end;
$$;
revoke all on function public.focusroom_daily_revision(text,boolean,date) from public,anon,authenticated,service_role;
grant execute on function public.focusroom_daily_revision(text,boolean,date) to authenticated;
notify pgrst,'reload schema';
commit;
