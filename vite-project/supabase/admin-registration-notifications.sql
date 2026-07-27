-- Run in Supabase Dashboard → SQL Editor
-- Admin gets notified when a user registers for a community event.
-- Also adds event_id on notifications for deep-link navigation.

-- 1. Mark admins in app_users (set on admin login from the app)
alter table public.app_users
  add column if not exists is_admin boolean not null default false;

create index if not exists app_users_is_admin_idx
  on public.app_users (is_admin)
  where is_admin = true;

-- 2. Optional event deep-link on notifications
alter table public.notifications
  add column if not exists event_id uuid;

create index if not exists notifications_event_id_idx
  on public.notifications (event_id)
  where event_id is not null;

notify pgrst, 'reload schema';
