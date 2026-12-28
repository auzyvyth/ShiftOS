-- AD-COST (2026-12-28): cost per ad for a seller's page. NOT APPLIED until the owner says so.
-- Adds one table (what the seller typed about each ad) and one read function (people per ad).
-- Changes nothing that exists. Used by src/hooks/useSellerAds.js; until it is applied the
-- "Ad cost" tab stays hidden.

create table if not exists public.seller_ads (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  code text not null check (code ~ '^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$'),
  name text not null check (char_length(name) between 1 and 80),
  platform text not null default 'meta' check (platform in ('meta', 'google')),
  spend_rm numeric(10, 2) not null default 0 check (spend_rm >= 0),
  created_at timestamptz not null default now(),
  unique (seller_id, code)
);

alter table public.seller_ads enable row level security;

revoke all on public.seller_ads from public, anon, authenticated;
grant select, insert, update, delete on public.seller_ads to authenticated;
grant all on public.seller_ads to service_role;

drop policy if exists seller_ads_own on public.seller_ads;
create policy seller_ads_own on public.seller_ads
  for all to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

-- People who opened each of MY ad links, and how many of them tapped WhatsApp.
-- SECURITY INVOKER: it can only count rows the caller may already read.
create or replace function public.get_my_ad_stats()
returns table (code text, visitors bigint, tappers bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select e.metadata->>'ad',
         count(distinct e.session_id),
         count(distinct e.session_id) filter (where e.event_type = 'whatsapp_click')
  from public.profiles p
  join public.analytics_events e on e.salesman_slug = p.slug
  where p.id = (select auth.uid())
    and e.metadata->>'ad' in (
      select a.code from public.seller_ads a where a.seller_id = (select auth.uid()))
  group by 1
$$;

revoke all on function public.get_my_ad_stats() from public, anon;
grant execute on function public.get_my_ad_stats() to authenticated;
