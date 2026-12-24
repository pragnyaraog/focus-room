begin read only;
set local statement_timeout = '15s';
select count(*) as messages,
       count(*) filter (where a.id is null) as unmatched_text_keys,
       count(*) filter (where m.sender_id is null) as unknown_sender,
       count(*) filter (where m.sender_id not in (a.user_a_id, a.user_b_id)) as nonparticipant_sender
from public.match_messages m
left join public.ai_matches a on a.id::text = m.match_id;
select count(*) as multiply_registered_pairs
from (
  select least(user_a_id,user_b_id), greatest(user_a_id,user_b_id)
  from public.ai_matches group by 1, 2 having count(*) > 1
) pairs;
select count(*) as invalid_note_shares
from public.note_shares s join public.notes n on n.id = s.note_id
where s.shared_by <> n.owner_id;
select count(*) as invalid_public_links
from public.note_public_links l join public.notes n on n.id = l.note_id
where l.created_by <> n.owner_id;
commit;
