begin read only;
do $$
begin
  if (select count(*) from public.documents where ingestion_status = 'legacy_unknown'
      and source_object_id is null and source_object_version is null and indexed_at is null) <> 1 then
    raise exception 'Legacy document provenance was rewritten';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"04a00000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.room_messages) <> 1
    or (select count(*) from public.match_messages) <> 1
    or (select count(*) from public.notes) <> 1
    or (select count(*) from public.documents) <> 0
    or (select count(*) from public.document_chunks) <> 0 then
    raise exception 'Legacy member visibility differs from the hardened contract';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"04a00000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
begin
  if exists (select from public.room_messages) or exists (select from public.match_messages)
    or exists (select from public.notes) or exists (select from public.documents) then
    raise exception 'An unrelated account can read legacy content';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"04a00000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.documents) <> 1
    or exists (select from public.match_document_chunks(
      ('[1,' || repeat('0,',766) || '0]')::public.vector,
      array['04a00000-0000-4000-8000-000000000061'::uuid]
    )) then raise exception 'Legacy document metadata or vector quarantine differs from plan'; end if;
end $$;
rollback;
