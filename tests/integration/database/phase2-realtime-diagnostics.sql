-- Read-only local diagnostics. Emits relation metadata, never rows, JWTs or claims.
begin read only;
select c.relname, c.relrowsecurity, c.relreplident,
  pg_get_constraintdef(pk.oid) as primary_key,
  has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_select,
  has_column_privilege('authenticated', c.oid, 'id', 'SELECT') as authenticated_id_select,
  has_table_privilege('anon', c.oid, 'SELECT') as anon_select,
  p.pubinsert, pt.attnames as publication_columns, pt.rowfilter
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_constraint pk on pk.conrelid = c.oid and pk.contype = 'p'
left join pg_publication p on p.pubname = 'supabase_realtime'
left join pg_publication_tables pt on pt.pubname = p.pubname
  and pt.schemaname = n.nspname and pt.tablename = c.relname
where n.nspname = 'public' and c.relname in ('room_messages', 'match_messages')
order by c.relname;

select tablename, policyname, cmd, roles, qual, with_check
from pg_policies where schemaname = 'public' and tablename in ('room_messages', 'match_messages')
order by tablename, policyname;

select pg_get_functiondef('public.is_room_member(uuid)'::regprocedure),
  has_function_privilege('authenticated', 'public.is_room_member(uuid)', 'EXECUTE') as authenticated_execute;

select slot_name, plugin, active, restart_lsn, confirmed_flush_lsn
from pg_replication_slots where database = current_database() and slot_type = 'logical'
order by slot_name;
commit;
