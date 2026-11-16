-- 🔗 Project share links: the owner gives each person a link and a secret code. Opening the link, they type the email
-- or phone they were added with and the code; it's checked here, then they sign up (or log in) and see the project.
-- Only a salted hash of the code is kept, in a table nobody can read: the functions below set and check it.
create table if not exists public.project_invites (
  project_id uuid not null references public.projects on delete cascade,
  email text not null check (email = lower(email)),
  code_hash text not null,
  created_at timestamptz not null default now(),
  primary key (project_id, email)
);
alter table public.project_invites enable row level security;
-- (no policies: only the security definer functions below touch it)

create or replace function public.project_code_hash(pid uuid, mail text, code text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(pid::text || '|' || lower(mail) || '|' || code, 'sha256'), 'hex');
$$;
revoke all on function public.project_code_hash(uuid, text, text) from public;

-- 👑 the owner sets (or replaces) a member's secret code
create or replace function public.set_project_code(pid uuid, mail text, code text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if public.project_role(pid) is distinct from 'owner' then raise exception 'Only the project owner can share it'; end if;
  if length(code) < 8 then raise exception 'The code must be at least 8 characters'; end if;
  if not exists (select 1 from public.project_members m where m.project_id = pid and m.email = lower(mail)) then raise exception 'Add them to the project first'; end if;
  insert into public.project_invites (project_id, email, code_hash) values (pid, lower(mail), public.project_code_hash(pid, mail, code))
    on conflict (project_id, email) do update set code_hash = excluded.code_hash, created_at = now();
  return true;
end;
$$;
revoke all on function public.set_project_code(uuid, text, text) from public;
grant execute on function public.set_project_code(uuid, text, text) to authenticated;

-- 🔗 opening a link: is this the email (or phone) and code the owner gave? Then the project's name, else null
create or replace function public.check_project_code(pid uuid, mail text, code text)
returns text language sql stable security definer set search_path = '' as $$
  select p.name from public.projects p
  join public.project_invites i on i.project_id = p.id
  join public.project_members m on m.project_id = p.id and m.email = i.email
  where p.id = pid and i.email = lower(mail) and i.code_hash = public.project_code_hash(pid, mail, code);
$$;
revoke all on function public.check_project_code(uuid, text, text) from public;
grant execute on function public.check_project_code(uuid, text, text) to anon, authenticated;

-- a removed member's code goes with them
create or replace function public.project_member_gone()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.project_invites where project_id = old.project_id and email = old.email;
  return old;
end;
$$;
drop trigger if exists project_member_gone on public.project_members;
create trigger project_member_gone after delete on public.project_members for each row execute function public.project_member_gone();
