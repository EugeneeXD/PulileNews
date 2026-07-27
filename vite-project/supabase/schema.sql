-- =====================================================================
-- PuliLeNews — Supabase schema
-- Run this in Supabase Dashboard > SQL Editor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. CONCERNS  (reports posted by users)
-- ---------------------------------------------------------------------
create table if not exists public.concerns (
    id            uuid primary key default gen_random_uuid(),
    user_id       text not null,               -- Firebase UID
    author_name   text,
    author_photo  text,
    category_id   text,
    category_label text,
    title         text not null,
    description   text,
    image_url     text,
    latitude      double precision,
    longitude     double precision,
    location_name text,
    status        text not null default 'pending',   -- pending | in_review | resolved
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);

create index if not exists concerns_user_id_idx on public.concerns (user_id);
create index if not exists concerns_created_at_idx on public.concerns (created_at desc);

-- ---------------------------------------------------------------------
-- 2. ANNOUNCEMENTS  (posts by admin / municipal office)
-- ---------------------------------------------------------------------
create table if not exists public.announcements (
    id          uuid primary key default gen_random_uuid(),
    author_name text not null default 'Pulilan Municipal Office',
    title       text not null,
    body        text,
    image_url   text,
    created_at  timestamptz not null default now()
);

create index if not exists announcements_created_at_idx on public.announcements (created_at desc);

-- ---------------------------------------------------------------------
-- 3. NOTIFICATIONS  (fan-out to users when an admin posts)
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
    id              uuid primary key default gen_random_uuid(),
    user_id         text not null,             -- recipient Firebase UID
    title           text not null,
    body            text,
    type            text not null default 'announcement',
    announcement_id uuid references public.announcements (id) on delete cascade,
    read            boolean not null default false,
    created_at      timestamptz not null default now()
);

create index if not exists notifications_user_id_idx on public.notifications (user_id, read);

-- ---------------------------------------------------------------------
-- 4. Auto-fan-out: when an announcement is inserted, notify every user
--    that has posted at least one concern (i.e. known app users).
-- ---------------------------------------------------------------------
create or replace function public.fanout_announcement()
returns trigger as $$
begin
    insert into public.notifications (user_id, title, body, type, announcement_id)
    select distinct c.user_id,
           new.title,
           coalesce(new.body, ''),
           'announcement',
           new.id
    from public.concerns c;
    return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_fanout_announcement on public.announcements;
create trigger trg_fanout_announcement
    after insert on public.announcements
    for each row execute function public.fanout_announcement();

-- ---------------------------------------------------------------------
-- 5. Storage bucket for concern photos
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'concern-images',
    'concern-images',
    true,
    10485760,
    array['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set public = true;

-- ---------------------------------------------------------------------
-- 6. Row Level Security
--    NOTE: This app authenticates with Firebase, not Supabase Auth,
--    so we use permissive policies scoped by the anon key. For
--    production, verify the Firebase JWT via an Edge Function or move
--    to Supabase Auth and tighten these policies.
-- ---------------------------------------------------------------------
alter table public.concerns       enable row level security;
alter table public.announcements  enable row level security;
alter table public.notifications  enable row level security;

drop policy if exists concerns_all on public.concerns;
create policy concerns_all on public.concerns
    for all using (true) with check (true);

drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements
    for select using (true);

drop policy if exists announcements_write on public.announcements;
create policy announcements_write on public.announcements
    for all using (true) with check (true);

drop policy if exists notifications_all on public.notifications;
create policy notifications_all on public.notifications
    for all using (true) with check (true);

-- Storage policies (public read, anon upload)
drop policy if exists "concern images read" on storage.objects;
create policy "concern images read" on storage.objects
    for select using (bucket_id = 'concern-images');

drop policy if exists "concern images write" on storage.objects;
create policy "concern images write" on storage.objects
    for insert to anon, authenticated
    with check (bucket_id = 'concern-images');

drop policy if exists "concern images update" on storage.objects;
create policy "concern images update" on storage.objects
    for update using (bucket_id = 'concern-images');

drop policy if exists "concern images delete" on storage.objects;
create policy "concern images delete" on storage.objects
    for delete using (bucket_id = 'concern-images');
