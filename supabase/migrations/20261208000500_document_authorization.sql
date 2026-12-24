begin;
alter table public.documents
  add column ingestion_status text not null default 'legacy_unknown'
    check (ingestion_status in ('legacy_unknown','ready')),
  add column embedding_model text,
  add column source_mime_type text,
  add column source_object_id uuid,
  add column source_object_version text,
  add column indexed_at timestamptz,
  add constraint documents_ready_provenance check (
    ingestion_status <> 'ready' or (
      embedding_model = 'gemini-embedding-2'
      and source_mime_type in ('application/pdf','text/plain')
      and source_object_id is not null and btrim(source_object_version) <> ''
      and indexed_at is not null
    ) is true
  );
create unique index focusroom_documents_source_object on public.documents (source_object_id) where source_object_id is not null;
-- Keep storage.objects behind its existing grants. Return only a scoped availability decision.
create function public.focusroom_document_source_available(p_document uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.documents d join storage.objects o on o.id = d.source_object_id
    where d.id = p_document and d.ingestion_status = 'ready'
      and (d.owner_id = auth.uid() or public.is_room_member(d.room_id))
      and o.bucket_id = 'documents' and o.name = d.file_url and o.owner_id = d.owner_id::text
      and o.version = d.source_object_version and o.metadata->>'mimetype' = d.source_mime_type
      and o.archived_at is null and not o.is_delete_marker
  );
$$;
revoke all on function public.focusroom_document_source_available(uuid) from public, anon, authenticated;
grant execute on function public.focusroom_document_source_available(uuid) to authenticated;
alter policy documents_select on public.documents to authenticated using (
  owner_id = auth.uid() or public.focusroom_document_source_available(id)
);
alter policy document_chunks_select on public.document_chunks to authenticated using (
  public.focusroom_document_source_available(document_id)
);
alter policy documents_insert_own on public.documents to authenticated with check (
  owner_id = auth.uid() and (room_id is null or public.is_room_member(room_id))
);

create or replace function public.match_document_chunks(
  query_embedding public.vector, match_document_ids uuid[], match_count integer default 5
) returns table(chunk_id uuid, document_id uuid, content text, similarity double precision)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.document_id, c.content,
    1 - (c.embedding operator(public.<=>) query_embedding)
  from public.document_chunks c
  join public.documents d on d.id = c.document_id and d.ingestion_status = 'ready'
  where auth.uid() is not null and public.vector_dims(query_embedding) = 768
    and cardinality(match_document_ids) between 1 and 100
    and c.document_id = any(match_document_ids) and c.embedding is not null
  order by c.embedding operator(public.<=>) query_embedding
  limit greatest(0, least(coalesce(match_count, 5), 20));
$$;
grant execute on function public.match_document_chunks(public.vector,uuid[],integer) to authenticated;

create function public.index_focusroom_document(
  p_actor uuid, p_room uuid, p_title text, p_key text, p_object uuid, p_version text, p_mime text,
  p_model text, p_chunks jsonb
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  doc uuid;
begin
  if p_actor is null or p_key is null or p_key !~ ('^' || p_actor::text || '/[^/]+$')
     or p_version is null or btrim(p_version) = ''
     or p_mime is null or p_mime not in ('application/pdf','text/plain')
     or p_model is distinct from 'gemini-embedding-2'
     or p_chunks is null or jsonb_typeof(p_chunks) <> 'array' then
    raise invalid_parameter_value;
  end if;
  if jsonb_array_length(p_chunks) not between 1 and 20 then raise invalid_parameter_value; end if;
  perform 1 from storage.objects o where o.bucket_id = 'documents' and o.name = p_key
    and o.id = p_object and o.version = p_version and o.owner_id = p_actor::text
    and o.metadata->>'mimetype' = p_mime and o.archived_at is null and not o.is_delete_marker
  for share;
  if not found then raise insufficient_privilege; end if;
  if p_room is not null then
    perform 1 from public.study_rooms where id = p_room and status = 'active' for update;
    if not found or not exists (
      select 1 from public.room_members where room_id = p_room and user_id = p_actor
    ) then raise insufficient_privilege; end if;
  end if;
  insert into public.documents (owner_id, room_id, title, file_url, ingestion_status,
    embedding_model, source_mime_type, source_object_id, source_object_version, indexed_at)
  values (p_actor, p_room, p_title, p_key, 'ready', p_model, p_mime, p_object, p_version, statement_timestamp())
  on conflict (source_object_id) where source_object_id is not null do nothing
  returning id into doc;
  if not found then
    return (select id from public.documents where owner_id = p_actor
      and room_id is not distinct from p_room and source_object_id = p_object
      and source_object_version = p_version and ingestion_status = 'ready');
  end if;
  insert into public.document_chunks (document_id, content, embedding, chunk_index)
  select doc, item->>'content', (item->>'embedding')::public.vector(768), ordinal::integer - 1
  from jsonb_array_elements(p_chunks) with ordinality as chunks(item, ordinal);
  if exists (select 1 from public.document_chunks where document_id = doc and embedding is null) then
    raise invalid_parameter_value;
  end if;
  return doc;
end;
$$;
revoke all on function public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb)
  to service_role;

commit;
