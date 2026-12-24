-- Baseline and migrated states project the same historical fields.
begin read only;
with snapshot as (
  select 'rooms' as relation, to_jsonb(r) as row_data from public.study_rooms r
  union all select 'members', to_jsonb(m) from public.room_members m
  union all select 'chat', to_jsonb(m) from public.room_messages m
  union all select 'matches', to_jsonb(m) from public.ai_matches m
  union all select 'match messages', to_jsonb(m) - array['type','is_read'] from public.match_messages m
  union all select 'notes', to_jsonb(n) from public.notes n
  union all select 'shares', to_jsonb(s) from public.note_shares s
  union all select 'documents', to_jsonb(d) - array[
    'ingestion_status','embedding_model','source_mime_type','source_object_id','source_object_version','indexed_at'
  ] from public.documents d
  union all select 'chunks', to_jsonb(c) from public.document_chunks c
)
select relation, count(*), md5(jsonb_agg(row_data order by row_data)::text)
from snapshot group by relation order by relation;
commit;
