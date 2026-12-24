-- Read-only post-migration assertions. Run using the disposable staging SQL connection.
begin read only;
set local search_path = public, pg_catalog;
do $$
begin
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    cross join (values ('anon'::name), ('authenticated'::name)) as roles(role_name)
    cross join (values ('TRUNCATE'), ('TRIGGER'), ('REFERENCES'), ('MAINTAIN')) as rights(privilege_name)
    where n.nspname = 'public' and pg_get_userbyid(c.relowner) = 'postgres'
      and c.relkind in ('r','p','v','m','f')
      and has_table_privilege(roles.role_name,c.oid,rights.privilege_name)
  ) then raise exception 'An effective browser relation grant exceeds Phase 2 policy'; end if;
  if has_column_privilege('authenticated','public.study_rooms','room_code','SELECT')
    or has_column_privilege('authenticated','public.profiles','timezone','SELECT')
    or has_column_privilege('anon','public.profiles','study_style','SELECT')
    or has_any_column_privilege('authenticated','public.room_members','INSERT')
    or has_any_column_privilege('authenticated','public.ai_matches','UPDATE')
    or has_function_privilege('authenticated','public.reserve_focusroom_quota(uuid,text,integer)','EXECUTE')
    or has_function_privilege('anon','public.match_document_chunks(public.vector,uuid[],integer)','EXECUTE')
    or has_schema_privilege('authenticated','focusroom_security','USAGE')
    or not has_function_privilege('service_role','public.reserve_focusroom_quota(uuid,text,integer)','EXECUTE') then
    raise exception 'An effective column, schema, or routine grant violates the client/worker contract';
  end if;
  if has_table_privilege('authenticated','public.documents','DELETE')
    or has_function_privilege('service_role',
      'public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb)','EXECUTE')
      <> (to_regprocedure('public.publish_focusroom_ingestion(uuid,uuid,uuid,text,integer,integer[],jsonb)') is null)
    or has_function_privilege('authenticated',
      'public.index_focusroom_document(uuid,uuid,text,text,uuid,text,text,text,jsonb)','EXECUTE') then
    raise exception 'Document lifecycle privileges differ from the reviewed contract';
  end if;
  if (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relrowsecurity and c.relname in (
        'study_rooms','room_members','room_messages','documents','document_chunks',
        'ai_matches','match_messages','notes','note_shares','doubt_messages','notifications')) <> 11
    or (select count(*) from pg_policies where schemaname = 'public' and tablename = 'room_messages' and policyname <> 'focusroom_mfa_gate') <> 2
    or (select count(*) from pg_policies where schemaname = 'public' and tablename = 'room_messages'
      and roles = array['authenticated']::name[]
      and (policyname,cmd) in (('room_messages_select','SELECT'),('room_messages_insert','INSERT'))) <> 2
    or (select count(*) from pg_policies where schemaname = 'public' and tablename = 'match_messages' and policyname <> 'focusroom_mfa_gate') <> 1 then
    raise exception 'Unexpected application RLS or chat policy inventory';
  end if;
  if has_function_privilege('authenticated','public.admit_focusroom_member(uuid,uuid,text)','EXECUTE')
    or not has_function_privilege('service_role','public.admit_focusroom_member(uuid,uuid,text)','EXECUTE')
    or has_function_privilege('anon','public.get_focusroom_invite_code(uuid)','EXECUTE')
    or not has_function_privilege('authenticated','public.get_focusroom_invite_code(uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.compute_compatibility_score(uuid,uuid)','EXECUTE') then
    raise exception 'Unexpected room or matching RPC privileges';
  end if;
  if exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can upload avatars'
  ) or not exists (
    select 1 from storage.buckets where id = 'documents' and not public
      and file_size_limit = 10485760
      and allowed_mime_types @> array['application/pdf','text/plain']
      and cardinality(allowed_mime_types) = 2
  ) then raise exception 'Required Storage policy step is missing'; end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and
    (puballtables or pubdelete or pubtruncate or not pubinsert or not pubupdate)) then
    raise exception 'Unexpected application publication event types';
  end if;
  if (select count(*) from pg_publication_tables where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename in ('room_messages','room_members','match_messages','notifications','doubt_messages')
      and rowfilter is null) <> 5 then raise exception 'Incomplete application publication'; end if;
  if (select format_type(atttypid, atttypmod) from pg_attribute
      where attrelid = 'public.document_chunks'::regclass and attname = 'embedding')
      is distinct from 'vector(768)' then
    raise exception 'Unexpected vector type';
  end if;
end;
$$;
commit;
