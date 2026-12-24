-- Metadata only. Review executable SQL bodies and defaults locally before sharing.
begin read only;
set local statement_timeout = '15s';
set local lock_timeout = '2s';

select current_setting('server_version') as postgres_version;
select e.extname, e.extversion, n.nspname as extension_schema
from pg_extension e join pg_namespace n on n.oid = e.extnamespace order by 1;

select n.nspname, c.relname, c.relkind, pg_get_userbyid(c.relowner) as owner,
       c.relrowsecurity, c.relforcerowsecurity, c.relreplident, c.reloptions, c.relacl
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
and c.relkind in ('r','p','v','m','f','S') order by 1,2;

select n.nspname, c.relname, a.attnum, a.attname, format_type(a.atttypid,a.atttypmod) as data_type,
       a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin,d.adrelid) as default_sql, a.attacl
from pg_attribute a join pg_class c on c.oid = a.attrelid
join pg_namespace n on n.oid = c.relnamespace
left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
and c.relkind in ('r','p','v','m','f') and a.attnum > 0 and not a.attisdropped order by 1,2,3;

select n.nspname, c.relname, con.conname, con.contype, con.convalidated,
       con.condeferrable, con.condeferred, pg_get_constraintdef(con.oid) as definition
from pg_constraint con join pg_class c on c.oid = con.conrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname !~ '^pg_' and n.nspname <> 'information_schema' order by 1,2,3;
select schemaname, tablename, indexname, indexdef from pg_indexes
where schemaname !~ '^pg_' and schemaname <> 'information_schema' order by 1,2,3;
select n.nspname, c.relname, c.relkind, pg_get_viewdef(c.oid) as view_definition
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('v','m') and n.nspname !~ '^pg_' and n.nspname <> 'information_schema' order by 1,2;
select n.nspname, t.typname, e.enumsortorder, e.enumlabel
from pg_enum e join pg_type t on t.oid = e.enumtypid join pg_namespace n on n.oid = t.typnamespace
where n.nspname !~ '^pg_' order by 1,2,3;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies order by 1,2,3;
select nspname, pg_get_userbyid(nspowner) as owner, nspacl
from pg_namespace where nspname !~ '^pg_' and nspname <> 'information_schema' order by 1;
select pg_get_userbyid(defaclrole) as grantor_role, defaclnamespace::regnamespace as scope,
       defaclobjtype, defaclacl from pg_default_acl order by 1,2,3;
select m.roleid::regrole as granted_role, m.member::regrole as member, m.admin_option
from pg_auth_members m order by 1,2;
select rolname, rolbypassrls, rolinherit, rolsuper from pg_roles order by 1;

select n.nspname, p.oid::regprocedure as signature, pg_get_userbyid(p.proowner) as owner,
       p.prokind, p.prosecdef, p.provolatile, p.proconfig, p.proacl,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname !~ '^pg_' and n.nspname <> 'information_schema' order by 1,2;
-- Application-defined function bodies and every function attached to an Auth trigger.
select p.oid::regprocedure as signature, pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.prokind in ('f','p') and (
  n.nspname in ('public','focusroom_security')
  or exists (select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
             join pg_namespace tn on tn.oid=c.relnamespace
             where t.tgfoid=p.oid and not t.tgisinternal and tn.nspname='auth')
) order by 1;
select n.nspname, c.relname, t.tgname, t.tgenabled, t.tgfoid::regprocedure as function_name,
       pg_get_triggerdef(t.oid) as definition
from pg_trigger t join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where not t.tgisinternal and n.nspname !~ '^pg_' order by 1,2,3;

select * from pg_publication order by pubname;
select * from pg_publication_tables order by pubname, schemaname, tablename;
-- Only bucket configuration. This does not enumerate stored objects.
select id, public, file_size_limit, allowed_mime_types from storage.buckets order by id;
commit;
