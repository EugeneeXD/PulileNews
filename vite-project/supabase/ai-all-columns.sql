-- Run ONCE in Supabase Dashboard → SQL Editor → New query → Run
-- Lahat ng AI columns para sa urgency, fake/troll, at duplicate detection.

alter table public.concerns add column if not exists ai_score integer;
alter table public.concerns add column if not exists ai_reason text;
alter table public.concerns add column if not exists ai_analyzed_at timestamptz;
alter table public.concerns add column if not exists ai_suspicious boolean;
alter table public.concerns add column if not exists ai_suspicious_reason text;
alter table public.concerns add column if not exists ai_duplicate boolean;
alter table public.concerns add column if not exists ai_duplicate_reason text;

-- I-refresh ang API schema cache
notify pgrst, 'reload schema';
