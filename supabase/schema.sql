-- Life Manager database. Run once in Supabase › SQL Editor (safe to run again).
-- Every row belongs to the signed-in user; row-level security stops anyone reading or changing another user's rows.

-- One row per section of the app (todo, hab, fin, prof, …), holding that section's JSON exactly as the app uses it.
create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null,
  value jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Photos (store 'p') and expense/cover/journal attachments (store 'att'), each a JSON object with its data URL.
create table if not exists public.user_files (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  store text not null check (store in ('p', 'att')),
  id text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, store, id)
);

alter table public.user_data enable row level security;
alter table public.user_files enable row level security;

drop policy if exists "own data" on public.user_data;
create policy "own data" on public.user_data for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own files" on public.user_files;
create policy "own files" on public.user_files for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
