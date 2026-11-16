-- a task shown as assigned to "someone" (people hidden) keeps its real assignee when an editor saves it
create or replace function public.guest_save_task(pid uuid, mail text, code text, t jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r text := public.guest_role(pid, mail, code); tid uuid := nullif(t ->> 'id', '')::uuid;
begin
  if r is distinct from 'editor' then raise exception 'Only editors can change tasks'; end if;
  if tid is null then
    insert into public.project_tasks (project_id, title, notes, status, priority, assignee, due_on, ord, created_by, updated_by)
    values (pid, coalesce(t ->> 'title', 'Untitled'), coalesce(t ->> 'notes', ''), coalesce(t ->> 'status', 'todo'), coalesce(t ->> 'priority', 'Medium'),
      coalesce(t ->> 'assignee', ''), nullif(t ->> 'due_on', '')::date, coalesce((t ->> 'ord')::double precision, 0), lower(mail), lower(mail))
    returning id into tid;
  else
    update public.project_tasks set
      title = coalesce(t ->> 'title', title), notes = coalesce(t ->> 'notes', notes), status = coalesce(t ->> 'status', status),
      priority = coalesce(t ->> 'priority', priority), assignee = case when t ->> 'assignee' = 'someone' then assignee else coalesce(t ->> 'assignee', assignee) end,
      due_on = case when t ? 'due_on' then nullif(t ->> 'due_on', '')::date else due_on end,
      ord = coalesce((t ->> 'ord')::double precision, ord), updated_by = lower(mail), updated_at = now()
    where id = tid and project_id = pid;
  end if;
  return tid;
end;
$$;

