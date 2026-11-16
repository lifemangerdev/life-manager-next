-- 🔗 Project links without logging in: the email / phone a person was added with and the secret code they were sent
-- open the project straight away (no account). Every call below checks them again and goes by that person's role:
-- viewers read and comment, editors also add, change and delete tasks. Nothing outside that one project is reachable.

create or replace function public.guest_role(pid uuid, mail text, code text)
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.project_members m
  join public.project_invites i on i.project_id = m.project_id and i.email = m.email
  where m.project_id = pid and m.email = lower(mail) and i.code_hash = public.project_code_hash(pid, mail, code);
$$;
revoke all on function public.guest_role(uuid, text, text) from public;

-- the whole project for the board: its details, the people on it, tasks and comments
create or replace function public.guest_project(pid uuid, mail text, code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r text := public.guest_role(pid, mail, code);
begin
  if r is null then raise exception 'That email / phone and code don''t match this project'; end if;
  return jsonb_build_object(
    'role', r,
    'project', (select to_jsonb(p) - 'owner' from public.projects p where p.id = pid),
    'members', coalesce((select jsonb_agg(jsonb_build_object('project_id', m.project_id, 'email', m.email, 'role', m.role, 'name', m.name)) from public.project_members m where m.project_id = pid), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(to_jsonb(t) order by t.ord) from public.project_tasks t where t.project_id = pid), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.project_comments c where c.project_id = pid), '[]'::jsonb)
  );
end;
$$;

-- ✏️ add or change a task (editors)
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
      priority = coalesce(t ->> 'priority', priority), assignee = coalesce(t ->> 'assignee', assignee),
      due_on = case when t ? 'due_on' then nullif(t ->> 'due_on', '')::date else due_on end,
      ord = coalesce((t ->> 'ord')::double precision, ord), updated_by = lower(mail), updated_at = now()
    where id = tid and project_id = pid;
  end if;
  return tid;
end;
$$;

create or replace function public.guest_delete_task(pid uuid, mail text, code text, tid uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.guest_role(pid, mail, code) is distinct from 'editor' then raise exception 'Only editors can delete tasks'; end if;
  delete from public.project_tasks where id = tid and project_id = pid;
end;
$$;

-- 💬 comments (anyone on the project), and deleting your own
create or replace function public.guest_add_comment(pid uuid, mail text, code text, tid uuid, body text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.guest_role(pid, mail, code) is null then raise exception 'That email / phone and code don''t match this project'; end if;
  if not exists (select 1 from public.project_tasks where id = tid and project_id = pid) then raise exception 'No such task'; end if;
  insert into public.project_comments (project_id, task_id, author, body) values (pid, tid, lower(mail), body);
end;
$$;

create or replace function public.guest_delete_comment(pid uuid, mail text, code text, cid uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.guest_role(pid, mail, code) is null then raise exception 'That email / phone and code don''t match this project'; end if;
  delete from public.project_comments where id = cid and project_id = pid and author = lower(mail);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['guest_project(uuid, text, text)', 'guest_save_task(uuid, text, text, jsonb)', 'guest_delete_task(uuid, text, text, uuid)',
    'guest_add_comment(uuid, text, text, uuid, text)', 'guest_delete_comment(uuid, text, text, uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
