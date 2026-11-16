-- 🤝 Projects: the owner's login email, so members can assign tasks to the owner too and see who owns it
alter table public.projects add column if not exists owner_email text not null default lower(coalesce(auth.jwt() ->> 'email', ''));
