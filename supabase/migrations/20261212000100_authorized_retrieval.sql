begin;

alter table public.doubt_messages add column retrieval_document_ids uuid[]
  check (retrieval_document_ids is null or (
    array_ndims(retrieval_document_ids) = 1
    and cardinality(retrieval_document_ids) between 1 and 10
    and array_position(retrieval_document_ids, null) is null
  ));

-- The null query is an authorization/readiness preflight. Both calls use
-- the same scope rules and independently check current source availability.
create function public.retrieve_focusroom_evidence(
  p_scope text, p_room uuid, p_documents uuid[], p_query public.vector default null,
  p_limit integer default 5
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if not coalesce(public.focusroom_aal_allowed(), false)
     or (p_room is not null and not public.is_room_member(p_room))
     or not coalesce(
       (p_scope = 'personal' and p_room is null and p_documents is null)
       or (p_scope = 'room' and p_room is not null and p_documents is null)
       or (p_scope = 'selected' and array_ndims(p_documents) = 1
         and cardinality(p_documents) between 1 and 10
         and not exists (select 1 from unnest(p_documents) as ids(id) where id is null)),
       false
     ) then
    return jsonb_build_object('status', 'scope_unavailable');
  end if;
  if p_query is not null and (
    public.vector_dims(p_query) <> 768 or p_query operator(public.<#>) p_query >= 0
  ) then raise invalid_parameter_value; end if;

  return (
    with scoped as materialized (
      select d.id, d.title, d.ingestion_status, d.embedding_model, d.content_sha256,
        d.expected_chunk_count, d.indexed_chunk_count
      from public.documents d
      where (
        (p_room is null and d.room_id is null and d.owner_id = auth.uid())
        or (p_room is not null and d.room_id = p_room)
      )
      and (p_scope <> 'selected' or d.id = any(p_documents))
      and (
        (d.ingestion_status <> 'ready' and d.owner_id = auth.uid())
        or public.focusroom_document_source_available(d.id)
      )
    ), complete as materialized (
      select d.id, d.title
      from scoped d
      where d.ingestion_status = 'ready' and d.embedding_model = 'gemini-embedding-2' and d.content_sha256 is not null
        and d.expected_chunk_count = d.indexed_chunk_count
        and exists (
          select 1 from public.document_chunks c where c.document_id = d.id
          group by c.document_id
          having count(*) = d.expected_chunk_count
            and bool_and(c.embedding is not null and c.source_start is not null)
        )
    ), decision as materialized (
      select case
        when p_scope = 'selected' and (select count(*) from scoped)
             <> (select count(distinct id) from unnest(p_documents) as ids(id)) then 'scope_unavailable'
        when p_scope = 'selected' and (select count(*) from scoped)
             <> (select count(*) from complete) then 'selected_not_indexed'
        when not exists (select 1 from complete) then 'no_documents'
        else 'eligible'
      end as status
    ), scores as materialized (
      -- Materialize the scored, authorized rows before ordering to avoid
      -- approximate IVFFlat filtering losses and unstable tie ordering.
      select d.id as document_id, c.id as chunk_id, d.title as document_title, c.content,
        c.chunk_index, c.page_number, c.source_start, c.source_end,
        1 - (c.embedding operator(public.<=>) p_query) as similarity
      from complete d join public.document_chunks c on c.document_id = d.id
      cross join decision
      where decision.status = 'eligible' and p_query is not null
        and c.embedding is not null and c.source_start is not null
        and c.embedding operator(public.<#>) c.embedding < 0
    ), ranked as (
      select * from scores where similarity >= 0.55 and similarity <= 1
      order by similarity desc, document_id, chunk_index, chunk_id
      limit greatest(1, least(coalesce(p_limit, 5), 10)) * 5
    ), evidence as (
      select coalesce(jsonb_agg(to_jsonb(ranked) order by similarity desc, document_id, chunk_index, chunk_id),
        '[]'::jsonb) as items from ranked
    )
    select jsonb_build_object('status', case
      when decision.status <> 'eligible' or p_query is null then decision.status
      when jsonb_array_length(evidence.items) = 0 then 'no_relevant_evidence'
      else 'evidence'
    end, 'items', evidence.items) from decision cross join evidence
  );
end;
$$;

revoke all on function public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)
  to authenticated;
commit;
