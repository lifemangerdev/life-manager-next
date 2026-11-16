-- 👥 Who's on a project is private: only the owner sees everyone; a member sees the owner and themselves, unless the
-- owner gives them "can see people". Without it, other people's tasks show as assigned to "someone".
alter table public.project_members add column if not exists see_people boolean not null default false;

create or replace function public.project_sees_people(pid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects p where p.id = pid and p.owner = auth.uid())
    or exists (select 1 from public.project_members m where m.project_id = pid and m.email = lower(coalesce(auth.jwt() ->> 'email', '')) and m.see_people);
$$;
revoke all on function public.project_sees_people(uuid) from public;
grant execute on function public.project_sees_people(uuid) to authenticated;

drop policy if exists "members read" on public.project_members;
create policy "members read" on public.project_members for select to authenticated
  using (public.project_sees_people(project_id) or email = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- the link (no login) version: the same rule, and other people's assignments masked
create or replace function public.guest_project(pid uuid, mail text, code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r text := public.guest_role(pid, mail, code); see boolean; me text := lower(mail);
begin
  if r is null then raise exception 'That email / phone and code don''t match this project'; end if;
  select m.see_people into see from public.project_members m where m.project_id = pid and m.email = me;
  return jsonb_build_object(
    'role', r,
    'see_people', see,
    'project', (select to_jsonb(p) - 'owner' from public.projects p where p.id = pid),
    'members', coalesce((select jsonb_agg(jsonb_build_object('project_id', m.project_id, 'email', m.email, 'role', m.role, 'name', m.name, 'see_people', m.see_people))
      from public.project_members m where m.project_id = pid and (see or m.email = me)), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(case when see or t.assignee in ('', me) or t.assignee = (select p.owner_email from public.projects p where p.id = pid)
        then to_jsonb(t) else to_jsonb(t) || jsonb_build_object('assignee', 'someone', 'created_by', '', 'updated_by', '') end order by t.ord)
      from public.project_tasks t where t.project_id = pid), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(case when see or c.author = me then to_jsonb(c) else to_jsonb(c) || jsonb_build_object('author', 'someone') end order by c.created_at)
      from public.project_comments c where c.project_id = pid), '[]'::jsonb)
  );
end;
$$;
