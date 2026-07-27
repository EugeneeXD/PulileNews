-- Run in Supabase Dashboard → SQL Editor
-- Community / Leadership events na pi-pinost ng admin.

create table if not exists public.community_events (
    id          uuid primary key default gen_random_uuid(),
    title       text not null,
    category    text not null default 'Leadership',
    description text,
    event_date  text not null,
    event_time  text,
    location    text,
    latitude    double precision,
    longitude   double precision,
    image_url   text,
    cta_label   text not null default 'Register Now',
    is_primary  boolean not null default true,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

-- Upgrade existing tables
alter table public.community_events add column if not exists latitude double precision;
alter table public.community_events add column if not exists longitude double precision;

create index if not exists community_events_created_at_idx
    on public.community_events (created_at desc);

alter table public.community_events enable row level security;

drop policy if exists community_events_all on public.community_events;
create policy community_events_all on public.community_events
    for all using (true) with check (true);

notify pgrst, 'reload schema';
