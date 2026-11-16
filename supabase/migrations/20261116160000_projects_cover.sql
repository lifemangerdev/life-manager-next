-- 🖼️ a project's cover photo: a small picture (a data URL, made small in the browser), shared with everyone on it
alter table public.projects add column if not exists cover text check (cover is null or length(cover) <= 300000);
