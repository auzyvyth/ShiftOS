-- TRACK-GAPS (owner, 2026-12-30: "Fix both", then "Do both" for Apex). Two counting fixes, one apply.
-- 1. /for-salesmen sends 'landing_whatsapp_click' when someone inside TikTok / Instagram / Facebook
--    taps its WhatsApp button. The type was in neither /api/track's list (lib/analyticsEvent.js) nor
--    this CHECK, so no tap was ever stored.
-- 2. get_seller_pro_traffic() (the Apex visits chart and "by platform") counted only events carrying
--    the seller's page name. A car opened from the marketplace, Google or a plain link carries none,
--    so those visits were missing. It now also counts name-less events on the caller's OWN cars.
--    Events are read, not rewritten, so past visits appear too. Same output, same caller rule.
-- APPLIED 2026-12-31 ~17:45 MYT on the owner's order ("Run all migrations now"), nobody live.
begin;

alter table public.analytics_events drop constraint if exists analytics_events_event_type_check;
alter table public.analytics_events add constraint analytics_events_event_type_check
  check (event_type = any (array[
    'link_visit','car_view','whatsapp_click','call_click','page_view','page_exit','store_visit',
    'calculator_view','card_click','booking_click','share','minipage_view','minipage_card_click',
    'pwa_installed','landing_page_view','landing_page_exit','enquiry','listing_view','search_run',
    'listing_impressions','signin_prompt','signin_done','car_saved','engaged','machine',
    'landing_whatsapp_click'
  ]));

create or replace function public.get_seller_pro_traffic()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with me as (
    select id, slug from public.profiles
    where id = auth.uid() and role = 'salesman' and slug is not null
  ),
  src as (
    -- events that carry the seller's page name
    select ae.id, ae.created_at, ae.metadata, ae.session_id, ae.event_type
    from public.analytics_events ae
    join me on ae.salesman_slug = me.slug
    where ae.created_at >= now() - interval '731 days'
    union all
    -- events on the seller's own cars that carry no page name (never another seller's name)
    select ae.id, ae.created_at, ae.metadata, ae.session_id, ae.event_type
    from me
    join public.car_listings c on c.dealer_id = me.id
    join public.analytics_events ae on ae.car_id = c.id
    where ae.salesman_slug is null
      and ae.created_at >= now() - interval '731 days'
  ),
  ev as (
    select (created_at at time zone 'Asia/Kuala_Lumpur')::date as d,
           coalesce(nullif(metadata->>'channel', ''), 'direct') as ch,
           coalesce(session_id, id::text) as sess,
           event_type
    from src
    where event_type in ('minipage_view', 'car_view', 'link_visit', 'whatsapp_click', 'call_click')
  ),
  agg as (
    select d, ch,
           count(distinct sess) filter (where event_type in ('minipage_view', 'car_view', 'link_visit')) as v,
           count(distinct sess) filter (where event_type in ('whatsapp_click', 'call_click')) as t
    from ev
    group by d, ch
  )
  select coalesce(jsonb_agg(jsonb_build_object('d', d, 'ch', ch, 'v', v, 't', t) order by d, ch), '[]'::jsonb)
  from agg;
$$;

revoke all on function public.get_seller_pro_traffic() from public, anon;
grant execute on function public.get_seller_pro_traffic() to authenticated;

commit;

-- Verify after applying (read-only):
--   select pg_get_constraintdef(oid) from pg_constraint where conname = 'analytics_events_event_type_check';
--   select has_function_privilege('anon', 'public.get_seller_pro_traffic()', 'execute');  -- false
