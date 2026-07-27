-- Run in Supabase Dashboard → SQL Editor
-- Fixes: "Could not find the table 'public.concerns' in the schema cache"

create table if not exists public.concerns (
    id             uuid primary key default gen_random_uuid(),
    user_id        text not null,
    author_name    text,
    author_photo   text,
    category_id    text,
    category_label text,
    title          text not null,
    description    text,
    image_url      text,
    latitude       double precision,
    longitude      double precision,
    location_name  text,
    status         text not null default 'pending',
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now()
);

create index if not exists concerns_user_id_idx on public.concerns (user_id);
create index if not exists concerns_created_at_idx on public.concerns (created_at desc);

alter table public.concerns enable row level security;

drop policy if exists concerns_all on public.concerns;
create policy concerns_all on public.concerns
    for all using (true) with check (true);

-- Refresh PostgREST schema cache (para agad makita ng API ang table)
notify pgrst, 'reload schema';
