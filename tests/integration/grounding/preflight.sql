begin read only;
do $$
begin
  if to_regprocedure('public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)') is null
    or to_regprocedure('public.publish_focusroom_ingestion(uuid,uuid,uuid,text,integer,integer[],jsonb)') is null
    or to_regprocedure('public.focusroom_document_source_available(uuid)') is null
    or to_regprocedure('public.focusroom_aal_allowed()') is null
    or to_regprocedure('public.is_room_member(uuid)') is null
    or not exists (select from pg_attribute where attrelid = 'public.doubt_messages'::regclass
      and attname = 'retrieval_document_ids' and not attisdropped) then
    raise exception 'Apply and verify the existing Phase 0–5C chain before this migration';
  end if;
  if to_regclass('focusroom_security.doubt_citations') is not null then
    raise exception 'Phase 5D is already installed. Run postflight instead.';
  end if;
end $$;
commit;
