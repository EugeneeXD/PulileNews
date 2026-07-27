-- Run in Supabase Dashboard → SQL Editor
-- Fixes: admin news posts not appearing in user notifications.

-- 1. Notifications table
create table if not exists public.notifications (
    id              uuid primary key default gen_random_uuid(),
    user_id         text not null,
    title           text not null,
    body            text,
    type            text not null default 'announcement',
    announcement_id uuid references public.announcements (id) on delete cascade,
    read            boolean not null default false,
    created_at      timestamptz not null default now()
);

create index if not exists notifications_user_id_idx on public.notifications (user_id, read);

alter table public.notifications enable row level security;

drop policy if exists notifications_all on public.notifications;
create policy notifications_all on public.notifications
    for all using (true) with check (true);

-- 2. App users registry — bawat naka-login na user para mareceive ang notifications
create table if not exists public.app_users (
    user_id    text primary key,
    created_at timestamptz not null default now(),
    last_seen  timestamptz not null default now()
);

alter table public.app_users enable row level security;

drop policy if exists app_users_all on public.app_users;
create policy app_users_all on public.app_users
    for all using (true) with check (true);

-- Seed: kunin ang kilalang users mula sa concerns / engagement
insert into public.app_users (user_id)
select distinct user_id from public.concerns
on conflict (user_id) do nothing;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'post_likes') then
    insert into public.app_users (user_id)
    select distinct user_id from public.post_likes
    on conflict (user_id) do nothing;
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'post_comments') then
    insert into public.app_users (user_id)
    select distinct user_id from public.post_comments
    on conflict (user_id) do nothing;
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'post_saves') then
    insert into public.app_users (user_id)
    select distinct user_id from public.post_saves
    on conflict (user_id) do nothing;
  end if;
end $$;

-- 3. Fan-out trigger: bawat bagong announcement → notification sa lahat ng app_users
create or replace function public.fanout_announcement()
returns trigger as $$
begin
    insert into public.notifications (user_id, title, body, type, announcement_id)
    select u.user_id,
           new.title,
           coalesce(new.body, ''),
           'announcement',
           new.id
    from public.app_users u;
    return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_fanout_announcement on public.announcements;
create trigger trg_fanout_announcement
    after insert on public.announcements
    for each row execute function public.fanout_announcement();

-- 4. Backfill: kung may announcements na pero walang notifications, i-notify ngayon
insert into public.notifications (user_id, title, body, type, announcement_id)
select u.user_id, a.title, coalesce(a.body, ''), 'announcement', a.id
from public.announcements a
cross join public.app_users u
where not exists (
  select 1 from public.notifications n
  where n.announcement_id = a.id and n.user_id = u.user_id
);

notify pgrst, 'reload schema';
