-- 🤝 Projects: the owner reads their project straight away (creating one returns it, before project_role can see it)
drop policy if exists "projects read" on public.projects;
create policy "projects read" on public.projects for select to authenticated
  using (owner = (select auth.uid()) or public.project_role(id) is not null);
