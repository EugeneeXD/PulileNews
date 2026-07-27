-- Run in Supabase Dashboard → SQL Editor
-- Enable realtime for live posts + notifications (no refresh needed).

do $$
declare
  t text;
begin
  foreach t in array array[
    'concerns',
    'announcements',
    'community_events',
    'notifications',
    'community_event_registrations',
    'post_likes',
    'post_comments'
  ]
  loop
    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = t
    ) and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
