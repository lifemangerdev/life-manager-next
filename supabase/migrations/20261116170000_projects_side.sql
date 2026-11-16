-- 👤 / 💼 a project is personal or for one of the owner's businesses / jobs (biz: "<business id>" or "wk:<job id>"),
-- so it follows the Personal / Work switch like everything else
alter table public.projects add column if not exists side text not null default 'Personal' check (side in ('Personal', 'Work'));
alter table public.projects add column if not exists biz text not null default '' check (length(biz) <= 100);
