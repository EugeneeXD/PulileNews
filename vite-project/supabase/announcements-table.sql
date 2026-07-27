-- Minimal announcements table only (if feed-engagement.sql fails partway)
-- Prefer running the full supabase/feed-engagement.sql instead.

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

alter table public.announcements enable row level security;

drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements for select using (true);

drop policy if exists announcements_write on public.announcements;
create policy announcements_write on public.announcements for all using (true) with check (true);

notify pgrst, 'reload schema';
