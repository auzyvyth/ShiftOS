-- OFFER-NOTE (owner 2026-12-31: "we keep em ... add a precaution text"): get_deals() keeps the year-end offers
-- (until = 2026-12-31) on /deals, the car page and the model page until 7 Jan 2027.
-- From 8 Jan it behaves exactly as before. One date condition changes; same columns, so grants stay.
-- NOT APPLIED. Run only between 00:00 and 09:00 MYT, on the owner's yes.
-- AFTER applying (read-only checks): get_deals count unchanged from before midnight; anon execute true.

begin;

create or replace function public.get_deals()
returns table (
  brand text, model text, rebate integer, gifts text[], other text, until date,
  slug text, full_name text, avatar_url text, city text, state text,
  is_verified boolean, has_whatsapp boolean, card_id uuid, card_slug text,
  reply_median_minutes integer, reply_samples integer,
  variants jsonb,
  units integer, units_at date,
  tag text
)
language sql stable security definer
set search_path to 'public'
as $$
  with src as (
    select p.id, p.slug, p.full_name, p.dealer_id, p.avatar_url, p.city, p.state, p.is_verified,
           coalesce(nullif(btrim(p.whatsapp_number), ''), nullif(btrim(p.phone), '')) is not null as has_wa,
           p.page_site
      from profiles p
     where p.role = 'salesman'
       and p.dealer_id is null
       and p.is_active = true
       and p.suspended_at is null
       and p.deleted_at is null
       and coalesce(p.account_status, 'active') <> 'deleted'
       and nullif(btrim(p.slug), '') is not null
       and public.salesman_has_full_page(p.id)
       and jsonb_typeof(p.page_site->'promos') = 'array'
       and public._page_site_ok(p.page_site)
  ),
  offers as (
    select s.*, o.value as o
      from src s
      cross join lateral jsonb_array_elements(s.page_site->'promos') o(value)
     where jsonb_typeof(o.value) = 'object'
       and case when (o.value->>'until') ~ '^\d{4}-\d{2}-\d{2}$' and pg_input_is_valid(o.value->>'until', 'date')
                then (o.value->>'until')::date >= (now() at time zone 'Asia/Kuala_Lumpur')::date
                  -- OFFER-NOTE: offers that ended on 31 Dec 2026 stay listed through 7 Jan 2027 (the page prints a
                  -- "confirm with the seller" line). Same rule as src/utils/offerNote.js: change both together.
                  or ((o.value->>'until')::date = date '2026-12-31'
                      and (now() at time zone 'Asia/Kuala_Lumpur')::date <= date '2027-01-07') end
  ),
  picked as (
    -- one offer per seller per model (the one that ends last), and only for a model the seller really lists
    select distinct on (x.id, lower(c.model))
           x.id, x.slug, x.full_name, x.dealer_id, x.avatar_url, x.city, x.state, x.is_verified, x.has_wa, x.o,
           c.id as card_id, c.slug as card_slug, c.brand as card_brand, c.model as card_model
      from offers x
      join lateral (
        select cl.id, cl.slug, cl.brand, cl.model
          from public_car_listings cl
         where cl.dealer_id = x.id
           and cl.is_model_card
           and cl.status in ('active', 'available', 'reserved')
           and lower(cl.model) = lower(btrim(x.o->>'model'))
           and (nullif(btrim(x.o->>'brand'), '') is null or lower(cl.brand) = lower(btrim(x.o->>'brand')))
         order by cl.created_at desc
         limit 1
      ) c on true
     order by x.id, lower(c.model), (x.o->>'until') desc
  )
  select q.* from (
    select p.card_brand,
           p.card_model,
           case when (p.o->>'rebate') ~ '^\d{1,6}$' then (p.o->>'rebate')::integer end as rebate,
           coalesce(array(
             select g.v from jsonb_array_elements_text(case when jsonb_typeof(p.o->'gifts') = 'array' then p.o->'gifts' else '[]'::jsonb end) with ordinality g(v, n)
              where g.v = any (array['tint','dashcam','fuel','service','coating','cover','mats','insurance','roadtax','warranty'])
              order by g.n), '{}'::text[]) as gifts,
           case when regexp_replace(coalesce(p.o->>'text', ''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then null
                else nullif(btrim(p.o->>'text'), '') end as other,
           (p.o->>'until')::date,
           p.slug,
           public.public_seller_name(p.full_name, p.slug, p.dealer_id),
           p.avatar_url, p.city, p.state,
           coalesce(p.is_verified, false),
           p.has_wa,
           p.card_id, p.card_slug,
           r.median_minutes, r.samples,
           -- VARIANT-REBATES: only for an offer with a per-variant map (vr); null otherwise, so a same-for-all offer reads
           -- exactly as before. One row per ACTIVE variant of the card's catalogue model, cheapest Peninsular price first
           -- (the page only shows Peninsular figures). rebate = the map's amount, null = no rebate on that variant.
           -- An id in the map that is no longer an active variant is simply not listed; with none left it is [] (still "up to",
           -- but no per-variant figures), never null, so the page never prices the cheapest variant with the highest amount.
           case when jsonb_typeof(p.o->'vr') = 'object' then coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', vm.id, 'variant', vm.variant, 'price', vm.price_peninsular,
                      'rebate', case when (p.o->'vr'->>vm.id::text) ~ '^\d{1,6}$' then (p.o->'vr'->>vm.id::text)::integer end)
                    order by vm.price_peninsular nulls last, vm.sort_order nulls last, vm.variant)
               from car_listings cl
               join new_car_models m on m.id = cl.new_car_model_id
               join new_car_models vm on vm.brand = m.brand and vm.model = m.model and vm.is_active
              where cl.id = p.card_id
           ), '[]'::jsonb) end as variants,
           -- OFFER-UNITS: the seller's units-left count and the day it was set; both null unless the offer has a valid pair.
           case when (p.o->>'units') ~ '^\d{1,2}$' and (p.o->>'ua') ~ '^\d{4}-\d{2}-\d{2}$' and pg_input_is_valid(p.o->>'ua', 'date')
                then (p.o->>'units')::integer end as units,
           case when (p.o->>'units') ~ '^\d{1,2}$' and (p.o->>'ua') ~ '^\d{4}-\d{2}-\d{2}$' and pg_input_is_valid(p.o->>'ua', 'date')
                then (p.o->>'ua')::date end as units_at,
           -- OFFER-TAGS: the seller's label key, null unless it is one of the list.
           case when (p.o->>'tag') = any (array['limited','last','rare','demand','yearend']) then p.o->>'tag' end as tag
      from picked p
      left join lateral public.get_agent_reply_time(p.id) r on true
     limit 1000
  ) q
  where q.rebate is not null or cardinality(q.gifts) > 0 or q.other is not null
$$;

commit;
