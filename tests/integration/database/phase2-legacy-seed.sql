-- Synthetic records, only on the fresh baseline in the separate legacy rehearsal project.
begin;
insert into auth.users (id, email) values
  ('04a00000-0000-4000-8000-000000000001','legacy-owner@example.test'),
  ('04a00000-0000-4000-8000-000000000002','legacy-member@example.test'),
  ('04a00000-0000-4000-8000-000000000003','legacy-outsider@example.test');

insert into public.study_rooms (id, name, created_by, is_private, max_members, room_code) values
  ('04a00000-0000-4000-8000-000000000011','Legacy active room','04a00000-0000-4000-8000-000000000001',true,4,'aBc12'),
  ('04a00000-0000-4000-8000-000000000012','Legacy room to close','04a00000-0000-4000-8000-000000000001',true,2,'LEGACY22');
update public.study_rooms set status = 'closed' where id = '04a00000-0000-4000-8000-000000000012';
insert into public.room_members (room_id,user_id,role) values
  ('04a00000-0000-4000-8000-000000000011','04a00000-0000-4000-8000-000000000002','moderator');
insert into public.room_messages (id,room_id,sender_id,content) values
  ('04a00000-0000-4000-8000-000000000021','04a00000-0000-4000-8000-000000000011','04a00000-0000-4000-8000-000000000001','Synthetic retained chat'),
  ('04a00000-0000-4000-8000-000000000022','04a00000-0000-4000-8000-000000000012','04a00000-0000-4000-8000-000000000001','Synthetic closed chat');

insert into public.ai_matches (id,user_a_id,user_b_id,status) values
  ('04a00000-0000-4000-8000-000000000031','04a00000-0000-4000-8000-000000000001','04a00000-0000-4000-8000-000000000002','accepted');
insert into public.match_messages (id,match_id,sender_id,content) values
  ('04a00000-0000-4000-8000-000000000041','04a00000-0000-4000-8000-000000000031','04a00000-0000-4000-8000-000000000001','Synthetic mapped match'),
  ('04a00000-0000-4000-8000-000000000042','legacy-unmapped-text-key','04a00000-0000-4000-8000-000000000001','Synthetic unmapped match');

insert into public.notes (id,owner_id,title,content) values
  ('04a00000-0000-4000-8000-000000000051','04a00000-0000-4000-8000-000000000001','Legacy shared note','Synthetic note content');
insert into public.note_shares (note_id,shared_by,shared_with,permission) values
  ('04a00000-0000-4000-8000-000000000051','04a00000-0000-4000-8000-000000000001','04a00000-0000-4000-8000-000000000002','viewer');
insert into public.documents (id,owner_id,room_id,title,file_url) values
  ('04a00000-0000-4000-8000-000000000061','04a00000-0000-4000-8000-000000000001','04a00000-0000-4000-8000-000000000011','Legacy document','synthetic/unverified.txt');
insert into public.document_chunks (id,document_id,content,embedding,chunk_index) values
  ('04a00000-0000-4000-8000-000000000062','04a00000-0000-4000-8000-000000000061','Synthetic legacy chunk',('[1,' || repeat('0,',766) || '0]')::public.vector,0);
commit;
