-- HERO-SLIDES: which live offers the home hero shows, picked in console > Marketplace > Settings.
-- APPLIED 2026-12-26 ~13:23 UTC on the owner's "Apply now" (nobody live).
alter table public.marketplace_settings add column if not exists home_hero jsonb not null default '{}'::jsonb;
