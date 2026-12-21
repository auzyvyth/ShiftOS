-- MULTI-BRAND (owner, 2026-12-21): a seller can sell up to 4 new-car brands, and shows on
-- EVERY new-car model page of each of them ("if a seller have 2 4 brands, just let every
-- new car display their name").  NOT APPLIED YET: run only on the owner's word, 00:00-09:00 MYT.
--
-- Why the Hyundai Staria page said "no advisor": get_new_model_advisors() matched ONE brand,
-- profiles.new_car_brand. A seller who sells Hyundai and Jetour had Jetour saved there, so
-- the Hyundai pages hid them, even with a live Staria card on their page.
--
-- Where this connects:
--   profiles.new_car_brands (text[], max 4)  <- written by Settings > New cars (MyNewModels.jsx),
--                                               Add car > New (CarKindChooser.jsx) and signup
--                                               (SalesmanOnboarding.jsx via utils/sellsHow.js).
--                                               Read in the browser by hooks/useSellerBrands.js.
--   profiles.new_car_brand (unchanged)       =  the MAIN brand, always new_car_brands[1]. Everything
--                                               that only knows one brand keeps reading it
--                                               (seedBrandCards, startLook, advisor hubs, console).
--   trg_profile_brands_sync (below)          -> keeps the two in step, whoever writes.
--   get_new_model_advisors()                 -> NewCarModelPage.jsx "Advisors who sell it".
--                                               A seller shows when the page's brand is in
--                                               new_car_brands; their card for the model is
--                                               used when they have one (offer, card link),
--                                               otherwise the row links to their page.
--   new_car_card_fill() (trigger)            -> a model card may be of any brand in the list.
--   new_car_add_cards(p_models, p_brand)     -> p_brand picks which of the seller's brands; left
--                                               out = the main brand, exactly as before.
--   _find_me_seller_matches()                -> Find me (new car) alerts reach every brand's sellers.
--
-- Safe order: the app code works before AND after this runs (it falls back to new_car_brand
-- alone), but adding a second brand only saves once this has run.
--
-- Undo: put back the earlier bodies (get_new_model_advisors: 20261128b_public_seller_name.sql;
-- new_car_card_fill, new_car_add_cards(text[]), _find_me_seller_matches: their earlier migrations,
-- one line each differs), drop trg_profile_brands_sync, then drop column new_car_brands.

begin;

-- 1. The list. NOT NULL with a constant default does not rewrite the table.
alter table public.profiles add column if not exists new_car_brands text[] not null default '{}';

comment on column public.profiles.new_car_brands is
  'MULTI-BRAND: every new-car brand this seller sells (max 4). new_car_brands[1] = new_car_brand (the main brand); kept in step by trg_profile_brands_sync.';

-- 2. Keep new_car_brand and new_car_brands in step.
--    - The LIST was changed (Settings): the main brand follows it (first item if the main was removed).
--    - The MAIN brand was set (signup, console, old app code): it joins the list, first.
--    - Main brand cleared (broker only / private): the list is cleared too.
--    Blanks and repeats are dropped; the order the seller picked is kept.
create or replace function public.profile_brands_sync()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.new_car_brands := coalesce((
    select array_agg(b order by first_at)
      from (select btrim(u.b) as b, min(u.i) as first_at
              from unnest(coalesce(new.new_car_brands, '{}'::text[])) with ordinality as u(b, i)
             where nullif(btrim(u.b), '') is not null
             group by btrim(u.b)) x), '{}'::text[]);

  if tg_op = 'UPDATE'
     and new.new_car_brands is distinct from old.new_car_brands
     and new.new_car_brand is not distinct from old.new_car_brand then
    if new.new_car_brand is null or not (new.new_car_brand = any(new.new_car_brands)) then
      new.new_car_brand := new.new_car_brands[1];
    end if;
  elsif new.new_car_brand is null then
    new.new_car_brands := '{}'::text[];
  elsif not (new.new_car_brand = any(new.new_car_brands)) then
    new.new_car_brands := array_prepend(new.new_car_brand, new.new_car_brands);
  end if;
  return new;
end $$;

drop trigger if exists trg_profile_brands_sync on public.profiles;
create trigger trg_profile_brands_sync
  before insert or update of new_car_brand, new_car_brands on public.profiles
  for each row execute function public.profile_brands_sync();

-- 3. Existing sellers: their current brand first, then the brands of the model cards already
--    live on their page (most cards first), at most 4. Nobody loses the brand they have now.
update public.profiles p
   set new_car_brands = x.brands
  from (
    select p2.id,
           (array_prepend(p2.new_car_brand,
              coalesce(array_agg(c.brand order by c.n desc, c.brand)
                         filter (where c.brand <> p2.new_car_brand), '{}'::text[])))[1:4] as brands
      from public.profiles p2
      left join (
        select c.dealer_id, m.brand, count(*) as n
          from public.car_listings c
          join public.public_car_listings pc on pc.id = c.id
          join public.new_car_models m on m.id = c.new_car_model_id
         where not c.new_car_unit
         group by c.dealer_id, m.brand
      ) c on c.dealer_id = p2.id
     where p2.new_car_brand is not null
     group by p2.id, p2.new_car_brand
  ) x
 where x.id = p.id;

-- 4. Only real price-list brands, at most 4. Keep this list the same as profiles_new_car_brand_check.
alter table public.profiles drop constraint if exists profiles_new_car_brands_check;
alter table public.profiles add constraint profiles_new_car_brands_check check (
  cardinality(new_car_brands) <= 4
  and new_car_brands <@ array['Proton','Perodua','Toyota','BYD','Honda','Jaecoo','Hyundai','Jetour']::text[]
);

-- 5. Sitemap lastmod (SEO-HUBS): a change of brands is a change to the public page.
create or replace function public.profile_public_touch()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if (new.full_name, new.slug, new.avatar_url, new.cover_url, new.bio, new.job_title,
      new.dealership, new.new_car_brand, new.new_car_brands, new.city, new.state, new.areas_covered,
      new.specializations)
     is distinct from
     (old.full_name, old.slug, old.avatar_url, old.cover_url, old.bio, old.job_title,
      old.dealership, old.new_car_brand, old.new_car_brands, old.city, old.state, old.areas_covered,
      old.specializations)
  then
    new.profile_updated_at := now();
  else
    new.profile_updated_at := old.profile_updated_at;
  end if;
  return new;
end;
$$;

-- 6. "Advisors who sell it" on /new-cars/{brand}/{model}: every seller of the brand.
--    Same columns and order as before. The card is now optional (left join): card_id/card_slug
--    are null for a seller with no card for this model, and the page links to their mini page.
--    Sellers with a card for the model come first after verified ones, inside the 50 cap.
create or replace function public.get_new_model_advisors(p_brand text, p_model text)
returns table(slug text, full_name text, avatar_url text, city text, state text, is_verified boolean, has_whatsapp boolean, price_zone text, reply_median_minutes integer, reply_samples integer, variants_sold integer, card_id uuid, card_slug text)
language sql stable security definer
set search_path to 'public'
as $function$
  with live as (
    select p.*, coalesce(v.n, 0) as variants_sold, v.card_id, v.card_slug
      from profiles p
      left join lateral (
        select count(*) over ()::int as n, pc.id as card_id, pc.slug as card_slug
          from public_car_listings pc
          join car_listings c on c.id = pc.id
          join new_car_models m on m.id = c.new_car_model_id
         where c.dealer_id = p.id and not c.new_car_unit
           and m.brand = p_brand and m.model = p_model
         order by c.created_at desc
         limit 1
      ) v on true
     where p_brand = any(p.new_car_brands)
       and exists (select 1 from new_car_models nm where nm.brand = p_brand and nm.model = p_model and nm.is_active)
       and coalesce(p.seller_type, 'broker') <> 'private'
       and p.role = 'salesman' and p.slug is not null
       and p.is_active = true and p.approval_status = 'approved'
       and p.suspended_at is null
       and coalesce(p.account_status, 'active') <> 'deleted'
       and p.deleted_at is null
     order by coalesce(p.is_verified, false) desc, (v.card_id is not null) desc, p.full_name
     limit 50
  )
  select l.slug, public.public_seller_name(l.full_name, l.slug, l.dealer_id), l.avatar_url, l.city, l.state,
         coalesce(l.is_verified, false),
         coalesce(nullif(btrim(l.whatsapp_number), ''), nullif(btrim(l.phone), '')) is not null,
         new_car_price_zone(l.state, l.city),
         r.median_minutes, r.samples, l.variants_sold, l.card_id, l.card_slug
    from live l
    left join lateral get_agent_reply_time(l.id) r on true
   order by coalesce(l.is_verified, false) desc,
            case when coalesce(r.samples, 0) >= 5 then r.median_minutes end asc nulls last,
            l.slug;
$function$;

-- 7. A model card may be of any of the seller's brands (was: only new_car_brand).
--    Identical to the live function except the one brand check, marked MULTI-BRAND.
create or replace function public.new_car_card_fill()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  m new_car_models%rowtype; a new_car_models%rowtype; p profiles%rowtype;
  v_zone text; v_price numeric;
begin
  if tg_op = 'UPDATE' and new.new_car_unit is distinct from old.new_car_unit then
    raise exception 'new_car_card_locked' using hint = 'Make a new card instead.';
  end if;
  if new.new_car_unit then
    if tg_op = 'INSERT' and (new.new_car_model_id is null
       or coalesce(current_setting('app.new_car_unit', true), '') <> 'on') then
      raise exception 'new_car_unit_server_only';
    end if;
    return new;
  end if;
  if new.new_car_model_id is null then return new; end if;
  select * into m from new_car_models where id = new.new_car_model_id;
  if tg_op = 'UPDATE' then
    select * into a from new_car_models where id = old.new_car_model_id;
    if m.id is null or a.id is null or m.brand <> a.brand or m.model <> a.model then
      raise exception 'new_car_card_locked' using hint = 'Make a new card instead of changing the model.';
    end if;
    if new.status = 'sold' and old.status is distinct from 'sold' then
      new.status := old.status; new.sold_at := old.sold_at;
    end if;
    if new.status = 'archived' then return new; end if;
  end if;
  select * into p from profiles where id = new.dealer_id;
  if tg_op = 'INSERT' then
    if m.id is null or not m.is_active then raise exception 'new_car_model_unavailable'; end if;
    -- MULTI-BRAND: any brand in the seller's list (new_car_brands always holds new_car_brand).
    if not (m.brand = any(coalesce(p.new_car_brands, '{}'::text[]))) then raise exception 'new_car_wrong_brand'; end if;
  end if;
  v_zone := new_car_price_zone(p.state, p.city);
  select mm.* into a from new_car_models mm
   where mm.brand = m.brand and mm.model = m.model and mm.is_active
     and new_car_zone_price(mm, v_zone) is not null
   order by new_car_zone_price(mm, v_zone), mm.sort_order limit 1;
  if a.id is null then
    if tg_op = 'UPDATE' then return new; end if;
    raise exception 'new_car_no_price_for_zone' using hint = 'No official price for your area yet.';
  end if;
  v_price := new_car_zone_price(a, v_zone);
  new.new_car_model_id := a.id; new.new_car_card_id := null;
  new.brand := a.brand; new.model := a.model; new.variant := null;
  new.selling_price := v_price; new.condition := 'new'; new.is_recon := false; new.mileage := 0;
  new.year := coalesce(new.year, extract(year from current_date)::int);
  new.body_type := coalesce(a.body_type, new.body_type);
  new.fuel_type := coalesce(a.fuel_type, new.fuel_type);
  new.transmission := coalesce(a.transmission, new.transmission);
  if new.slug is null or new.slug = '' then
    new.slug := slugify(new.brand || ' ' || new.model || ' ' || new.year::text)
                || '-' || left(replace(new.id::text, '-', ''), 4);
  end if;
  return new;
end $function$;

-- 8. Model cards for any of the seller's brands. p_brand left out = the main brand (old callers).
--    Same body as before with v_brand in place of p.new_car_brand.
drop function if exists public.new_car_add_cards(text[]);
create function public.new_car_add_cards(p_models text[], p_brand text default null)
returns table(model text, result text)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  p profiles%rowtype;
  v_brand text;
  v_dealer uuid;
  v_model text;
  v_imgs text[];
  v_mid uuid;
  v_price numeric;
begin
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not_signed_in';
  end if;
  select * into p from profiles where id = v_uid;
  if p.new_car_brand is null then raise exception 'new_car_no_brand'; end if;
  v_brand := coalesce(nullif(btrim(p_brand), ''), p.new_car_brand);
  if not (v_brand = any(coalesce(p.new_car_brands, '{}'::text[]))) then raise exception 'new_car_wrong_brand'; end if;
  v_dealer := get_my_dealer_id();

  for v_model in
    select distinct m from unnest(coalesce(p_models, '{}')) m where btrim(m) <> '' limit 30
  loop
    model := v_model;
    select images into v_imgs from new_car_model_media mm
     where mm.brand = v_brand and mm.model = v_model;
    select id, price_peninsular into v_mid, v_price from new_car_models nm
     where nm.brand = v_brand and nm.model = v_model and nm.is_active
     order by nm.price_peninsular limit 1;

    if v_imgs is null then result := 'no_photos';
    elsif v_mid is null then result := 'unavailable';
    elsif exists (select 1 from car_listings c
                   where c.dealer_id = v_dealer and c.brand = v_brand and c.model = v_model
                     and c.new_car_model_id is not null and not c.new_car_unit
                     and c.status <> all (array['sold','archived'])) then
      result := 'already_listed';
    else
      begin
        perform set_config('app.stock_cards', 'on', true);
        insert into car_listings (dealer_id, assigned_to, new_car_model_id, brand, model,
                                  selling_price, condition, state, city, status, images, stock_photos)
        values (v_dealer, v_uid, v_mid, v_brand, v_model,
                v_price, 'new', p.state, p.city, 'available', v_imgs, true);
        perform set_config('app.stock_cards', '', true);
        result := 'added';
      exception
        when unique_violation then result := 'already_listed';
        when others then
          result := case
            when sqlerrm = 'new_car_no_price_for_zone' then 'no_price_for_area'
            when sqlerrm ~ '^[a-z_]+$' then sqlerrm
            else 'error'
          end;
      end;
    end if;
    return next;
  end loop;
end $function$;

-- Same grants as the old function had: signed-in sellers only.
revoke all on function public.new_car_add_cards(text[], text) from public, anon;
grant execute on function public.new_car_add_cards(text[], text) to authenticated, service_role;

-- 9. Find me (new car) alerts: a seller matches any brand in their list.
create or replace function public._find_me_seller_matches(p_seller uuid, p_brand text, p_condition text)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select exists (
    select 1 from public.profiles s
     where s.id = p_seller
       and s.role in ('salesman', 'dealer', 'owner')
       and s.approval_status = 'approved' and s.is_active is true
       and coalesce(s.account_status, 'active') = 'active' and s.deleted_at is null
       and (
         (coalesce(p_condition, 'new') = 'new' and s.role = 'salesman'
            and exists (select 1 from unnest(coalesce(s.new_car_brands, '{}'::text[])) b
                         where lower(btrim(b)) = lower(btrim(coalesce(p_brand, '')))))
         or exists (select 1 from public.car_listings c
                     where c.dealer_id = s.id and c.status = 'available'
                       and lower(btrim(coalesce(c.brand, ''))) = lower(btrim(coalesce(p_brand, '')))
                       and (p_condition is null
                            or (p_condition = 'new'  and c.condition = 'new')
                            or (p_condition = 'used' and coalesce(c.condition, 'used') <> 'new')))
       )
  );
$function$;

commit;

-- Check afterwards (read only):
--   select slug, new_car_brand, new_car_brands from profiles where cardinality(new_car_brands) > 1 order by slug;
--   select slug from get_new_model_advisors('Hyundai', 'Staria');   -- jassyun should be listed
