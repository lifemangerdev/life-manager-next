-- ✉️ Log in with your Profile's email, also on an account made with a phone number (its login address is made from the
-- number). Given an email and password, this returns the login address of the account whose Profile has that email —
-- only when the password is that account's, so it never tells anyone who an email belongs to. 5 wrong tries for an
-- email in 15 minutes and it stops answering for a while. The app then logs in with that address as usual.

create table if not exists public.email_login_tries (email text not null, at timestamptz not null default now());
create index if not exists email_login_tries_email_at on public.email_login_tries (email, at);
-- no policies: only the function below reads or writes it
alter table public.email_login_tries enable row level security;

create or replace function public.profile_email_login(mail text, pass text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  m text := lower(trim(coalesce(mail, '')));
  found text;
begin
  if m = '' or position('@' in m) = 0 or coalesce(pass, '') = '' then return null; end if;
  delete from public.email_login_tries where at < now() - interval '1 day';
  if (select count(*) from public.email_login_tries where email = m and at > now() - interval '15 minutes') >= 5 then
    raise exception 'Too many tries' using errcode = 'P0001';
  end if;
  select u.email into found
    from public.user_data d
    join auth.users u on u.id = d.user_id
    where d.key = 'me' and lower(trim(d.value ->> 'email')) = m
      and coalesce(u.encrypted_password, '') <> ''
      and u.encrypted_password = extensions.crypt(pass, u.encrypted_password)
    limit 1;
  if found is null then
    -- the same work whether or not the email is on an account, so the time taken doesn't tell
    perform extensions.crypt(pass, '$2a$10$abcdefghijklmnopqrstuu');
    insert into public.email_login_tries (email) values (m);
  end if;
  return found;
end;
$$;

revoke all on function public.profile_email_login(text, text) from public;
grant execute on function public.profile_email_login(text, text) to anon, authenticated;
