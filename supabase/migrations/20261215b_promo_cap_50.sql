-- BRAND-DEALS-WIZARD (owner 2026-12-15): a Premium advisor can sell 40+ models, so a page may hold up to 50 offers (was 12, queue said 40).
-- Same function as 20261215a_promo_cap_40.sql with ONE change: the promos count limit goes from 40 to 50 (the 24000-character cap on the
-- whole page_site stays; 50 offers are about 12500). Nothing else is touched (the model-name length 40 is a different limit and stays).
-- It carries the whole function, so it works whether or not 20261215a ran first; 20261215a becomes redundant once this runs.
-- QUEUED, NOT APPLIED: apply 00:00-09:00 MYT with nobody live (seller_live_state = 0), then flip DB_PROMO_CAP_50 to true in
-- src/utils/pageSite.js in the same release. Until then the app keeps its closed value. get_deals needs no change (it reads page_site through this).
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

commit;
