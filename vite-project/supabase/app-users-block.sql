-- Run in Supabase Dashboard → SQL Editor
-- Profile fields + block status for admin Users management.

alter table public.app_users
  add column if not exists display_name text;

alter table public.app_users
  add column if not exists email text;

alter table public.app_users
  add column if not exists photo_url text;

alter table public.app_users
  add column if not exists is_blocked boolean not null default false;

alter table public.app_users
  add column if not exists blocked_at timestamptz;

alter table public.app_users
  add column if not exists blocked_reason text;

create index if not exists app_users_is_blocked_idx
  on public.app_users (is_blocked)
  where is_blocked = true;

-- Seed known reporters into app_users (names from concerns)
insert into public.app_users (user_id, display_name, photo_url)
select distinct on (c.user_id)
  c.user_id,
  c.author_name,
  c.author_photo
from public.concerns c
where c.user_id is not null
on conflict (user_id) do update
  set display_name = coalesce(public.app_users.display_name, excluded.display_name),
      photo_url = coalesce(public.app_users.photo_url, excluded.photo_url);

notify pgrst, 'reload schema';
