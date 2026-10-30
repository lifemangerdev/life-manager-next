-- 🔗 Shared views: a snapshot of a page, encrypted in the browser with a secret code that never reaches this table.
-- Owners manage their own. Anyone holding a link's id can fetch that one scrambled snapshot until it expires, and only
-- through the function below, so the table can't be listed.
create table if not exists public.shared_views (
  id text primary key check (id ~ '^[0-9a-f]{32}$'),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null default '' check (length(label) <= 200),
  data text not null check (length(data) <= 8000000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at <= now() + interval '31 days')
);
alter table public.shared_views enable row level security;
drop policy if exists "own shared views" on public.shared_views;
create policy "own shared views" on public.shared_views for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.get_shared_view(view_id text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select data from public.shared_views where id = view_id and expires_at > now();
$$;
revoke all on function public.get_shared_view(text) from public;
grant execute on function public.get_shared_view(text) to anon, authenticated;
