-- PRO-DASH (2026-12-23): one read for the Seller Pro dashboard's two traffic charts.
-- Returns the caller's OWN visits and WhatsApp/call taps per day per channel, last 2 years,
-- as one jsonb array [{d, ch, v, t}] (jsonb so PostgREST's 1000-row cap cannot cut it).
-- A visit = one session per day per channel on the seller's page or one of their cars.
-- The caller is auth.uid(); there is no argument, so nobody can ask for another seller.
-- Read by src/components/pro/dashboard/useProTraffic.js. Without this function the dashboard
-- falls back to the 7-day figures the panel already loads.
create or replace function public.get_seller_pro_traffic()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with me as (
    select slug from public.profiles
    where id = auth.uid() and role = 'salesman' and slug is not null
  ),
  ev as (
    select (ae.created_at at time zone 'Asia/Kuala_Lumpur')::date as d,
           coalesce(nullif(ae.metadata->>'channel', ''), 'direct') as ch,
           coalesce(ae.session_id, ae.id::text) as sess,
           ae.event_type
    from public.analytics_events ae
    join me on ae.salesman_slug = me.slug
    where ae.created_at >= now() - interval '731 days'
      and ae.event_type in ('minipage_view', 'car_view', 'link_visit', 'whatsapp_click', 'call_click')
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
