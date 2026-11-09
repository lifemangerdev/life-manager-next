-- The app no longer listens to user_data's changes (each one made Realtime decode and send the whole changed row:
-- an 8 MB words list on every save). Devices now say "saved" on a broadcast channel and fetch what changed.
do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_data') then
    alter publication supabase_realtime drop table public.user_data;
  end if;
end $$;
