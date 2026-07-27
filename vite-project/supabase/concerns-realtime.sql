-- Run in Supabase Dashboard → SQL Editor
-- Enable realtime so user sees admin status changes live.

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'concerns'
  ) then
    alter publication supabase_realtime add table public.concerns;
  end if;
end $$;

notify pgrst, 'reload schema';
