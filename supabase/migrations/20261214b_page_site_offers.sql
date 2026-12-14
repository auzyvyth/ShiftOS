-- OFFERS-1 (owner 2026-12-14). Part 1: a promo may carry a brand, a rebate in RM and gifts from ONE fixed list, so Drevo Deals can
-- compare advisors on the same car. Replaces `_page_site_ok` (same signature, so no second overload). The body is the LIVE
-- function read on 2026-12-14 plus the three checks marked OFFERS-1; nothing else changed. The gift list must equal
-- GIFT_KEYS in src/utils/pageSite.js and GIFTS in src/components/offers/offerIcons.jsx.
-- Part 2 (below): get_deals(), the public read behind /deals. ONE migration so the API freezes once.
-- APPLIED 2026-12-14 ~12:15 MYT on the owner's request (nobody live: seller_live_state = 0). ONE migration. Checks after: one overload each, anon + authenticated can run get_deals, anon cannot run _page_site_ok, get_advisors (security) shows nothing new for these two.
-- Safe before the app ships: existing pages have no rebate / gifts / brand, so every saved value still passes.
-- After it: `select oid::regprocedure from pg_proc where proname = '_page_site_ok';` must return ONE row.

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
  if length(p::text) > 24000 then return false; end if;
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
    if jsonb_typeof(p->'promos') <> 'array' or jsonb_array_length(p->'promos') > 12 then return false; end if;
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

revoke all on function public._page_site_ok(jsonb) from public, anon, authenticated;

-- ==== DREVO DEALS: get_deals() (OFFERS-1, step 2 of the handoff) =====================================================
-- The ONE public read behind /deals. Returns only: live, standalone Premium advisors (not linked salesmen), offers that
-- have not ended (Malaysia date), per offer the brand + model of a model card the advisor really lists, the rebate, gifts
-- from the fixed list, one free line, the PUBLIC name (the slug, as everywhere else: public_seller_name), town, the verified
-- tick, a yes/no "has WhatsApp" and the measured reply time (get_agent_reply_time). NEVER a phone number: WhatsApp goes
-- through sellerWaUrl -> /api/wa (CDP-3). It checks the stored page_site itself (_page_site_ok), because profiles.page_site
-- has no CHECK constraint; every value is re-cleaned on the way out (gift keys on the list, rebate digits only, a phone-like
-- line dropped, an unlisted model dropped, one offer per advisor per model, an offer with nothing in it dropped).
-- Tested 2026-12-14 as a plain SELECT against live data with made-up offers: expired, duplicate, unlisted model, wrong
-- brand, junk gift key, phone-like line, empty offer. The function itself has NOT been created yet (DDL window).
create or replace function public.get_deals()
returns table (
  brand text, model text, rebate integer, gifts text[], other text, until date,
  slug text, full_name text, avatar_url text, city text, state text,
  is_verified boolean, has_whatsapp boolean, card_id uuid, card_slug text,
  reply_median_minutes integer, reply_samples integer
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
           r.median_minutes, r.samples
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
--   select * from public.get_deals() limit 3;                                                       -- no phone column
--   then run get_advisors (security) and say the result.
