-- Listing cards (2026-12-31): a car that buyers tapped WhatsApp on from a card, but did not open,
-- showed "0 taps". get_salesman_analytics joined taps ONTO views, so a car with no counted view had
-- no row at all. Now either one gives the car its row. Nothing else in the function changes (same
-- columns, same who-may-read check, same 30 days, one per visit).
-- APPLIED 2026-12-31 ~17:45 MYT on the owner's order ("Run all migrations now"), nobody live.

create or replace function public.get_salesman_analytics(p_dealer_id uuid, p_cutoff timestamp with time zone default (now() - '30 days'::interval))
returns table(car_id uuid, views bigint, enquiries bigint, d0 integer, d1 integer, d2 integer, d3 integer, d4 integer, d5 integer, d6 integer, w0 integer, w1 integer, w2 integer, w3 integer, w4 integer, w5 integer, w6 integer)
language sql
stable security definer
set search_path to 'public'
as $function$
  with bounds as (
    select ((now() at time zone 'Asia/Kuala_Lumpur')::date - 6) as day0
  ),
  deduped_views as (
    select distinct on (car_id, coalesce(session_id, id::text))
      car_id, created_at
    from analytics_events
    where dealer_id = p_dealer_id
      and auth.uid() is not null
      and (auth.uid() = p_dealer_id or get_my_dealer_id() = p_dealer_id or is_superadmin())
      and created_at >= p_cutoff
      and car_id is not null
      and event_type in ('car_view', 'link_visit')
    order by car_id, coalesce(session_id, id::text), created_at
  ),
  view_agg as (
    select
      v.car_id,
      count(*)::bigint as views,
      count(*) filter (where (v.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 0)::int as d0,
      count(*) filter (where (v.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 1)::int as d1,
      count(*) filter (where (v.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 2)::int as d2,
      count(*) filter (where (v.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 3)::int as d3,
      count(*) filter (where (v.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 4)::int as d4,
      count(*) filter (where (v.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 5)::int as d5,
      count(*) filter (where (v.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 6)::int as d6
    from deduped_views v cross join bounds b
    group by v.car_id
  ),
  deduped_enq as (
    select distinct on (car_id, coalesce(session_id, id::text))
      car_id, created_at
    from analytics_events
    where dealer_id = p_dealer_id
      and auth.uid() is not null
      and (auth.uid() = p_dealer_id or get_my_dealer_id() = p_dealer_id or is_superadmin())
      and created_at >= p_cutoff
      and car_id is not null
      and event_type in ('whatsapp_click', 'call_click')
    order by car_id, coalesce(session_id, id::text), created_at
  ),
  enq_agg as (
    select
      e.car_id,
      count(*)::bigint as enquiries,
      count(*) filter (where (e.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 0)::int as w0,
      count(*) filter (where (e.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 1)::int as w1,
      count(*) filter (where (e.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 2)::int as w2,
      count(*) filter (where (e.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 3)::int as w3,
      count(*) filter (where (e.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 4)::int as w4,
      count(*) filter (where (e.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 5)::int as w5,
      count(*) filter (where (e.created_at at time zone 'Asia/Kuala_Lumpur')::date - b.day0 = 6)::int as w6
    from deduped_enq e cross join bounds b
    group by e.car_id
  )
  select
    coalesce(va.car_id, ea.car_id) as car_id, coalesce(va.views, 0) as views, coalesce(ea.enquiries, 0) as enquiries,
    coalesce(va.d0,0), coalesce(va.d1,0), coalesce(va.d2,0), coalesce(va.d3,0), coalesce(va.d4,0), coalesce(va.d5,0), coalesce(va.d6,0),
    coalesce(ea.w0,0), coalesce(ea.w1,0), coalesce(ea.w2,0), coalesce(ea.w3,0), coalesce(ea.w4,0), coalesce(ea.w5,0), coalesce(ea.w6,0)
  from view_agg va
  full outer join enq_agg ea on ea.car_id = va.car_id;
$function$;
