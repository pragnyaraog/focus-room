begin;
insert into focusroom_security.quota_policy(operation,minute_requests,daily_units,requires_global_cap,global_daily_units)
values ('study_note_generation',2,10,true,null);

-- Source-bound material never enters public.notes or its sharing paths.
create table focusroom_security.study_notes (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  format text not null check (format in ('concise','detailed','exam-focused')),
  document_ids uuid[] not null check (cardinality(document_ids) between 1 and 3),
  sources jsonb not null,
  blocks jsonb not null,
  body text check (char_length(body) <= 24000),
  revision integer not null default 0,
  updated_at timestamptz not null default now(),
  unique(actor,request_id)
);
create index study_notes_recent on focusroom_security.study_notes(actor,updated_at desc,id);
create table focusroom_security.study_note_claims (
  actor uuid primary key references auth.users(id) on delete cascade,
  request_id uuid not null, token uuid not null, expires_at timestamptz not null
);
alter table focusroom_security.study_notes enable row level security;
alter table focusroom_security.study_note_claims enable row level security;
revoke all on focusroom_security.study_notes, focusroom_security.study_note_claims from public,anon,authenticated,service_role;

create function focusroom_security.study_note_sources_live(
  p_actor uuid, p_documents uuid[], p_sources jsonb, p_lock boolean
) returns boolean language plpgsql set search_path = '' as $$
declare
  item jsonb;
  src record;
  chunk uuid;
  seen uuid[] := '{}'::uuid[];
  documents uuid[] := '{}'::uuid[];
begin
  if jsonb_typeof(p_sources) is distinct from 'array' then return false; end if;
  if jsonb_array_length(p_sources) not between 1 and 16 then return false; end if;
  for item in select value from jsonb_array_elements(p_sources) order by value->>'chunk_id' loop
    chunk := (item->>'chunk_id')::uuid;
    if chunk is null or chunk = any(seen) then return false; end if;
    if p_lock then
      perform 1 from public.document_chunks c join public.documents d on d.id = c.document_id
        join storage.objects o on o.id = d.source_object_id where c.id = chunk for share of c,d,o;
      if not found then return false; end if;
    end if;
    select * into src from focusroom_security.doubt_live_source(p_actor, null, p_documents, chunk);
    if not found or src.object_id::text is distinct from item->>'object_id'
      or src.object_version is distinct from item->>'object_version'
      or src.digest is distinct from item->>'digest'
      or src.page_number is distinct from (item->>'page_number')::integer
      or src.chunk_index is distinct from (item->>'chunk_index')::integer
      or src.source_start is distinct from (item->>'source_start')::integer
      or src.source_start + char_length(src.content) is distinct from (item->>'source_end')::integer
      then return false; end if;
    seen := array_append(seen, chunk);
    documents := array_append(documents, src.document_id);
  end loop;
  return cardinality(p_documents) between 1 and 3 and p_documents <@ documents;
end;
$$;
revoke all on function focusroom_security.study_note_sources_live(uuid,uuid[],jsonb,boolean)
  from public, anon, authenticated, service_role;

create function public.claim_focusroom_study_note(p_actor uuid, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ready uuid;
  claimed uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 51803));
  select id into ready from focusroom_security.study_notes where actor = p_actor and request_id = p_request;
  if found then return jsonb_build_object('noteId', ready); end if;
  insert into focusroom_security.study_note_claims as current_claim(actor, request_id, token, expires_at)
    values (p_actor, p_request, gen_random_uuid(), clock_timestamp() + interval '75 seconds')
  on conflict (actor) do update set request_id = excluded.request_id, token = excluded.token, expires_at = excluded.expires_at
    where current_claim.expires_at <= clock_timestamp()
  returning token into claimed;
  return jsonb_build_object('claim', claimed);
end;
$$;

create function public.release_focusroom_study_note(p_actor uuid, p_claim uuid)
returns void language sql security definer set search_path = '' as $$
  delete from focusroom_security.study_note_claims where actor = p_actor and token = p_claim;
$$;

create function public.publish_focusroom_study_note(
  p_actor uuid, p_aal text, p_request uuid, p_claim uuid, p_title text, p_format text, p_documents uuid[], p_blocks jsonb, p_sources jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  note_id uuid;
  item jsonb;
  src record;
  chunk uuid;
  cited uuid[] := array[]::uuid[];
  offset_start integer;
  complete jsonb := '[]'::jsonb;
begin
  if p_actor is null or not coalesce(p_aal = 'aal2' or (p_aal = 'aal1' and not exists (
    select 1 from auth.mfa_factors where user_id = p_actor and status = 'verified'
  )), false) then raise insufficient_privilege; end if;
  perform 1 from focusroom_security.study_note_claims
    where actor = p_actor and request_id = p_request and token = p_claim and expires_at > clock_timestamp() for update;
  if not found or not coalesce(focusroom_security.study_note_sources_live(p_actor, p_documents, p_sources, true), false)
    then raise insufficient_privilege; end if;
  if jsonb_typeof(p_blocks) is distinct from 'array' or jsonb_array_length(p_blocks) not between 3 and 16
    then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_blocks) loop
    chunk := (item->>'chunk_id')::uuid;
    if not exists (select 1 from jsonb_array_elements(p_sources) e where e->>'chunk_id' = chunk::text)
      or not coalesce(item->>'kind' in ('Key concept','Definition','Formula','Explanation','Revision point')
        and char_length(btrim(item->>'heading')) between 2 and 90
        and char_length(btrim(item->>'excerpt')) between 12 and 540
        and strpos(item->>'excerpt', item->>'heading') > 0, false)
      then raise invalid_parameter_value; end if;
    select * into src from focusroom_security.doubt_live_source(p_actor,null,p_documents,chunk);
    if not found or strpos(src.content,item->>'excerpt') = 0 then raise invalid_parameter_value; end if;
    cited := array_append(cited, src.document_id);
    offset_start := src.source_start + strpos(src.content,item->>'excerpt') - 1;
    complete := complete || jsonb_build_array(jsonb_build_object(
      'kind',item->>'kind','heading',item->>'heading','excerpt',item->>'excerpt',
      'documentId',src.document_id,'chunkId',chunk,'title',src.title,'page',src.page_number,
      'chunk',src.chunk_index,'start',offset_start,'end',offset_start + char_length(item->>'excerpt')));
  end loop;
  if not (p_documents <@ cited) then raise invalid_parameter_value; end if;
  insert into focusroom_security.study_notes(actor,request_id,title,format,document_ids,sources,blocks)
    values(p_actor,p_request,btrim(p_title),p_format,p_documents,p_sources,complete) returning id into note_id;
  delete from focusroom_security.study_note_claims where actor=p_actor and token=p_claim;
  return note_id;
end;
$$;

create function public.focusroom_study_notes(p_action text,p_id uuid default null,p_revision integer default null,
  p_title text default null,p_body text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  n focusroom_security.study_notes%rowtype;
  entries jsonb := '[]'::jsonb;
  denied jsonb := jsonb_build_object('status','unavailable');
begin
  if owner_id is null or not coalesce(public.focusroom_aal_allowed(),false) then return denied; end if;
  if p_action='library' then
    for n in select s.* from focusroom_security.study_notes s where s.actor=owner_id
      order by s.updated_at desc,s.id loop
      entries := entries || jsonb_build_array(jsonb_build_object('id',n.id,'revision',n.revision) ||
        case when focusroom_security.study_note_sources_live(owner_id,n.document_ids,n.sources,false)
          then jsonb_build_object('title',n.title,'format',n.format)
          else jsonb_build_object('unavailable',true) end);
    end loop;
    return jsonb_build_object('status','ok','notes',entries);
  end if;
  select s.* into n from focusroom_security.study_notes s where s.actor=owner_id and s.id=p_id for update;
  if not found then return denied; end if;
  if p_action in ('delete','save') and p_revision is distinct from n.revision then
    return jsonb_build_object('status','stale');
  end if;
  -- Owners can remove a revoked note without reading its contents.
  if p_action='delete' then
    delete from focusroom_security.study_notes where id=n.id;
    return jsonb_build_object('status','ok');
  end if;
  if not coalesce(focusroom_security.study_note_sources_live(owner_id,n.document_ids,n.sources,true),false)
    then return denied; end if;
  if p_action='save' and p_body is not null then
    update focusroom_security.study_notes s set title=btrim(p_title),body=p_body,
      revision=s.revision+1,updated_at=clock_timestamp() where s.id=n.id returning s.* into n;
  elsif p_action is distinct from 'open' then raise invalid_parameter_value; end if;
  return jsonb_build_object('status','ok','note',jsonb_build_object('id',n.id,'title',n.title,
    'format',n.format,'revision',n.revision,'body',n.body,'blocks',n.blocks));
end;
$$;
revoke all on function public.focusroom_study_notes(text,uuid,integer,text,text),
  public.claim_focusroom_study_note(uuid,uuid),public.release_focusroom_study_note(uuid,uuid),
  public.publish_focusroom_study_note(uuid,text,uuid,uuid,text,text,uuid[],jsonb,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.focusroom_study_notes(text,uuid,integer,text,text) to authenticated;
grant execute on function public.claim_focusroom_study_note(uuid,uuid),public.release_focusroom_study_note(uuid,uuid),
  public.publish_focusroom_study_note(uuid,text,uuid,uuid,text,text,uuid[],jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
