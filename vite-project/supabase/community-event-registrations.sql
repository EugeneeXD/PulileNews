-- Run in Supabase Dashboard → SQL Editor
-- Registration ng users sa community / leadership events.

create table if not exists public.community_event_registrations (
    id         uuid primary key default gen_random_uuid(),
    event_id   uuid not null references public.community_events (id) on delete cascade,
    user_id    text not null,
    user_name  text,
    user_photo text,
    user_email text,
    created_at timestamptz not null default now(),
    unique (event_id, user_id)
);

create index if not exists community_event_registrations_event_id_idx
    on public.community_event_registrations (event_id, created_at desc);

create index if not exists community_event_registrations_user_id_idx
    on public.community_event_registrations (user_id);

alter table public.community_event_registrations enable row level security;

drop policy if exists community_event_registrations_all on public.community_event_registrations;
create policy community_event_registrations_all on public.community_event_registrations
    for all using (true) with check (true);

notify pgrst, 'reload schema';
