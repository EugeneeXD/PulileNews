-- Run in Supabase Dashboard → SQL Editor
-- Dagdag na columns para sa Groq AI urgency analysis ng concerns.

alter table public.concerns add column if not exists ai_score integer;
alter table public.concerns add column if not exists ai_reason text;
alter table public.concerns add column if not exists ai_analyzed_at timestamptz;

-- Fake/troll detection
alter table public.concerns add column if not exists ai_suspicious boolean;
alter table public.concerns add column if not exists ai_suspicious_reason text;

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
