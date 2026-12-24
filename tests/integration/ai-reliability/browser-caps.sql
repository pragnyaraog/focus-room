begin;
set local timezone='UTC';
with needed(operation,amount) as (values ('document',1),('doubt_solver',24),
  ('quiz_generation',3),('flashcard_generation',3),('study_note_generation',2),('session_summary',2))
update focusroom_security.quota_policy p
set global_daily_units=greatest(p.global_daily_units,n.amount+coalesce(w.units,0))
from needed n left join focusroom_security.quota_global_window w
  on w.operation=n.operation and w.day_start=current_date
where p.operation=n.operation;
update focusroom_security.quota_application_policy p
set daily_units=greatest(p.daily_units,34+coalesce(
  (select units from focusroom_security.quota_application_window where day_start=current_date),0))
where singleton;
commit;
