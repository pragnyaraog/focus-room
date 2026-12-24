begin;

alter table public.documents
  add column content_sha256 text check (content_sha256 ~ '^[a-f0-9]{64}$'),
  add column page_count integer check (page_count between 1 and 100),
  add column page_text_lengths integer[],
  add column extracted_characters integer check (extracted_characters between 1 and 20000),
  add column expected_chunk_count integer check (expected_chunk_count between 1 and 20),
  add column indexed_chunk_count integer,
  add constraint documents_complete_index check (
    content_sha256 is null or (
      ingestion_status = 'ready' and page_text_lengths is not null
      and extracted_characters is not null and expected_chunk_count is not null
      and indexed_chunk_count is not null and indexed_chunk_count = expected_chunk_count
      and cardinality(page_text_lengths) = coalesce(page_count, 1)
    )
  );

alter table public.document_chunks
  add column page_number integer check (page_number between 1 and 100),
  add column source_start integer,
  add column source_end integer,
  add constraint document_chunk_source_span check (
    (source_start is null and source_end is null and page_number is null)
    or (source_start is not null and source_end is not null and source_start >= 0
        and source_end > source_start and source_end - source_start = char_length(content))
  );

create table focusroom_security.document_ingestion (
  object_id uuid primary key,
  actor uuid not null references auth.users(id) on delete cascade,
  room uuid,
  object_key text not null,
  object_version text not null,
  mime text not null,
  title text not null,
  token uuid not null,
  status text not null check (status in ('processing', 'failed', 'ready')),
  lease_until timestamptz not null,
  document_id uuid,
  updated_at timestamptz not null default clock_timestamp()
);
alter table focusroom_security.document_ingestion enable row level security;
revoke all on focusroom_security.document_ingestion from public, anon, authenticated, service_role;

create function public.claim_focusroom_ingestion(
  p_actor uuid, p_room uuid, p_title text, p_key text, p_object uuid, p_version text, p_mime text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  job focusroom_security.document_ingestion%rowtype;
begin
  if p_actor is null or p_key !~ ('^' || p_actor::text || '/[a-f0-9-]{36}\.(pdf|txt)$')
     or char_length(p_title) not between 1 and 180 or p_mime not in ('application/pdf', 'text/plain') then
    raise invalid_parameter_value;
  end if;
  -- Do not lock the object here. The publisher locks the job before locking Storage.
  if not exists (
    select 1 from storage.objects o where o.id = p_object and o.bucket_id = 'documents'
      and o.name = p_key and o.owner_id = p_actor::text and o.version = p_version
      and o.metadata->>'mimetype' = p_mime and o.archived_at is null and not o.is_delete_marker
  ) then raise insufficient_privilege; end if;
  if p_room is not null and not exists (
    select 1 from public.room_members m join public.study_rooms r on r.id = m.room_id
    where r.id = p_room and r.status = 'active' and m.user_id = p_actor
  ) then raise insufficient_privilege; end if;

  insert into focusroom_security.document_ingestion
    (object_id, actor, room, object_key, object_version, mime, title, token, status, lease_until)
  values (p_object, p_actor, p_room, p_key, p_version, p_mime, p_title,
    gen_random_uuid(), 'processing', clock_timestamp() + interval '120 seconds')
  on conflict (object_id) do nothing
  returning * into job;
  if found then return jsonb_build_object('status', job.status, 'token', job.token); end if;

  select * into strict job from focusroom_security.document_ingestion where object_id = p_object for update;
  if job.actor <> p_actor or job.room is distinct from p_room or job.object_key <> p_key
     or job.object_version <> p_version or job.mime <> p_mime then raise insufficient_privilege; end if;
  if job.status = 'ready' then
    if not exists (select 1 from public.documents where id = job.document_id and ingestion_status = 'ready') then
      raise insufficient_privilege;
    end if;
    return jsonb_build_object('status', 'ready', 'documentId', job.document_id);
  end if;
  if job.status = 'processing' and job.lease_until > clock_timestamp() then
    return jsonb_build_object('status', 'busy');
  end if;
  update focusroom_security.document_ingestion set token = gen_random_uuid(), status = 'processing',
    lease_until = clock_timestamp() + interval '120 seconds', updated_at = clock_timestamp()
  where object_id = p_object returning * into job;
  return jsonb_build_object('status', job.status, 'token', job.token);
end;
$$;

create function public.fail_focusroom_ingestion(p_actor uuid, p_object uuid, p_token uuid)
returns boolean language sql security definer set search_path = '' as $$
  with changed as (
    update focusroom_security.document_ingestion set status = 'failed', updated_at = clock_timestamp()
    where actor = p_actor and object_id = p_object and token = p_token and status = 'processing'
    returning 1
  ) select exists (select from changed);
$$;

create function public.publish_focusroom_ingestion(
  p_actor uuid, p_object uuid, p_token uuid, p_digest text, p_page_count integer,
  p_lengths integer[], p_chunks jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  job focusroom_security.document_ingestion%rowtype;
  doc uuid;
  item jsonb;
  page integer;
  page_cursor integer := 1;
  boundary integer := 0;
  span_start integer;
  span_end integer;
  excerpt text;
  previous_excerpt text := '';
  total integer;
  chunk_count integer;
begin
  select * into job from focusroom_security.document_ingestion where object_id = p_object for update;
  if not found or job.actor is distinct from p_actor or job.token is distinct from p_token
     or job.status <> 'processing' or job.lease_until <= clock_timestamp() then raise insufficient_privilege; end if;
  if p_digest is null or p_digest !~ '^[a-f0-9]{64}$'
     or (job.mime = 'application/pdf' and (p_page_count is null or p_page_count not between 1 and 100))
     or (job.mime = 'text/plain' and p_page_count is not null)
     or p_lengths is null or array_lower(p_lengths, 1) is distinct from 1
     or array_ndims(p_lengths) is distinct from 1
     or cardinality(p_lengths) <> coalesce(p_page_count, 1)
     or exists (select from unnest(p_lengths) n where n is null or n not between 0 and 20000)
     or jsonb_typeof(p_chunks) is distinct from 'array' then raise invalid_parameter_value; end if;
  select sum(n) into total from unnest(p_lengths) n;
  chunk_count := jsonb_array_length(p_chunks);
  if total not between 1 and 20000 or chunk_count not between 1 and 20 then raise invalid_parameter_value; end if;

  -- Independently verify that the ordered spans cover every declared nonblank page.
  -- The manifest is generated by the trusted extractor, never by the browser.
  for item in select value from jsonb_array_elements(p_chunks) with ordinality as chunks(value, position) order by position loop
    while page_cursor <= cardinality(p_lengths) and boundary = p_lengths[page_cursor] loop
      page_cursor := page_cursor + 1;
      boundary := 0;
      previous_excerpt := '';
    end loop;
    page := (item->>'page')::integer;
    span_start := (item->>'start')::integer;
    span_end := (item->>'end')::integer;
    excerpt := item->>'content';
    if page_cursor > cardinality(p_lengths)
       or page is distinct from (case when p_page_count is null then null else page_cursor end)
       or span_start is null or span_end is null or excerpt is null or btrim(excerpt) = ''
       or span_start < 0 or span_start > boundary or boundary - span_start > 100
       or (boundary > 0 and boundary - span_start > char_length(previous_excerpt))
       or span_end <= boundary or span_end > p_lengths[page_cursor]
       or char_length(excerpt) <> span_end - span_start or char_length(excerpt) > 1200
       or left(excerpt, boundary - span_start) <> right(previous_excerpt, boundary - span_start)
       or jsonb_typeof(item->'embedding') is distinct from 'array' then raise invalid_parameter_value; end if;
    -- The cast also rejects non-finite values and incompatible dimensions.
    if ((item->>'embedding')::public.vector(768) operator(public.<#>) (item->>'embedding')::public.vector(768)) >= 0 then raise invalid_parameter_value; end if;
    boundary := span_end;
    previous_excerpt := excerpt;
  end loop;
  while page_cursor <= cardinality(p_lengths) and boundary = p_lengths[page_cursor] loop
    page_cursor := page_cursor + 1;
    boundary := 0;
  end loop;
  if page_cursor <= cardinality(p_lengths) then raise invalid_parameter_value; end if;

  if exists (select 1 from public.documents where source_object_id = p_object) then raise invalid_parameter_value; end if;
  -- The original atomic writer is now internal. It locks and revalidates the exact
  -- Storage version, owner, MIME and active-room membership before inserting rows.
  doc := public.index_focusroom_document(job.actor, job.room, job.title, job.object_key,
    job.object_id, job.object_version, job.mime, 'gemini-embedding-2', p_chunks);
  if doc is null then raise invalid_parameter_value; end if;
  update public.document_chunks c
    set page_number = (entry.value->>'page')::integer, source_start = (entry.value->>'start')::integer,
      source_end = (entry.value->>'end')::integer
    from jsonb_array_elements(p_chunks) with ordinality as entry(value, position)
    where c.document_id = doc and c.chunk_index = entry.position - 1;
  get diagnostics chunk_count = row_count;
  if chunk_count <> jsonb_array_length(p_chunks) then raise invalid_parameter_value; end if;
  update public.documents set content_sha256 = p_digest, page_count = p_page_count,
    page_text_lengths = p_lengths, extracted_characters = total,
    expected_chunk_count = jsonb_array_length(p_chunks), indexed_chunk_count = chunk_count where id = doc;
  update focusroom_security.document_ingestion set document_id = doc, status = 'ready', updated_at = clock_timestamp()
  where object_id = p_object;
  return doc;
end;
$$;

revoke execute on function public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb) from service_role;
revoke all on function public.claim_focusroom_ingestion(uuid,uuid,text,text,uuid,text,text),
  public.fail_focusroom_ingestion(uuid,uuid,uuid),
  public.publish_focusroom_ingestion(uuid,uuid,uuid,text,integer,integer[],jsonb) from public, anon, authenticated;
grant execute on function public.claim_focusroom_ingestion(uuid,uuid,text,text,uuid,text,text),
  public.fail_focusroom_ingestion(uuid,uuid,uuid),
  public.publish_focusroom_ingestion(uuid,uuid,uuid,text,integer,integer[],jsonb) to service_role;
create function public.list_focusroom_unfinished_uploads()
returns table(path text, mime text, title text, status text, room_id uuid)
language sql stable security definer set search_path = '' as $$
  select o.name, o.metadata->>'mimetype', coalesce(j.title, split_part(o.name, '/', 2)),
    case when j.status = 'processing' and j.lease_until <= statement_timestamp() then 'failed'
      else coalesce(j.status, 'uploaded') end, j.room
  from storage.objects o
  left join focusroom_security.document_ingestion j on j.object_id = o.id
  where public.focusroom_aal_allowed() and o.owner_id = auth.uid()::text
    and o.bucket_id = 'documents' and o.archived_at is null and not o.is_delete_marker
    and o.name ~ ('^' || auth.uid()::text || '/[a-f0-9-]{36}\.(pdf|txt)$')
    and (j.status is null or j.status <> 'ready')
  order by o.created_at desc, o.id
  limit 20;
$$;
revoke all on function public.list_focusroom_unfinished_uploads() from public, anon, authenticated;
grant execute on function public.list_focusroom_unfinished_uploads() to authenticated;
commit;
