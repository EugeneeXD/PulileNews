-- Home feed: announcements + likes, comments, saves
-- Run in Supabase SQL Editor (works even if announcements table does not exist yet).

-- ---------------------------------------------------------------------
-- 1. ANNOUNCEMENTS (Home feed posts)
-- ---------------------------------------------------------------------
create table if not exists public.announcements (
    id              uuid primary key default gen_random_uuid(),
    author_name     text not null default 'Pulilan Municipal Office',
    author_handle   text,
    author_photo    text,
    title           text not null,
    body            text,
    image_url       text,
    cover_image_url text,
    category        text not null default 'news',
    verified        boolean not null default true,
    created_at      timestamptz not null default now()
);

create index if not exists announcements_created_at_idx on public.announcements (created_at desc);

-- Upgrade older announcements tables (safe if columns already exist)
alter table public.announcements add column if not exists author_handle text;
alter table public.announcements add column if not exists author_photo text;
alter table public.announcements add column if not exists cover_image_url text;
alter table public.announcements add column if not exists category text not null default 'news';
alter table public.announcements add column if not exists verified boolean not null default true;

alter table public.announcements enable row level security;

drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements
    for select using (true);

drop policy if exists announcements_write on public.announcements;
create policy announcements_write on public.announcements
    for all using (true) with check (true);

-- ---------------------------------------------------------------------
-- 2. ENGAGEMENT (likes, comments, saves)
-- ---------------------------------------------------------------------
create table if not exists public.post_likes (
    post_id    uuid not null references public.announcements (id) on delete cascade,
    user_id    text not null,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);

create table if not exists public.post_comments (
    id           uuid primary key default gen_random_uuid(),
    post_id      uuid not null references public.announcements (id) on delete cascade,
    user_id      text not null,
    author_name  text,
    author_photo text,
    body         text not null,
    created_at   timestamptz not null default now()
);

create index if not exists post_comments_post_id_idx on public.post_comments (post_id, created_at desc);

create table if not exists public.post_saves (
    post_id    uuid not null references public.announcements (id) on delete cascade,
    user_id    text not null,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);

alter table public.post_likes    enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_saves    enable row level security;

drop policy if exists post_likes_all on public.post_likes;
create policy post_likes_all on public.post_likes for all using (true) with check (true);

drop policy if exists post_comments_all on public.post_comments;
create policy post_comments_all on public.post_comments for all using (true) with check (true);

drop policy if exists post_saves_all on public.post_saves;
create policy post_saves_all on public.post_saves for all using (true) with check (true);

-- Sample Home feed posts (skip if you already have rows)
insert into public.announcements (
    author_name, author_handle, author_photo, title, body, image_url, cover_image_url, category, verified, created_at
)
select * from (values
  (
    'Pulilan Municipal Office',
    '@pulilan.gov',
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/tyzw6fo9_expires_30_days.png',
    'Road Improvement Project Update',
    'The ongoing road improvement along Arellano St. is now 80% complete. Expected to finish by end of month. Thank you for your patience!',
    null,
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/dr1v0ci1_expires_30_days.png',
    'news',
    true,
    now() - interval '2 hours'
  ),
  (
    'Pulilan Municipal Office',
    '@pulilan.gov.ph',
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/6c2ygf8l_expires_30_days.png',
    '⚠️ Weather Advisory — Typhoon Signal #1',
    'PAGASA has raised Typhoon Signal #1 over Bulacan. Residents are advised to stay indoors and prepare emergency kits. Monitor official channels.',
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/qteeo7qc_expires_30_days.png',
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/qteeo7qc_expires_30_days.png',
    'emergency',
    true,
    now() - interval '5 hours'
  ),
  (
    'Pulilan Youth Council',
    '@pyc.official',
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/m52qqh63_expires_30_days.png',
    'Youth Leadership Summit 2025',
    'Join us this Saturday at the Pulilan Sports Complex for the Annual Youth Leadership Summit. Free registration for all Pulilan residents aged 15–30!',
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/3brpmfki_expires_30_days.png',
    'https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/3brpmfki_expires_30_days.png',
    'events',
    false,
    now() - interval '6 hours'
  )
) as v(author_name, author_handle, author_photo, title, body, image_url, cover_image_url, category, verified, created_at)
where not exists (
  select 1 from public.announcements a where a.title = 'Road Improvement Project Update'
);

notify pgrst, 'reload schema';
