begin;

alter table public.doubt_messages
  add column explanation_preference text,
  add column tutoring_room_id uuid,
  add constraint doubt_tutoring_context check (
    (explanation_preference is null and tutoring_room_id is null)
    or (explanation_preference is not null and sender = 'user'
      and explanation_preference in ('auto', 'quick', 'simple', 'steps', 'exam'))
  );

-- Derive the historical room stamp from the question's thread. Retain it after
-- room deletion so a formerly room-bound question cannot become personal context.
create function focusroom_security.stamp_doubt_tutoring_context()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.sender = 'user' then
    new.explanation_preference := coalesce(new.explanation_preference, 'auto');
    select room_id into new.tutoring_room_id from public.doubt_sessions where id = new.session_id;
  end if;
  return new;
end;
$$;
revoke all on function focusroom_security.stamp_doubt_tutoring_context() from public, anon, authenticated, service_role;
create trigger doubt_tutoring_context
  before insert on public.doubt_messages
  for each row execute function focusroom_security.stamp_doubt_tutoring_context();

commit;
