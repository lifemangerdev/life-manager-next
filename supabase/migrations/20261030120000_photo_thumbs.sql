-- The Photos tab, Overview and covers list photos without their full image (it's fetched when one is opened).
-- Only photos with a thumbnail are slimmed, and `_lite` marks them so saving one back can never lose the full image.
-- Runs as the caller, so row-level security still limits it to their own photos.
create or replace function public.photo_thumbs(from_row int, page_size int)
returns setof jsonb
language sql stable security invoker
set search_path = ''
as $$
  select case when value ? 'th' and value ? 'data' then (value - 'data') || '{"_lite": true}'::jsonb else value end
  from public.user_files
  where store = 'p'
  order by id
  offset from_row limit page_size;
$$;
revoke all on function public.photo_thumbs(int, int) from public, anon;
grant execute on function public.photo_thumbs(int, int) to authenticated;
