-- Run in Supabase Dashboard → SQL Editor
-- Columns for AI duplicate / similar-report detection.

alter table public.concerns add column if not exists ai_duplicate boolean;
alter table public.concerns add column if not exists ai_duplicate_reason text;

notify pgrst, 'reload schema';
