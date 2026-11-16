-- 🤝 Shared projects (Vision and Goals › Projects): several people work on one project (app development, design…)
-- without seeing anything else in the owner's Life Manager. Each person logs in with their own account; the owner adds
-- them by the email (or phone) they log in with, as an editor or a viewer. Everything here lives apart from user_data,
-- and row level security decides who sees and changes what:
--   owner  · everything, and the only one who manages members or deletes the project
--   editor · tasks, milestones, comments and the project's details
--   viewer · looks and comments
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 200),
  about text not null default '' check (length(about) <= 20000),
  status text not null default 'Active' check (status in ('Planning', 'Active', 'On hold', 'Done')),
  start_on date,
  due_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects on delete cascade,
  email text not null check (email = lower(email) and length(email) <= 320),
  role text not null default 'editor' check (role in ('editor', 'viewer')),
  name text not null default '' check (length(name) <= 200),
  added_at timestamptz not null default now(),
  primary key (project_id, email)
);

create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  title text not null check (length(title) between 1 and 300),
  start_on date,
  due_on date,
  done boolean not null default false,
  ord double precision not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  milestone_id uuid references public.project_milestones on delete set null,
  title text not null check (length(title) between 1 and 500),
  notes text not null default '' check (length(notes) <= 20000),
  status text not null default 'todo' check (status in ('todo', 'doing', 'review', 'done')),
  priority text not null default 'Medium' check (priority in ('High', 'Medium', 'Low')),
  assignee text not null default '' check (length(assignee) <= 320),
  due_on date,
  ord double precision not null default 0,
  created_by text not null default '',
  updated_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  task_id uuid not null references public.project_tasks on delete cascade,
  author text not null check (length(author) <= 320),
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists project_members_email on public.project_members (email);
create index if not exists project_tasks_project on public.project_tasks (project_id);
create index if not exists project_milestones_project on public.project_milestones (project_id);
create index if not exists project_comments_task on public.project_comments (task_id);

-- the signed-in person's role in a project: 'owner', 'editor', 'viewer' or null
create or replace function public.project_role(pid uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.projects p where p.id = pid and p.owner = auth.uid()) then 'owner'
    else (select m.role from public.project_members m where m.project_id = pid and m.email = lower(coalesce(auth.jwt() ->> 'email', '')))
  end;
$$;
revoke all on function public.project_role(uuid) from public;
grant execute on function public.project_role(uuid) to authenticated;

alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_tasks enable row level security;
alter table public.project_comments enable row level security;

drop policy if exists "projects read" on public.projects;
create policy "projects read" on public.projects for select to authenticated using (public.project_role(id) is not null);
drop policy if exists "projects create" on public.projects;
create policy "projects create" on public.projects for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "projects edit" on public.projects;
create policy "projects edit" on public.projects for update to authenticated
  using (public.project_role(id) in ('owner', 'editor')) with check (owner = owner);
drop policy if exists "projects delete" on public.projects;
create policy "projects delete" on public.projects for delete to authenticated using (owner = (select auth.uid()));

drop policy if exists "members read" on public.project_members;
create policy "members read" on public.project_members for select to authenticated using (public.project_role(project_id) is not null);
drop policy if exists "members manage" on public.project_members;
create policy "members manage" on public.project_members for all to authenticated
  using (public.project_role(project_id) = 'owner') with check (public.project_role(project_id) = 'owner');

drop policy if exists "milestones read" on public.project_milestones;
create policy "milestones read" on public.project_milestones for select to authenticated using (public.project_role(project_id) is not null);
drop policy if exists "milestones write" on public.project_milestones;
create policy "milestones write" on public.project_milestones for all to authenticated
  using (public.project_role(project_id) in ('owner', 'editor')) with check (public.project_role(project_id) in ('owner', 'editor'));

drop policy if exists "tasks read" on public.project_tasks;
create policy "tasks read" on public.project_tasks for select to authenticated using (public.project_role(project_id) is not null);
drop policy if exists "tasks write" on public.project_tasks;
create policy "tasks write" on public.project_tasks for all to authenticated
  using (public.project_role(project_id) in ('owner', 'editor')) with check (public.project_role(project_id) in ('owner', 'editor'));

drop policy if exists "comments read" on public.project_comments;
create policy "comments read" on public.project_comments for select to authenticated using (public.project_role(project_id) is not null);
drop policy if exists "comments add" on public.project_comments;
create policy "comments add" on public.project_comments for insert to authenticated
  with check (public.project_role(project_id) is not null and author = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists "comments remove" on public.project_comments;
create policy "comments remove" on public.project_comments for delete to authenticated
  using (author = lower(coalesce(auth.jwt() ->> 'email', '')) or public.project_role(project_id) = 'owner');

-- a project can't be handed to someone else by an edit
create or replace function public.projects_keep_owner()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.owner := old.owner;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists projects_keep_owner on public.projects;
create trigger projects_keep_owner before update on public.projects for each row execute function public.projects_keep_owner();
