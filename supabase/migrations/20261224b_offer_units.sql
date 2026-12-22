-- OFFER-UNITS (owner 2026-12-21, "build an urgency badge, no pills, just like how she said, limited stock etc"): a seller can put
-- "units left" on a brand deal offer (Premium panel > Kereta > Tambah tawaran, components/offers/OfferSheet.jsx), and buyers read
-- "Unit terhad: baki N unit" on the seller page, the car page, the model page and /deals (src/utils/offerUrgency.js).
-- Storage stays in profiles.page_site.promos: each offer row gains two optional keys, `units` (1..99) and `ua` (YYYY-MM-DD, the
-- day the seller last set the count). No new table, no backfill; existing offers have neither key and read exactly as before.
--  1. _page_site_ok: the whole live function (20261216a, checked against pg_get_functiondef on 2026-12-21) with ONE change:
--     `units` + `ua` are checked inside the promo loop. Today the function ignores unknown keys, so this is what makes the
--     count trustworthy enough to show in public.
--  2. get_deals(): two new columns at the END, `units integer` and `units_at date` (null unless the offer has a valid pair).
--     Changing a RETURNS TABLE needs drop + create, so the revoke/grant pair is run again (the /deals page is public).
-- APPLIED 2026-12-21 ~10:57 MYT on the owner's word ("Apply the database now. No one is live."); checks after: one row each,
-- get_deals anon+authenticated true, _page_site_ok anon false, get_deals count 37 before and after, 0 page_sites failing.
-- DB_OFFER_UNITS flipped to true in src/utils/pageSite.js right after.
-- Rollback: re-run the two function bodies from 20261216a_variant_rebates.sql (the units keys then stay in the JSON, unread).

begin;


create or replace function public._page_site_ok(p jsonb)
returns boolean
language plpgsql stable
set search_path to 'public'
as $$
declare
  e jsonb;
  ids text[] := array['promos','models','cars','calculator','delivery','handover','steps','book','faq'];
  gift_ids text[] := array['tint','dashcam','fuel','service','coating','cover','mats','insurance','roadtax','warranty'];
  k text;
  t text;
begin
  if p is null then return true; end if;
  if jsonb_typeof(p) <> 'object' then return false; end if;
  if length(p::text) > 32000 then return false; end if;
  if coalesce(p->>'v', '1') <> '1' then return false; end if;

  if p ? 'order' then
    if jsonb_typeof(p->'order') <> 'array' or jsonb_array_length(p->'order') > 9 then return false; end if;
    for t in select jsonb_array_elements_text(p->'order') loop
      if not (t = any(ids)) then return false; end if;
    end loop;
  end if;
  if p ? 'off' then
    if jsonb_typeof(p->'off') <> 'array' or jsonb_array_length(p->'off') > 9 then return false; end if;
    for t in select jsonb_array_elements_text(p->'off') loop
      if not (t = any(ids)) then return false; end if;
    end loop;
  end if;

  if p ? 'promos' then
    if jsonb_typeof(p->'promos') <> 'array' or jsonb_array_length(p->'promos') > 50 then return false; end if;
    for e in select * from jsonb_array_elements(p->'promos') loop
      if jsonb_typeof(e) <> 'object' then return false; end if;
      if coalesce(length(btrim(e->>'model')), 0) not between 1 and 40 then return false; end if;
      if coalesce(length(e->>'text'), 0) > 80 then return false; end if;
      if (e->>'until') is null or (e->>'until') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
      begin perform (e->>'until')::date; exception when others then return false; end;
      if (e->>'until')::date > (now() at time zone 'Asia/Kuala_Lumpur')::date + 120 then return false; end if;
      if e ? 'price' and not ((e->>'price') ~ '^\d{1,7}$' and (e->>'price')::numeric between 1 and 2000000) then return false; end if;
      if regexp_replace(coalesce(e->>'model','') || coalesce(e->>'text',''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then return false; end if;
      -- OFFERS-1: brand, rebate (RM) and gifts from the fixed list. Drevo Deals reads these in public, so they are checked here too.
      if e ? 'brand' then
        if jsonb_typeof(e->'brand') <> 'string' or length(e->>'brand') > 30 then return false; end if;
        if regexp_replace(e->>'brand', '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then return false; end if;
      end if;
      if e ? 'rebate' and not ((e->>'rebate') ~ '^\d{1,6}$' and (e->>'rebate')::numeric between 1 and 100000) then return false; end if;
      if e ? 'gifts' then
        if jsonb_typeof(e->'gifts') <> 'array' or jsonb_array_length(e->'gifts') > 10 then return false; end if;
        for t in select jsonb_array_elements_text(e->'gifts') loop
          if not (t = any(gift_ids)) then return false; end if;
        end loop;
        if (select count(distinct g) from jsonb_array_elements_text(e->'gifts') g) <> jsonb_array_length(e->'gifts') then return false; end if;
      end if;
      -- VARIANT-REBATES: an optional map { "<new_car_models.id>": RM } = the dealership's rebate per variant, as the advisor
      -- fills it in. 1 to 8 variants, lower-case uuid keys, whole RM 1..100000. The ids are NOT checked against new_car_models
      -- here: a variant deactivated later would fail the whole page and drop the seller from get_deals (get_deals skips
      -- unknown and inactive ids instead). When a map is set, `rebate` must be there and hold the highest amount in it, so
      -- every reader that only knows `rebate` (the sort, an older app) shows the top figure.
      if e ? 'vr' then
        if jsonb_typeof(e->'vr') <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(e->'vr')) not between 1 and 8 then return false; end if;
        if exists (
          select 1 from jsonb_each(e->'vr') v
           where v.key !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              or jsonb_typeof(v.value) <> 'number'
              or (case when (v.value #>> '{}') ~ '^\d{1,6}$' then (v.value #>> '{}')::int between 1 and 100000 else false end) is not true
        ) then return false; end if;
        if not (e ? 'rebate') then return false; end if;
        if (e->>'rebate')::int <> (select max((v.value #>> '{}')::int) from jsonb_each(e->'vr') v) then return false; end if;
      end if;
      -- OFFER-UNITS: the seller's own count of units left on this offer, a whole number 1..99, and `ua`, the day she last set
      -- it (YYYY-MM-DD, not in the future: one day of slack for a phone clock). A count never travels without its day, so the
      -- page can say "updated <day>" on an old count. A day with no count is refused too.
      if e ? 'units' then
        if jsonb_typeof(e->'units') <> 'number' or (e->>'units') !~ '^\d{1,2}$' or (e->>'units')::int not between 1 and 99 then return false; end if;
        if (e->>'ua') is null or (e->>'ua') !~ '^\d{4}-\d{2}-\d{2}$' or not pg_input_is_valid(e->>'ua', 'date') then return false; end if;
        if (e->>'ua')::date > (now() at time zone 'Asia/Kuala_Lumpur')::date + 1 then return false; end if;
      elsif e ? 'ua' then
        return false;
      end if;
    end loop;
  end if;

  if p ? 'notes' then
    if jsonb_typeof(p->'notes') <> 'array' or jsonb_array_length(p->'notes') > 12 then return false; end if;
    for e in select * from jsonb_array_elements(p->'notes') loop
      if jsonb_typeof(e) <> 'object' then return false; end if;
      if coalesce(length(btrim(e->>'model')), 0) not between 1 and 40 then return false; end if;
      if coalesce(length(btrim(e->>'text')), 0) not between 1 and 160 then return false; end if;
      if regexp_replace(coalesce(e->>'model','') || coalesce(e->>'text',''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then return false; end if;
    end loop;
  end if;

  if p ? 'delivery' then
    if jsonb_typeof(p->'delivery') <> 'object' then return false; end if;
    if coalesce(length(p->'delivery'->>'base'), 0) > 40 then return false; end if;
    if p->'delivery' ? 'items' then
      if jsonb_typeof(p->'delivery'->'items') <> 'array' or jsonb_array_length(p->'delivery'->'items') > 12 then return false; end if;
      for e in select * from jsonb_array_elements(p->'delivery'->'items') loop
        if jsonb_typeof(e) <> 'object' then return false; end if;
        if coalesce(length(btrim(e->>'town')), 0) not between 1 and 40 then return false; end if;
        if not ((e->>'km') ~ '^\d{1,4}$' and (e->>'km')::int between 1 and 3000) then return false; end if;
        if e ? 'min' and not ((e->>'min') ~ '^\d{1,4}$' and (e->>'min')::int between 1 and 2880) then return false; end if;
        if regexp_replace(coalesce(e->>'town',''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then return false; end if;
      end loop;
    end if;
  end if;

  -- PAGE-SITE 3 (2026-11-26): handover checklist + buying steps (title <= 60, line <= 200, 8 each),
  -- FAQ (10, q <= 120, a <= 500), the seller's own rankings (6, month + rank 1..99, labelled
  -- "as stated by" on the page: Drevo cannot check them), best sellers (80). Booking times are the seller's Availability (get_booking_slots), not stored here.
  foreach k in array array['handover','steps'] loop
    if p ? k then
      if jsonb_typeof(p->k) <> 'array' or jsonb_array_length(p->k) > 8 then return false; end if;
      for e in select * from jsonb_array_elements(p->k) loop
        if jsonb_typeof(e) <> 'object' then return false; end if;
        if coalesce(length(btrim(e->>'t')), 0) not between 1 and 60 then return false; end if;
        if coalesce(length(e->>'d'), 0) > 200 then return false; end if;
        if regexp_replace(coalesce(e->>'t','') || coalesce(e->>'d',''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then return false; end if;
      end loop;
    end if;
  end loop;
  if p ? 'faq' then
    if jsonb_typeof(p->'faq') <> 'array' or jsonb_array_length(p->'faq') > 10 then return false; end if;
    for e in select * from jsonb_array_elements(p->'faq') loop
      if jsonb_typeof(e) <> 'object' then return false; end if;
      if coalesce(length(btrim(e->>'q')), 0) not between 1 and 120 then return false; end if;
      if coalesce(length(btrim(e->>'a')), 0) not between 1 and 500 then return false; end if;
      if regexp_replace(coalesce(e->>'q','') || coalesce(e->>'a',''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then return false; end if;
    end loop;
  end if;
  if p ? 'ranks' then
    if jsonb_typeof(p->'ranks') <> 'array' or jsonb_array_length(p->'ranks') > 6 then return false; end if;
    for e in select * from jsonb_array_elements(p->'ranks') loop
      if jsonb_typeof(e) <> 'object' then return false; end if;
      if coalesce(e->>'m', '') !~ '^\d{4}-(0[1-9]|1[0-2])$' then return false; end if;
      if (e->>'m') > to_char(now() at time zone 'Asia/Kuala_Lumpur', 'YYYY-MM') then return false; end if;
      if not ((e->>'n') ~ '^\d{1,2}$' and (e->>'n')::int between 1 and 99) then return false; end if;
    end loop;
  end if;
  if coalesce(length(p->>'rankTitle'), 0) > 60 or coalesce(length(p->>'best'), 0) > 80 then return false; end if;
  if regexp_replace(coalesce(p->>'rankTitle','') || coalesce(p->>'best',''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then return false; end if;
  return true;
end;
$$;

drop function if exists public.get_deals();

create function public.get_deals()
returns table (
  brand text, model text, rebate integer, gifts text[], other text, until date,
  slug text, full_name text, avatar_url text, city text, state text,
  is_verified boolean, has_whatsapp boolean, card_id uuid, card_slug text,
  reply_median_minutes integer, reply_samples integer,
  variants jsonb,
  units integer, units_at date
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
                then (o.value->>'until')::date end >= (now() at time zone 'Asia/Kuala_Lumpur')::date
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
                then (p.o->>'ua')::date end as units_at
      from picked p
      left join lateral public.get_agent_reply_time(p.id) r on true
     limit 1000
  ) q
  where q.rebate is not null or cardinality(q.gifts) > 0 or q.other is not null
$$;

-- Supabase grants new functions to anon directly: revoke, then grant on purpose (the /deals page is public).
revoke all on function public.get_deals() from public, anon, authenticated;
grant execute on function public.get_deals() to anon, authenticated;

commit;

-- AFTER applying (read-only checks), in this order:
--   select oid::regprocedure from pg_proc where proname in ('_page_site_ok', 'get_deals');          -- ONE row each
--   select has_function_privilege('anon', 'public.get_deals()', 'execute'),
--          has_function_privilege('authenticated', 'public.get_deals()', 'execute');                -- true, true
--   select has_function_privilege('anon', 'public._page_site_ok(jsonb)', 'execute');                -- false
--   select count(*) from public.get_deals();                                                        -- same count as before
--   select count(*) from profiles where page_site is not null and not public._page_site_ok(page_site);  -- same as before (0 expected)
--   select units, units_at from public.get_deals() limit 3;                                         -- nulls until a seller sets one
--   then run get_advisors (security) and say the result.
