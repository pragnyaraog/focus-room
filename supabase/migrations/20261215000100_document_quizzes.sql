begin;

-- Fail closed until an operator approves a per-operation global cap.
insert into focusroom_security.quota_policy
values ('quiz_generation', 2, 12, true, null);

create table focusroom_security.quizzes (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  title text not null check (char_length(title) between 1 and 100),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  format text not null check (format in ('mcq','true_false','mixed')),
  question_count integer not null check (question_count in (5,10,15)),
  document_ids uuid[] not null check (cardinality(document_ids) between 1 and 3),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) = question_count),
  sources jsonb not null check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) between 3 and 16),
  created_at timestamptz not null default now(),
  unique (actor, request_id)
);
create index quizzes_actor_recent on focusroom_security.quizzes(actor, created_at desc, id);
create table focusroom_security.quiz_claims (
  actor uuid primary key references auth.users(id) on delete cascade,
  request_id uuid not null,
  token uuid not null,
  expires_at timestamptz not null
);
create table focusroom_security.quiz_attempts (
  id uuid primary key,
  quiz_id uuid not null references focusroom_security.quizzes(id) on delete cascade,
  actor uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  answers jsonb,
  correct integer,
  incorrect integer,
  unanswered integer,
  check ((completed_at is null and answers is null and correct is null and incorrect is null and unanswered is null)
    or (completed_at is not null and answers is not null and correct is not null and incorrect is not null and unanswered is not null))
);
create index quiz_attempts_recent on focusroom_security.quiz_attempts(quiz_id, started_at desc, id);
alter table focusroom_security.quizzes enable row level security;
alter table focusroom_security.quiz_claims enable row level security;
alter table focusroom_security.quiz_attempts enable row level security;
revoke all on focusroom_security.quizzes, focusroom_security.quiz_claims, focusroom_security.quiz_attempts
  from public, anon, authenticated, service_role;

-- Reuse the 5C invoker preflight, then enumerate only the same RLS-visible
-- selected versions. Each published document is capped at 20 chunks by 5B.
create function public.prepare_focusroom_quiz(p_documents uuid[])
returns jsonb language sql stable security invoker set search_path = '' as $$
  with gate as materialized (
    select public.retrieve_focusroom_evidence('selected', null, p_documents) as decision
    where cardinality(p_documents) between 1 and 3
  ), candidates as (
    select d.id as document_id, c.id as chunk_id, d.title as document_title,
      d.source_object_id as object_id, d.source_object_version as object_version,
      c.content, c.page_number, c.chunk_index, c.source_start, c.source_end
    from gate join public.documents d on d.id = any(p_documents)
    join public.document_chunks c on c.document_id = d.id
    where gate.decision->>'status' = 'eligible' and d.owner_id = auth.uid() and d.room_id is null
    order by d.id, c.chunk_index, c.id limit 60
  )
  select jsonb_build_object('status', coalesce((select decision->>'status' from gate), 'scope_unavailable'),
    'items', coalesce((select jsonb_agg(to_jsonb(candidates) order by document_id, chunk_index, chunk_id)
      from candidates), '[]'::jsonb));
$$;

create function public.list_focusroom_quiz_documents()
returns table(id uuid, title text) language sql stable security invoker set search_path = '' as $$
  select d.id, d.title from public.documents d
  where public.focusroom_aal_allowed() and d.owner_id = auth.uid() and d.room_id is null
    and d.content_sha256 is not null and d.ingestion_status = 'ready'
    and public.focusroom_document_source_available(d.id)
    and exists (select 1 from public.document_chunks c where c.document_id = d.id
      group by c.document_id having count(*) = d.expected_chunk_count
        and bool_and(c.embedding is not null and c.source_start is not null))
  order by d.created_at desc, d.id limit 50;
$$;

create function focusroom_security.quiz_sources_live(
  p_actor uuid, p_documents uuid[], p_sources jsonb, p_lock boolean
) returns boolean language plpgsql set search_path = '' as $$
declare
  item jsonb;
  src record;
  chunk uuid;
  seen uuid[] := '{}'::uuid[];
  documents uuid[] := '{}'::uuid[];
begin
  if jsonb_typeof(p_sources) is distinct from 'array' then return false; end if;
  if jsonb_array_length(p_sources) not between 3 and 16 then return false; end if;
  for item in select value from jsonb_array_elements(p_sources) order by value->>'chunk_id' loop
    chunk := (item->>'chunk_id')::uuid;
    if chunk is null or chunk = any(seen) then return false; end if;
    if p_lock then
      perform 1 from public.document_chunks c join public.documents d on d.id = c.document_id
        join storage.objects o on o.id = d.source_object_id where c.id = chunk for share of c,d,o;
      if not found then return false; end if;
    end if;
    select * into src from focusroom_security.doubt_live_source(p_actor, null, p_documents, chunk);
    if not found or src.object_id::text is distinct from item->>'object_id'
      or src.object_version is distinct from item->>'object_version'
      or src.digest is distinct from item->>'digest'
      or src.page_number is distinct from (item->>'page_number')::integer
      or src.chunk_index is distinct from (item->>'chunk_index')::integer
      or src.source_start is distinct from (item->>'source_start')::integer
      or src.source_start + char_length(src.content) is distinct from (item->>'source_end')::integer
      then return false; end if;
    seen := array_append(seen, chunk);
    documents := array_append(documents, src.document_id);
  end loop;
  return cardinality(p_documents) between 1 and 3 and p_documents <@ documents;
end;
$$;
revoke all on function focusroom_security.quiz_sources_live(uuid,uuid[],jsonb,boolean)
  from public, anon, authenticated, service_role;

create function public.claim_focusroom_quiz(p_actor uuid, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ready uuid;
  claimed uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 51701));
  select id into ready from focusroom_security.quizzes where actor = p_actor and request_id = p_request;
  if found then return jsonb_build_object('quizId', ready); end if;
  insert into focusroom_security.quiz_claims as current_claim(actor, request_id, token, expires_at)
    values (p_actor, p_request, gen_random_uuid(), clock_timestamp() + interval '75 seconds')
  on conflict (actor) do update set request_id = excluded.request_id, token = excluded.token, expires_at = excluded.expires_at
    where current_claim.expires_at <= clock_timestamp()
  returning token into claimed;
  return jsonb_build_object('claim', claimed);
end;
$$;

create function public.release_focusroom_quiz(p_actor uuid, p_claim uuid)
returns void language sql security definer set search_path = '' as $$
  delete from focusroom_security.quiz_claims where actor = p_actor and token = p_claim;
$$;

create function public.publish_focusroom_quiz(
  p_actor uuid, p_aal text, p_request uuid, p_claim uuid, p_title text, p_difficulty text, p_format text,
  p_count integer, p_documents uuid[], p_questions jsonb, p_sources jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  quiz_id uuid;
  item jsonb;
  src record;
  chunk uuid;
  option_count integer;
  mcq_count integer := 0;
  complete jsonb := '[]'::jsonb;
begin
  if p_actor is null or not coalesce(p_aal = 'aal2' or (p_aal = 'aal1' and not exists (
    select 1 from auth.mfa_factors where user_id = p_actor and status = 'verified'
  )), false) then raise insufficient_privilege; end if;
  perform 1 from focusroom_security.quiz_claims
    where actor = p_actor and request_id = p_request and token = p_claim and expires_at > clock_timestamp() for update;
  if not found or not coalesce(focusroom_security.quiz_sources_live(p_actor, p_documents, p_sources, true), false)
    then raise insufficient_privilege; end if;
  if p_count is null or p_count not in (5,10,15) or jsonb_typeof(p_questions) is distinct from 'array'
    or jsonb_array_length(p_questions) <> p_count then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_questions) with ordinality as q(value, ord) order by ord loop
    if item->>'type' is null or item->>'type' not in ('mcq','true_false')
      or (p_format <> 'mixed' and item->>'type' <> p_format)
      or nullif(btrim(item->>'text'), '') is null or char_length(item->>'text') > 260
      or nullif(btrim(item->>'explanation'), '') is null or char_length(item->>'explanation') > 440
      or nullif(btrim(item->>'excerpt'), '') is null or char_length(item->>'excerpt') > 360
      or jsonb_typeof(item->'options') is distinct from 'array' then raise invalid_parameter_value; end if;
    option_count := case when item->>'type' = 'mcq' then 4 else 2 end;
    if jsonb_array_length(item->'options') <> option_count
      or (select count(distinct lower(btrim(value))) from jsonb_array_elements_text(item->'options')
        where nullif(btrim(value), '') is not null and char_length(value) <= 140) <> option_count
      or not coalesce(strpos(left('ABCD', option_count), item->>'correct') > 0
        and char_length(item->>'correct') = 1, false)
      or (option_count = 2 and item->'options' <> '["True","False"]'::jsonb)
      then raise invalid_parameter_value; end if;
    chunk := (item->>'chunk_id')::uuid;
    if not exists (select 1 from jsonb_array_elements(p_sources) e where e->>'chunk_id' = chunk::text)
      or (select count(*) from jsonb_array_elements(complete) q where q->>'chunk_id' = chunk::text) >= 2
      or exists (select 1 from jsonb_array_elements(complete) q where lower(q->>'text') = lower(item->>'text'))
      then raise invalid_parameter_value; end if;
    select * into src from focusroom_security.doubt_live_source(p_actor, null, p_documents, chunk);
    if not found or strpos(src.content, item->>'excerpt') = 0 then raise invalid_parameter_value; end if;
    if option_count = 4 then mcq_count := mcq_count + 1; end if;
    complete := complete || jsonb_build_array(jsonb_build_object(
      'text', item->>'text', 'type', item->>'type', 'options', item->'options', 'correct', item->>'correct',
      'explanation', item->>'explanation', 'excerpt', item->>'excerpt', 'chunk_id', chunk,
      'source_start', src.source_start + strpos(src.content, item->>'excerpt') - 1,
      'source_end', src.source_start + strpos(src.content, item->>'excerpt') - 1 + char_length(item->>'excerpt')));
  end loop;
  if p_format = 'mixed' and mcq_count <> (p_count+1)/2 then raise invalid_parameter_value; end if;
  insert into focusroom_security.quizzes(actor, request_id, title, difficulty, format, question_count,
    document_ids, questions, sources)
    values (p_actor, p_request, p_title, p_difficulty, p_format, p_count, p_documents, complete, p_sources)
    returning id into quiz_id;
  delete from focusroom_security.quiz_claims where actor = p_actor and token = p_claim;
  return quiz_id;
end;
$$;

create function public.focusroom_quiz_workspace(
  p_action text, p_quiz uuid default null, p_attempt uuid default null, p_answers jsonb default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  quiz focusroom_security.quizzes%rowtype;
  attempt focusroom_security.quiz_attempts%rowtype;
  summary jsonb;
  output jsonb := '[]'::jsonb;
  selections jsonb := '{}'::jsonb;
  item jsonb;
  question jsonb;
  n integer;
  option_id text;
  picked text;
  right_count integer := 0;
  wrong_count integer := 0;
  blank_count integer := 0;
  src record;
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    return jsonb_build_object('status', 'unavailable');
  end if;
  if p_action = 'library' then
    for quiz in select q.* from focusroom_security.quizzes q where q.actor = actor_id
      order by q.created_at desc,q.id limit 30 loop
      if focusroom_security.quiz_sources_live(actor_id, quiz.document_ids, quiz.sources, false) then
        select jsonb_build_object('id', quiz.id, 'title', quiz.title, 'difficulty', quiz.difficulty,
          'count', quiz.question_count, 'createdAt', quiz.created_at, 'attemptCount',
          (select count(*) from focusroom_security.quiz_attempts a where a.quiz_id = quiz.id and a.actor = actor_id),
          'latestScore', (select round(a.correct * 100.0 / quiz.question_count, 1)
            from focusroom_security.quiz_attempts a where a.quiz_id = quiz.id and a.actor = actor_id
              and a.completed_at is not null order by a.completed_at desc,a.id limit 1))
          into summary;
        output := output || jsonb_build_array(summary);
      else
        output := output || jsonb_build_array(jsonb_build_object('id', quiz.id, 'unavailable', true));
      end if;
    end loop;
    return jsonb_build_object('status', 'ok', 'quizzes', output);
  end if;

  select q.* into quiz from focusroom_security.quizzes q where q.id = p_quiz and q.actor = actor_id;
  if not found or not coalesce(focusroom_security.quiz_sources_live(actor_id, quiz.document_ids, quiz.sources, true), false)
    then return jsonb_build_object('status', 'unavailable'); end if;
  summary := jsonb_build_object('id', quiz.id, 'title', quiz.title, 'difficulty', quiz.difficulty, 'count', quiz.question_count);
  if p_action = 'open' then
    return jsonb_build_object('status', 'ok', 'quiz', summary, 'attempts', (
      select coalesce(jsonb_agg(to_jsonb(history) order by history."startedAt" desc,history.id),'[]'::jsonb)
      from (select a.id, a.started_at as "startedAt", a.completed_at as "completedAt",
          round(a.correct * 100.0 / quiz.question_count, 1) as score
        from focusroom_security.quiz_attempts a where a.quiz_id = quiz.id and a.actor = actor_id
        order by a.started_at desc,a.id limit 20) history));
  end if;
  if p_attempt is null or p_action is null or p_action not in ('start','resume','submit','review') then
    raise invalid_parameter_value;
  end if;
  if p_action = 'start' then
    perform pg_advisory_xact_lock(hashtextextended(quiz.id::text, 51702));
    if not exists (select 1 from focusroom_security.quiz_attempts a where a.id = p_attempt and a.actor = actor_id and a.quiz_id = quiz.id)
      and (select count(*) from focusroom_security.quiz_attempts a where a.quiz_id = quiz.id) >= 1000
      then return jsonb_build_object('status', 'attempt_limit'); end if;
    insert into focusroom_security.quiz_attempts (id, quiz_id, actor) values (p_attempt, quiz.id, actor_id)
      on conflict (id) do nothing;
  end if;
  select a.* into attempt from focusroom_security.quiz_attempts a
    where a.id = p_attempt and a.quiz_id = quiz.id and a.actor = actor_id for update;
  if not found then return jsonb_build_object('status', 'unavailable'); end if;

  if p_action in ('start','resume') and attempt.completed_at is null then
    return jsonb_build_object('status', 'ok', 'quiz', summary, 'attemptId', attempt.id, 'questions', (
      select jsonb_agg(jsonb_build_object('id', ord, 'text', value->>'text',
        'type', value->>'type', 'options', value->'options') order by ord)
      from jsonb_array_elements(quiz.questions) with ordinality as questions(value, ord)
    ));
  end if;

  if attempt.completed_at is null then
    if p_action <> 'submit' then return jsonb_build_object('status', 'unavailable'); end if;
    if jsonb_typeof(p_answers) is distinct from 'array' or jsonb_array_length(p_answers) > quiz.question_count
      then raise invalid_parameter_value; end if;
    for item in select value from jsonb_array_elements(p_answers) loop
      if jsonb_typeof(item->'questionId') is distinct from 'number'
        or coalesce(item->>'questionId','') !~ '^[0-9]{1,2}$'
        or jsonb_typeof(item->'optionId') is distinct from 'string' then raise invalid_parameter_value; end if;
      n := (item->>'questionId')::integer;
      option_id := item->>'optionId';
      if n not between 1 and quiz.question_count or selections ? n::text or
        char_length(option_id) <> 1 or strpos(left('ABCD',jsonb_array_length(quiz.questions->(n-1)->'options')),option_id) = 0 then
        raise invalid_parameter_value;
      end if;
      selections := selections || jsonb_build_object(n::text, option_id);
      if quiz.questions->(n-1)->>'correct' = option_id then right_count := right_count + 1;
      else wrong_count := wrong_count + 1; end if;
    end loop;
    blank_count := quiz.question_count - right_count - wrong_count;
    update focusroom_security.quiz_attempts set answers = selections, correct = right_count,
      incorrect = wrong_count, unanswered = blank_count, completed_at = clock_timestamp()
      where id = attempt.id returning * into attempt;
  end if;
  for n in 1..quiz.question_count loop
    question := quiz.questions->(n-1);
    picked := attempt.answers->>n::text;
    select * into src from focusroom_security.doubt_live_source(actor_id, null, quiz.document_ids, (question->>'chunk_id')::uuid);
    if not found then raise insufficient_privilege; end if;
    output := output || jsonb_build_array(jsonb_build_object('id', n, 'text', question->>'text',
      'options', question->'options', 'selected', picked, 'correctOption', question->>'correct',
      'explanation', question->>'explanation', 'source', jsonb_build_object('title', src.title,
        'page', src.page_number, 'chunkIndex', src.chunk_index, 'excerpt', question->>'excerpt',
        'sourceStart', (question->>'source_start')::integer, 'sourceEnd', (question->>'source_end')::integer)));
  end loop;
  return jsonb_build_object('status', 'ok', 'quiz', summary, 'attemptId', attempt.id, 'results', output,
    'correct', attempt.correct, 'incorrect', attempt.incorrect, 'unanswered', attempt.unanswered,
    'percentage', round(attempt.correct * 100.0 / quiz.question_count, 1));
end;
$$;

revoke all on function public.list_focusroom_quiz_documents(), public.prepare_focusroom_quiz(uuid[]), public.focusroom_quiz_workspace(text,uuid,uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.list_focusroom_quiz_documents(), public.prepare_focusroom_quiz(uuid[]), public.focusroom_quiz_workspace(text,uuid,uuid,jsonb)
  to authenticated;
revoke all on function public.claim_focusroom_quiz(uuid,uuid), public.release_focusroom_quiz(uuid,uuid),
  public.publish_focusroom_quiz(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_focusroom_quiz(uuid,uuid), public.release_focusroom_quiz(uuid,uuid),
  public.publish_focusroom_quiz(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb) to service_role;
commit;
