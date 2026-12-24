begin read only;
do $$
begin
  if to_regprocedure('public.publish_focusroom_ingestion(uuid,uuid,uuid,text,integer,integer[],jsonb)') is null
    or to_regprocedure('public.focusroom_document_source_available(uuid)') is null
    or to_regprocedure('public.focusroom_aal_allowed()') is null
    or to_regprocedure('public.is_room_member(uuid)') is null
    or to_regprocedure('public.manage_focusroom(uuid,text,integer,uuid,public.member_role)') is null
    or not exists (select from pg_attribute where attrelid = 'public.document_chunks'::regclass
      and attname = 'embedding' and format_type(atttypid, atttypmod) = 'vector(768)')
    or not exists (select from pg_attribute where attrelid = 'public.document_chunks'::regclass
      and attname = 'source_start' and not attisdropped) then
    raise exception 'The local Phase 0–5B prerequisites for retrieval are incomplete';
  end if;
  if to_regprocedure('public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)') is not null then
    raise exception 'Phase 5C retrieval is already installed. Run postflight instead.';
  end if;
end $$;
commit;
