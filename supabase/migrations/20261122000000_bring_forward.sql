-- Unfinished missions from any earlier day stay available until the user
-- brings them into today or lets them go (DESIGN.md §4). Nothing disappears
-- just because a day ended without a wrap-up.
--
-- Bringing one forward is a carry-over: the original stays on its day as
-- carried_over (so that day's "all critical done" can't be gained by it), and
-- a planned copy lands on p_to.

create function public.bring_forward(p_user uuid, p_ids uuid[], p_to date)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task public.tasks;
  v_next integer;
  v_carried uuid[] := '{}';
begin
  select coalesce(max(t.sort_order), -1) + 1 into v_next
  from public.tasks t
  where t.user_id = p_user and t.planned_date = p_to;

  for v_task in
    select * from public.tasks t
    where t.user_id = p_user
      and t.id = any (coalesce(p_ids, '{}'))
      and t.planned_date < p_to
      and t.parent_id is null
      and t.status not in ('done', 'carried_over', 'dropped')
    order by t.planned_date, t.sort_order, t.created_at
    for update
  loop
    insert into public.tasks
      (user_id, title, category, importance, difficulty, est_minutes, planned_date, sort_order, quest_id, carried_from)
    values
      (p_user, v_task.title, v_task.category, v_task.importance, v_task.difficulty, v_task.est_minutes,
       p_to, v_next, v_task.quest_id, v_task.id);
    update public.tasks set status = 'carried_over' where id = v_task.id;
    v_next := v_next + 1;
    v_carried := v_carried || v_task.id;
  end loop;
  return v_carried;
end;
$$;

revoke all on function public.bring_forward(uuid, uuid[], date) from public, anon, authenticated;
grant execute on function public.bring_forward(uuid, uuid[], date) to service_role;

-- Fast lookup of a user's unfinished missions on earlier days.
create index tasks_user_open_idx on public.tasks (user_id, planned_date)
  where status in ('planned', 'active', 'partial') and parent_id is null;
