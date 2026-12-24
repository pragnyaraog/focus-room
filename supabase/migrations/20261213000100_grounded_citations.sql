begin;

alter table public.doubt_messages
  add column grounding text,
  add column answer_room_id uuid,
  add column answer_revision uuid,
  add column citation_count integer not null default 0,
  add column reply_to_id uuid references public.doubt_messages(id) on delete cascade,
  add constraint doubt_answer_grounding check (
    (grounding is null and citation_count = 0 and reply_to_id is null and answer_room_id is null and answer_revision is null) or (
      grounding is not null and sender = 'ai' and reply_to_id is not null and answer_revision is not null and
      ((grounding in ('document_grounded', 'partially_grounded') and citation_count between 1 and 8)
       or (grounding in ('general_knowledge', 'insufficient_evidence') and citation_count = 0))
    )
  );
create index doubt_message_reply_idx on public.doubt_messages (reply_to_id) where reply_to_id is not null;

-- No document/chunk FK: retain a neutral numbered placeholder after deletion.
-- Only the authorization RPC may return current title or excerpt.
create table focusroom_security.doubt_citations (
  message_id uuid not null references public.doubt_messages(id) on delete cascade,
  position integer not null check (position between 1 and 8),
  document_id uuid not null,
  chunk_id uuid not null,
  object_id uuid not null,
  object_version text not null,
  digest text not null,
  page_number integer,
  chunk_index integer not null,
  source_start integer not null,
  source_end integer not null check (source_end > source_start),
  primary key (message_id, position),
  unique (message_id, chunk_id)
);
alter table focusroom_security.doubt_citations enable row level security;
revoke all on focusroom_security.doubt_citations from public, anon, authenticated, service_role;

create function focusroom_security.check_doubt_citation_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.doubt_messages m
    where m.id = new.id and m.citation_count <> (
      select count(*) from focusroom_security.doubt_citations c where c.message_id = m.id
    )
  ) then raise check_violation; end if;
  return null;
end;
$$;
revoke all on function focusroom_security.check_doubt_citation_count() from public, anon, authenticated, service_role;
create constraint trigger doubt_citations_complete
  after insert or update on public.doubt_messages
  deferrable initially deferred for each row when (new.grounding is not null)
  execute function focusroom_security.check_doubt_citation_count();

-- Private helper. Callers establish the actor, assurance, thread scope and membership.
create function focusroom_security.doubt_live_source(
  p_actor uuid, p_room uuid, p_selected uuid[], p_chunk uuid
) returns table (
  document_id uuid, title text, object_id uuid, object_version text, content text,
  digest text, page_number integer, chunk_index integer, source_start integer
) language sql stable set search_path = '' as $$
  select d.id, d.title, o.id, o.version, c.content,
    encode(sha256(convert_to(c.content, 'UTF8')), 'hex'),
    c.page_number, c.chunk_index, c.source_start
  from public.document_chunks c
  join public.documents d on d.id = c.document_id
  join storage.objects o on o.id = d.source_object_id
  where c.id = p_chunk
    and ((p_room is null and d.room_id is null and d.owner_id = p_actor)
      or (p_room is not null and d.room_id = p_room))
    and (p_selected is null or d.id = any(p_selected))
    and d.ingestion_status = 'ready' and d.embedding_model = 'gemini-embedding-2'
    and d.content_sha256 is not null and d.expected_chunk_count = d.indexed_chunk_count
    and d.expected_chunk_count = (select count(*) from public.document_chunks child
      where child.document_id = d.id and child.embedding is not null and child.source_start is not null)
    and c.embedding is not null and c.source_start is not null
    and o.bucket_id = 'documents' and o.name = d.file_url and o.owner_id = d.owner_id::text
    and o.version = d.source_object_version and o.metadata->>'mimetype' = d.source_mime_type
    and o.archived_at is null and not o.is_delete_marker;
$$;
revoke all on function focusroom_security.doubt_live_source(uuid,uuid,uuid[],uuid)
  from public, anon, authenticated, service_role;

create function public.publish_focusroom_answer(
  p_actor uuid, p_aal text, p_question uuid, p_room uuid, p_sections jsonb, p_evidence jsonb,
  p_replace uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  thread public.doubt_sessions%rowtype;
  question public.doubt_messages%rowtype;
  message public.doubt_messages%rowtype;
  item jsonb;
  src record;
  source_id uuid;
  seen uuid[] := '{}'::uuid[];
  cited uuid[] := '{}'::uuid[];
  refs jsonb := '[]'::jsonb;
  parts text[] := '{}'::text[];
  section_text text;
  part_length integer := 0;
  position_count integer := 0;
  general_count integer := 0;
  quote_start integer;
  classification text;
begin
  if p_actor is null or not coalesce(p_aal = 'aal2' or (p_aal = 'aal1' and not exists (
    select 1 from auth.mfa_factors where user_id = p_actor and status = 'verified'
  )), false) then raise insufficient_privilege; end if;

  select * into question from public.doubt_messages where id = p_question and sender = 'user' for share;
  if not found then raise insufficient_privilege; end if;
  select * into thread from public.doubt_sessions where id = question.session_id and user_id = p_actor for share;
  if not found or thread.room_id is distinct from p_room then raise insufficient_privilege; end if;
  if thread.room_id is not null then
    perform 1 from public.study_rooms where id = thread.room_id and status = 'active' for share;
    if not found then raise insufficient_privilege; end if;
    perform 1 from public.room_members where room_id = thread.room_id and user_id = p_actor for share;
    if not found then raise insufficient_privilege; end if;
  end if;

  if jsonb_typeof(p_sections) is distinct from 'array' or jsonb_typeof(p_evidence) is distinct from 'array' then
    raise invalid_parameter_value;
  end if;
  if jsonb_array_length(p_sections) > 8 or jsonb_array_length(p_evidence) > 10 then
    raise invalid_parameter_value;
  end if;
  for item in select value from jsonb_array_elements(p_evidence) order by value->>'chunk_id' loop
    source_id := (item->>'chunk_id')::uuid;
    if source_id is null or source_id = any(seen) then raise invalid_parameter_value; end if;
    -- Lock the exact provenance rows against deletion/replacement until commit.
    perform 1 from public.document_chunks c
      join public.documents d on d.id = c.document_id
      join storage.objects o on o.id = d.source_object_id
      where c.id = source_id for share of c, d, o;
    if not found then raise insufficient_privilege; end if;
    select * into src from focusroom_security.doubt_live_source(
      p_actor, thread.room_id, question.retrieval_document_ids, source_id
    );
    if not found or src.digest is distinct from item->>'digest' then raise insufficient_privilege; end if;
    seen := array_append(seen, source_id);
  end loop;

  for item in select value from jsonb_array_elements(p_sections) with ordinality as sections(value, ord) order by ord loop
    section_text := item->>'text';
    if section_text is null or btrim(section_text) = '' or char_length(section_text) > 1200
       or strpos(section_text, '[[') > 0 then raise invalid_parameter_value; end if;
    part_length := part_length + char_length(section_text);
    if part_length > 4000 then raise invalid_parameter_value; end if;
    if item->>'kind' = 'document' then
      source_id := (item->>'chunk_id')::uuid;
      if source_id is null or not (source_id = any(seen)) or source_id = any(cited) then
        raise invalid_parameter_value;
      end if;
      select * into src from focusroom_security.doubt_live_source(
        p_actor, thread.room_id, question.retrieval_document_ids, source_id
      );
      if not found then raise insufficient_privilege; end if;
      quote_start := strpos(src.content, section_text);
      if quote_start = 0 then raise invalid_parameter_value; end if;
      position_count := position_count + 1;
      cited := array_append(cited, source_id);
      refs := refs || jsonb_build_array(jsonb_build_object(
        'position', position_count, 'document_id', src.document_id, 'chunk_id', source_id,
        'object_id', src.object_id, 'object_version', src.object_version, 'digest', src.digest,
        'page_number', src.page_number, 'chunk_index', src.chunk_index,
        'source_start', src.source_start + quote_start - 1,
        'source_end', src.source_start + quote_start - 1 + char_length(section_text)
      ));
      parts := array_append(parts, section_text || ' [[' || position_count || ']]');
    elsif item->>'kind' = 'general' and question.retrieval_document_ids is null
          and item->>'chunk_id' is null then
      general_count := general_count + 1;
      parts := array_append(parts, 'General knowledge · ' || section_text);
    else
      raise invalid_parameter_value;
    end if;
  end loop;

  classification := case
    when position_count > 0 and general_count > 0 then 'partially_grounded'
    when position_count > 0 then 'document_grounded'
    when general_count > 0 then 'general_knowledge'
    else 'insufficient_evidence'
  end;
  if classification = 'insufficient_evidence' then
    parts := array['There is not enough evidence to answer this question.'];
  end if;
  if p_replace is null then
    insert into public.doubt_messages
      (session_id, sender, content, retrieval_document_ids, grounding, citation_count, reply_to_id, answer_room_id, answer_revision)
    values (thread.id, 'ai', array_to_string(parts, E'\n\n'), question.retrieval_document_ids,
      classification, position_count, question.id, thread.room_id, gen_random_uuid())
    returning * into message;
  else
    update public.doubt_messages set content = array_to_string(parts, E'\n\n'),
      retrieval_document_ids = question.retrieval_document_ids, grounding = classification,
      citation_count = position_count, answer_revision = gen_random_uuid()
    where id = p_replace and session_id = thread.id and sender = 'ai' and reply_to_id = question.id
      and answer_room_id is not distinct from thread.room_id
    returning * into message;
    if not found then raise insufficient_privilege; end if;
    delete from focusroom_security.doubt_citations where message_id = message.id;
  end if;
  insert into focusroom_security.doubt_citations
    (message_id, position, document_id, chunk_id, object_id, object_version, digest,
      page_number, chunk_index, source_start, source_end)
  select message.id, entry.position, entry.document_id, entry.chunk_id, entry.object_id,
    entry.object_version, entry.digest, entry.page_number, entry.chunk_index, entry.source_start, entry.source_end
  from jsonb_to_recordset(refs) as entry(position integer, document_id uuid, chunk_id uuid, object_id uuid,
    object_version text, digest text, page_number integer, chunk_index integer, source_start integer, source_end integer);
  return to_jsonb(message);
end;
$$;

create function public.read_focusroom_citation(p_message uuid, p_revision uuid, p_position integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object('status', 'available', 'title', left(src.title, 180),
      'pageNumber', src.page_number, 'chunkIndex', src.chunk_index,
      'excerpt', substring(src.content from ref.source_start - src.source_start + 1
        for ref.source_end - ref.source_start))
    from focusroom_security.doubt_citations ref
    join public.doubt_messages m on m.id = ref.message_id and m.sender = 'ai'
    join public.doubt_sessions t on t.id = m.session_id and t.user_id = auth.uid()
    cross join lateral focusroom_security.doubt_live_source(
      auth.uid(), t.room_id, m.retrieval_document_ids, ref.chunk_id
    ) src
    where ref.message_id = p_message and ref.position = p_position and m.answer_revision = p_revision
      and m.answer_room_id is not distinct from t.room_id
      and public.focusroom_aal_allowed()
      and (t.room_id is null or public.is_room_member(t.room_id))
      and public.focusroom_document_source_available(src.document_id)
      and src.document_id = ref.document_id and src.object_id = ref.object_id
      and src.object_version = ref.object_version and src.digest = ref.digest
      and src.page_number is not distinct from ref.page_number and src.chunk_index = ref.chunk_index
      and src.source_start <= ref.source_start and src.source_start + char_length(src.content) >= ref.source_end
  ), jsonb_build_object('status', 'unavailable'));
$$;

revoke all on function public.publish_focusroom_answer(uuid,text,uuid,uuid,jsonb,jsonb,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.publish_focusroom_answer(uuid,text,uuid,uuid,jsonb,jsonb,uuid) to service_role;
revoke all on function public.read_focusroom_citation(uuid,uuid,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.read_focusroom_citation(uuid,uuid,integer) to authenticated;
commit;
