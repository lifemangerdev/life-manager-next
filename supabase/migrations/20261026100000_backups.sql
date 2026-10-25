-- Automatic backups (Settings › Backups) are kept in user_files too, as store 'bak'. Same row-level security as photos.
alter table public.user_files drop constraint if exists user_files_store_check;
alter table public.user_files add constraint user_files_store_check check (store in ('p', 'att', 'bak'));
