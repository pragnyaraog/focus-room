begin;

insert into focusroom_security.quota_policy
  (operation, minute_requests, daily_units, requires_global_cap, global_daily_units)
values ('flashcard_generation', 2, 10, true, null);

create table focusroom_security.flashcard_decks (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  title text not null check (char_length(title) between 1 and 100),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  style text not null check (style in ('definition','conceptual','mixed')),
  card_count integer not null check (card_count in (5,10,15,20)),
  document_ids uuid[] not null check (cardinality(document_ids) between 1 and 3),
  cards jsonb not null check (jsonb_typeof(cards) = 'array' and jsonb_array_length(cards) = card_count),
  sources jsonb not null check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) between 3 and 16),
  created_at timestamptz not null default now(),
  unique (actor, request_id)
);
create index flashcard_decks_owner_recent on focusroom_security.flashcard_decks(actor, created_at desc, id);
create table focusroom_security.flashcard_claims (
  actor uuid primary key references auth.users(id) on delete cascade,
  request_id uuid not null, token uuid not null, expires_at timestamptz not null
);
create table focusroom_security.flashcard_state (
  deck_id uuid not null references focusroom_security.flashcard_decks(id) on delete cascade,
  card integer not null check (card between 1 and 20),
  revision integer not null default 0 check (revision >= 0),
  days integer not null default 0 check (days between 0 and 180),
  lapses integer not null default 0 check (lapses >= 0),
  due_at timestamptz,
  primary key (deck_id, card),
  check ((revision = 0 and due_at is null) or (revision > 0 and due_at is not null))
);
create index flashcard_due on focusroom_security.flashcard_state(deck_id, due_at, card);
create table focusroom_security.flashcard_reviews (
  actor uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null,
  deck_id uuid not null,
  card integer not null,
  session_id uuid not null,
  rating text not null check (rating in ('again','hard','good','easy')),
  revision integer not null,
  reviewed_at timestamptz not null,
  days integer not null,
  lapses integer not null,
  due_at timestamptz not null,
  primary key (actor, event_id),
  unique (deck_id, session_id, card),
  foreign key (deck_id, card) references focusroom_security.flashcard_state(deck_id, card) on delete cascade
);
create index flashcard_reviews_recent on focusroom_security.flashcard_reviews(deck_id, reviewed_at desc);
alter table focusroom_security.flashcard_decks enable row level security;
alter table focusroom_security.flashcard_claims enable row level security;
alter table focusroom_security.flashcard_state enable row level security;
alter table focusroom_security.flashcard_reviews enable row level security;
revoke all on focusroom_security.flashcard_decks, focusroom_security.flashcard_claims,
  focusroom_security.flashcard_state, focusroom_security.flashcard_reviews from public, anon, authenticated, service_role;

create function public.claim_focusroom_flashcards(p_actor uuid, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ready uuid;
  claimed uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 51801));
  select id into ready from focusroom_security.flashcard_decks where actor = p_actor and request_id = p_request;
  if found then return jsonb_build_object('deckId', ready); end if;
  insert into focusroom_security.flashcard_claims as current_claim(actor, request_id, token, expires_at)
    values (p_actor, p_request, gen_random_uuid(), clock_timestamp() + interval '75 seconds')
  on conflict (actor) do update set request_id = excluded.request_id, token = excluded.token, expires_at = excluded.expires_at
    where current_claim.expires_at <= clock_timestamp()
  returning token into claimed;
  return jsonb_build_object('claim', claimed);
end;
$$;

create function public.release_focusroom_flashcards(p_actor uuid, p_claim uuid)
returns void language sql security definer set search_path = '' as $$
  delete from focusroom_security.flashcard_claims where actor = p_actor and token = p_claim;
$$;

create function public.publish_focusroom_flashcards(
  p_actor uuid, p_aal text, p_request uuid, p_claim uuid, p_title text, p_difficulty text, p_style text,
  p_count integer, p_documents uuid[], p_cards jsonb, p_sources jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  published_deck_id uuid;
  item jsonb;
  src record;
  chunk uuid;
  definition_count integer := 0;
  complete jsonb := '[]'::jsonb;
begin
  if p_actor is null or not coalesce(p_aal = 'aal2' or (p_aal = 'aal1' and not exists (
    select 1 from auth.mfa_factors where user_id = p_actor and status = 'verified'
  )), false) then raise insufficient_privilege; end if;
  perform 1 from focusroom_security.flashcard_claims
    where actor = p_actor and request_id = p_request and token = p_claim and expires_at > clock_timestamp() for update;
  if not found or not coalesce(focusroom_security.quiz_sources_live(p_actor, p_documents, p_sources, true), false)
    then raise insufficient_privilege; end if;
  if p_count is null or p_count not in (5,10,15,20) or jsonb_typeof(p_cards) is distinct from 'array'
    or jsonb_array_length(p_cards) <> p_count then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_cards) with ordinality as e(value, ord) order by ord loop
    if item->>'type' is null or item->>'type' not in ('definition','conceptual')
      or (p_style <> 'mixed' and item->>'type' <> p_style)
      or nullif(btrim(item->>'front'), '') is null or char_length(item->>'front') > 180
      or nullif(btrim(item->>'back'), '') is null or char_length(item->>'back') > 420
      or nullif(btrim(item->>'excerpt'), '') is null or char_length(item->>'excerpt') > 360
      or lower(btrim(item->>'front')) = lower(btrim(item->>'back')) then raise invalid_parameter_value; end if;
    chunk := (item->>'chunk_id')::uuid;
    if not exists (select 1 from jsonb_array_elements(p_sources) e where e->>'chunk_id' = chunk::text)
      or (select count(*) from jsonb_array_elements(complete) c where c->>'chunk_id' = chunk::text) >= 2
      or exists (select 1 from jsonb_array_elements(complete) c where lower(c->>'front') = lower(item->>'front'))
      then raise invalid_parameter_value; end if;
    select * into src from focusroom_security.doubt_live_source(p_actor, null, p_documents, chunk);
    if not found or strpos(src.content, item->>'excerpt') = 0 then raise invalid_parameter_value; end if;
    if item->>'type' = 'definition' then definition_count := definition_count + 1; end if;
    complete := complete || jsonb_build_array(jsonb_build_object('front', item->>'front', 'back', item->>'back',
      'type', item->>'type', 'excerpt', item->>'excerpt', 'chunk_id', chunk,
      'source_start', src.source_start + strpos(src.content, item->>'excerpt') - 1));
  end loop;
  if p_style = 'mixed' and definition_count <> (p_count+1)/2 then raise invalid_parameter_value; end if;
  insert into focusroom_security.flashcard_decks(actor, request_id, title, difficulty, style, card_count,
    document_ids, cards, sources)
    values (p_actor, p_request, p_title, p_difficulty, p_style, p_count, p_documents, complete, p_sources)
    returning id into published_deck_id;
  insert into focusroom_security.flashcard_state(deck_id, card)
    select published_deck_id, ordinal from generate_series(1,p_count) as ordinal;
  delete from focusroom_security.flashcard_claims where actor = p_actor and token = p_claim;
  return published_deck_id;
end;
$$;

create function focusroom_security.flashcard_schedule(
  p_days integer, p_lapses integer, p_rating text, p_now timestamptz
) returns table(days integer, lapses integer, due_at timestamptz)
language sql immutable set search_path = '' as $$
  with next as (
    select case when p_rating = 'again' then 0
      when p_days = 0 then case p_rating when 'hard' then 1 when 'good' then 3 when 'easy' then 7 end
      else least(180, greatest(1, round(p_days * case p_rating
        when 'hard' then 1.2 when 'good' then 2 when 'easy' then 3 end)::integer)) end as days
  )
  select next.days, p_lapses + (p_rating = 'again')::integer,
    p_now + case when p_rating = 'again' then interval '10 minutes'
                 else next.days * interval '24 hours' end
  from next;
$$;

create function focusroom_security.flashcard_progress(p_deck uuid, p_now timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'reviewed', count(*) filter (where revision > 0),
    'newCount', count(*) filter (where revision = 0),
    'due', count(*) filter (where revision > 0 and due_at <= p_now),
    'later', count(*) filter (where due_at > p_now),
    'nextReview', min(due_at) filter (where due_at > p_now),
    'lastReview', (select max(reviewed_at) from focusroom_security.flashcard_reviews where deck_id = p_deck))
  from focusroom_security.flashcard_state where deck_id = p_deck;
$$;

create function focusroom_security.flashcard_ratings(p_deck uuid, p_session uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('total', count(*),
    'again', count(*) filter (where rating = 'again'), 'hard', count(*) filter (where rating = 'hard'),
    'good', count(*) filter (where rating = 'good'), 'easy', count(*) filter (where rating = 'easy'))
  from focusroom_security.flashcard_reviews where deck_id = p_deck
    and (p_session is null or session_id = p_session);
$$;

create function focusroom_security.flashcard_queue(p_deck uuid, p_now timestamptz, p_practice boolean)
returns table(card integer, revision integer, queue_position bigint) language sql stable set search_path = '' as $$
  select s.card, s.revision, row_number() over (order by s.due_at nulls last, s.card) as queue_position
  from focusroom_security.flashcard_state s where s.deck_id = p_deck
    and (p_practice or s.due_at is null or s.due_at <= p_now)
  order by s.due_at nulls last, s.card limit 20;
$$;
revoke all on function focusroom_security.flashcard_schedule(integer,integer,text,timestamptz),
  focusroom_security.flashcard_progress(uuid,timestamptz), focusroom_security.flashcard_ratings(uuid,uuid),
  focusroom_security.flashcard_queue(uuid,timestamptz,boolean) from public, anon, authenticated, service_role;

create function public.focusroom_flashcard_workspace(
  p_action text, p_deck uuid default null, p_card integer default null, p_event uuid default null,
  p_revision integer default null, p_rating text default null, p_session uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  deck focusroom_security.flashcard_decks%rowtype;
  state focusroom_security.flashcard_state%rowtype;
  review focusroom_security.flashcard_reviews%rowtype;
  instant timestamptz := clock_timestamp();
  output jsonb := '[]'::jsonb;
  metadata jsonb;
  selected jsonb;
  src record;
  schedule record;
begin
  if not coalesce(public.focusroom_aal_allowed(), false) then
    return jsonb_build_object('status', 'unavailable');
  end if;
  if p_action = 'library' then
    for deck in select d.* from focusroom_security.flashcard_decks d where d.actor = actor_id
      order by d.created_at desc, d.id limit 30 loop
      if focusroom_security.quiz_sources_live(actor_id, deck.document_ids, deck.sources, false) then
        output := output || jsonb_build_array(jsonb_build_object('id', deck.id, 'title', deck.title,
          'count', deck.card_count, 'createdAt', deck.created_at) ||
          focusroom_security.flashcard_progress(deck.id, instant));
      else
        output := output || jsonb_build_array(jsonb_build_object('id', deck.id, 'unavailable', true));
      end if;
    end loop;
    return jsonb_build_object('status', 'ok', 'decks', output);
  end if;
  select d.* into deck from focusroom_security.flashcard_decks d where d.id = p_deck and d.actor = actor_id;
  if not found or not coalesce(focusroom_security.quiz_sources_live(actor_id, deck.document_ids, deck.sources, true), false)
    then return jsonb_build_object('status', 'unavailable'); end if;
  metadata := jsonb_build_object('id', deck.id, 'title', deck.title, 'count', deck.card_count,
    'difficulty', deck.difficulty, 'style', deck.style);
  if p_action in ('open','queue','practice','summary') then
    if p_action in ('queue','practice') then
      select coalesce(jsonb_agg(jsonb_build_object('id', q.card, 'revision', q.revision,
        'front', deck.cards->(q.card-1)->>'front', 'back', deck.cards->(q.card-1)->>'back') order by q.queue_position), '[]'::jsonb)
        into output from focusroom_security.flashcard_queue(deck.id, instant, p_action = 'practice') q;
    end if;
    return jsonb_build_object('status', 'ok', 'deck', metadata, 'cards', output,
      'progress', focusroom_security.flashcard_progress(deck.id, instant),
      'ratings', focusroom_security.flashcard_ratings(deck.id, case when p_action = 'summary' then p_session end));
  end if;
  if p_card is null or p_card not between 1 and deck.card_count then raise invalid_parameter_value; end if;
  if p_action = 'source' then
    selected := deck.cards->(p_card-1);
    select * into src from focusroom_security.doubt_live_source(actor_id, null, deck.document_ids,
      (selected->>'chunk_id')::uuid);
    if not found then return jsonb_build_object('status','unavailable'); end if;
    return jsonb_build_object('status', 'ok', 'source', jsonb_build_object('title', src.title,
      'page', src.page_number, 'chunkIndex', src.chunk_index, 'excerpt', selected->>'excerpt',
      'sourceStart', (selected->>'source_start')::integer,
      'sourceEnd', (selected->>'source_start')::integer + char_length(selected->>'excerpt')));
  end if;
  if p_action is distinct from 'rate' or p_event is null or p_session is null or p_revision is null
    or p_revision < 0 or p_rating is null or p_rating not in ('again','hard','good','easy') then
    raise invalid_parameter_value;
  end if;

  -- Serialize reuse of one event ID even if its conflicting payload names another card.
  perform pg_advisory_xact_lock(hashtextextended(actor_id::text || p_event::text, 51802));
  select r.* into review from focusroom_security.flashcard_reviews r where r.actor = actor_id and r.event_id = p_event;
  if found then
    if review.deck_id <> p_deck or review.card <> p_card or review.session_id <> p_session
      or review.rating <> p_rating or review.revision - 1 <> p_revision then
      return jsonb_build_object('status','conflict');
    end if;
  else
    select s.* into state from focusroom_security.flashcard_state s
      where s.deck_id = p_deck and s.card = p_card for update;
    instant := clock_timestamp();
    if not found or state.revision <> p_revision or state.due_at > instant
      or exists (select 1 from focusroom_security.flashcard_reviews r
        where r.deck_id = p_deck and r.session_id = p_session and r.card = p_card)
      then return jsonb_build_object('status','stale'); end if;
    select * into schedule from focusroom_security.flashcard_schedule(state.days, state.lapses, p_rating, instant);
    update focusroom_security.flashcard_state s set revision = state.revision + 1,
      days = schedule.days, lapses = schedule.lapses, due_at = schedule.due_at
      where s.deck_id = p_deck and s.card = p_card;
    insert into focusroom_security.flashcard_reviews
      (actor, event_id, deck_id, card, session_id, rating, revision, reviewed_at, days, lapses, due_at)
      values (actor_id, p_event, p_deck, p_card, p_session, p_rating, state.revision + 1, instant,
        schedule.days, schedule.lapses, schedule.due_at) returning * into review;
  end if;
  return jsonb_build_object('status', 'ok', 'review', jsonb_build_object('revision', review.revision, 'days', review.days,
    'lapses', review.lapses, 'dueAt', review.due_at, 'reviewedAt', review.reviewed_at),
    'progress', focusroom_security.flashcard_progress(deck.id, instant),
    'ratings', focusroom_security.flashcard_ratings(deck.id, p_session));
end;
$$;

revoke all on function public.focusroom_flashcard_workspace(text,uuid,integer,uuid,integer,text,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.focusroom_flashcard_workspace(text,uuid,integer,uuid,integer,text,uuid) to authenticated;
revoke all on function public.claim_focusroom_flashcards(uuid,uuid), public.release_focusroom_flashcards(uuid,uuid),
  public.publish_focusroom_flashcards(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_focusroom_flashcards(uuid,uuid), public.release_focusroom_flashcards(uuid,uuid),
  public.publish_focusroom_flashcards(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
