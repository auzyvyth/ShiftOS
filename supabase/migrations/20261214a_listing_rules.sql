-- LISTING-RULES (owner, 2026-12-14): fixed words for the car fields buyers filter on, and the
-- listing rules closed so every way of saving a car goes through them.
-- QUEUED: apply after midnight MYT with nobody live (CLAUDE.md "DB migrations"). ONE migration.
--
-- What it does, in plain words:
--   1. Two new columns: `condition_grade` (the dealer's Excellent / Good / Fair / Needs work,
--      which AddCarForm used to write into `condition`) and `reviewed_at` (stamped when the
--      platform approves a seller's car).
--   2. Cleans every row: transmission -> Auto / Manual, condition -> used / recon / new,
--      fuel -> 5 words, body -> 6 words. Car-catalogue detail ("7-speed DCT") stays on
--      `new_car_models`; only the listing gets the plain word.
--   3. A last-in-line trigger cleans the same fields on every save, so an old open tab that
--      still sends "Good" or "CVT" saves fine instead of hitting the checks below. It also
--      keeps sellers off columns they should not set.
--   4. Check constraints on those fields and on `status` (it accepted any text).
--   5. Review rule rewritten in one place (seller cars go public through review).
--   6. Plan limit rewritten in one place (every move into a counted status is counted).
-- JS mirror of the word rules: src/utils/carFormOptions.js (npm run test:listingvalues).
-- JS mirror of the plan limit: src/utils/listingCap.js (npm run test:listingcap).

begin;

-- 1. Columns ---------------------------------------------------------------------------------
alter table public.car_listings
  add column if not exists condition_grade text,
  add column if not exists reviewed_at timestamptz;

comment on column public.car_listings.condition_grade is
  'Dealer''s own grade of the car (Excellent/Good/Fair/Needs work). Not a buyer filter. LISTING-RULES 2026-12-14.';
comment on column public.car_listings.reviewed_at is
  'When the platform approved this car. Only the platform or the server sets it (listing_values_guard). LISTING-RULES 2026-12-14.';

-- 2. Word rules (same as src/utils/carFormOptions.js) ---------------------------------------
create or replace function public.listing_norm_transmission(p text)
returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case
    when p is null or btrim(p) = '' then null
    when lower(btrim(p)) ~ '(manual|^m$|^mt$|\d\s*-?\s*mt\M|^\d-?speed\s+m)' then 'Manual'
    when lower(btrim(p)) ~ '(auto|cvt|dct|dsg|^a$|^at$|\d\s*-?\s*at\M|amt|tiptronic|steptronic|speed|single|direct drive|reduction)' then 'Auto'
    else null end
$$;

create or replace function public.listing_norm_condition(p text, p_is_recon boolean)
returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case
    when lower(btrim(coalesce(p, ''))) = 'new' then 'new'
    when lower(btrim(coalesce(p, ''))) like 'recon%' then 'recon'
    when lower(btrim(coalesce(p, ''))) = 'used' then 'used'
    when coalesce(p_is_recon, false) then 'recon'
    when btrim(coalesce(p, '')) <> '' then 'used'
    else null end
$$;

create or replace function public.listing_norm_grade(p text)
returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case lower(btrim(coalesce(p, '')))
    when 'excellent' then 'Excellent' when 'good' then 'Good'
    when 'fair' then 'Fair' when 'needs work' then 'Needs work'
    else null end
$$;

create or replace function public.listing_norm_fuel(p text)
returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case
    when p is null or btrim(p) = '' then null
    when lower(p) ~ '(plug|phev)' then 'Plug-in hybrid'
    when lower(p) ~ '(hybrid|hev)' then 'Hybrid'
    when lower(btrim(p)) ~ '(electric|^ev$|^bev$)' then 'Electric'
    when lower(p) ~ 'diesel' then 'Diesel'
    when lower(btrim(p)) ~ '(petrol|gasoline|^gas$|benzin)' then 'Petrol'
    else null end
$$;

create or replace function public.listing_norm_body(p text)
returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case
    when p is null or btrim(p) = '' then null
    when lower(btrim(p)) = 'sedan' then 'Sedan'
    when lower(btrim(p)) = 'suv' then 'SUV'
    when lower(btrim(p)) = 'mpv' then 'MPV'
    when lower(btrim(p)) = 'hatchback' then 'Hatchback'
    when lower(btrim(p)) = 'coupe' then 'Coupe'
    when lower(btrim(p)) = 'pickup' then 'Pickup'
    when lower(p) ~ '(convertible|cabrio|roadster|sports)' then 'Coupe'
    when lower(p) ~ '(pick-?up|truck)' then 'Pickup'
    when lower(p) ~ '(minivan|van|people)' then 'MPV'
    when lower(p) ~ 'hatch' then 'Hatchback'
    when lower(p) ~ '(suv|crossover)' then 'SUV'
    else null end
$$;

revoke all on function public.listing_norm_transmission(text) from public, anon;
revoke all on function public.listing_norm_condition(text, boolean) from public, anon;
revoke all on function public.listing_norm_grade(text) from public, anon;
revoke all on function public.listing_norm_fuel(text) from public, anon;
revoke all on function public.listing_norm_body(text) from public, anon;

-- 3. Clean every row, with the table's triggers off so 500 rows do not fire Telegram,
--    realtime, activity logs or bump updated_at. Then stamp reviewed_at on every car that
--    has already been public (it was approved under the old rules).
alter table public.car_listings disable trigger user;

update public.car_listings
   set condition_grade = coalesce(condition_grade, listing_norm_grade(condition))
 where listing_norm_grade(condition) is not null;

update public.car_listings set
  condition    = listing_norm_condition(condition, is_recon),
  transmission = listing_norm_transmission(transmission),
  fuel_type    = listing_norm_fuel(fuel_type),
  body_type    = listing_norm_body(body_type)
where condition    is distinct from listing_norm_condition(condition, is_recon)
   or transmission is distinct from listing_norm_transmission(transmission)
   or fuel_type    is distinct from listing_norm_fuel(fuel_type)
   or body_type    is distinct from listing_norm_body(body_type);

update public.car_listings
   set reviewed_at = coalesce(updated_at, created_at, now())
 where reviewed_at is null
   and status in ('active', 'available', 'reserved', 'sold', 'archived', 'unpublished');

alter table public.car_listings enable trigger user;

-- 4. The guard that runs LAST on every save (name sorts after trg_zzz_seller_car_review).
create or replace function public.listing_values_guard()
returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare
  v_grade text;
  v_platform boolean := auth.uid() is null or public.is_superadmin();
begin
  -- Fixed words. A grade typed into `condition` moves to `condition_grade`.
  v_grade := public.listing_norm_grade(new.condition);
  if v_grade is not null and new.condition_grade is null then new.condition_grade := v_grade; end if;
  new.condition       := public.listing_norm_condition(new.condition, new.is_recon);
  new.condition_grade := public.listing_norm_grade(new.condition_grade);
  new.transmission    := public.listing_norm_transmission(new.transmission);
  new.fuel_type       := public.listing_norm_fuel(new.fuel_type);
  new.body_type       := public.listing_norm_body(new.body_type);

  if not v_platform then
    -- Approval and listing date are the platform's, never the seller's.
    if tg_op = 'INSERT' then
      new.reviewed_at := null;
      new.created_at  := now();
    else
      new.reviewed_at := old.reviewed_at;
      new.created_at  := old.created_at;
    end if;
    -- A seller cannot write the reviewer's notes, nor a rejection reason (clearing it on resubmit is fine).
    if exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'salesman') then
      if tg_op = 'INSERT' then
        new.admin_notes := null;
        new.rejection_reason := null;
      else
        new.admin_notes := old.admin_notes;
        if new.rejection_reason is not null then new.rejection_reason := old.rejection_reason; end if;
      end if;
    end if;
  end if;
  return new;
end $$;

revoke all on function public.listing_values_guard() from public, anon, authenticated;

drop trigger if exists trg_zzzz_listing_values on public.car_listings;
create trigger trg_zzzz_listing_values
  before insert or update on public.car_listings
  for each row execute function public.listing_values_guard();

-- 5. Review rule. A seller's (role salesman) car may become public (active/available/reserved/sold)
--    only through review, whatever status it starts from. Two ways stay open, both for cars that
--    were already approved: edits of a public car, and bringing back an approved car that was
--    hidden or archived. Private / rejected / pending cars always go back to review, as before.
create or replace function public.enforce_seller_car_review()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_public constant text[] := array['active', 'available', 'reserved', 'sold'];
begin
  -- The platform (or the server) publishing a car is the review: stamp it.
  if (auth.uid() is null or public.is_superadmin())
     and new.status = any(v_public) and new.reviewed_at is null
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    new.reviewed_at := now();
  end if;
  if auth.uid() is null then return new; end if;
  if new.new_car_model_id is not null or coalesce(new.new_car_unit, false) then return new; end if;
  if not (new.status = any(v_public)) then return new; end if;
  if tg_op = 'UPDATE' and old.status = any(v_public) then return new; end if;
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'salesman') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.reviewed_at is not null and old.status in ('unpublished', 'archived') then
    return new;
  end if;
  new.status := 'pending_approval';
  return new;
end $$;

revoke all on function public.enforce_seller_car_review() from public, anon, authenticated;

-- 6. Plan limit on a status change: every move into a counted status is checked.
--    Undo sale (`undo_car_sale`, sets app.undo_sale) is a correction and passes.
create or replace function public.enforce_listing_cap_on_publish()
returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare v_cap int; v_active int;
begin
  if new.new_car_model_id is not null then return new; end if;
  if new.status in ('unpublished', 'sold', 'archived', 'private') then return new; end if;
  if old.status not in ('unpublished', 'sold', 'archived', 'private') then return new; end if;
  if coalesce(current_setting('app.undo_sale', true), '') = 'on' then return new; end if;
  select case
           when p.role = 'salesman' and p.plan::text = 'salesman_full' and p.dealer_id is null
                and not (coalesce(p.plan_expires_at > now(), false) or p.payment_status = 'received')
           then (select listing_cap from plan_config where plan = 'salesman_lite')
           else pc.listing_cap end
    into v_cap
    from profiles p join plan_config pc on pc.plan = p.plan::text
   where p.id = new.dealer_id;
  if v_cap is null then return new; end if;
  select count(*) into v_active from car_listings
   where dealer_id = new.dealer_id
     and status not in ('sold', 'archived', 'unpublished', 'private')
     and new_car_model_id is null and id != new.id;
  if v_active >= v_cap then
    raise exception 'listing_cap_exceeded' using hint = 'Upgrade your plan to add more listings',
      detail = format('active=%s cap=%s', v_active, v_cap);
  end if;
  return new;
end $$;

-- 7. Only known words from now on. NOT VALID first, then VALIDATE (the rows were cleaned above).
alter table public.car_listings
  add constraint car_listings_status_known check (status in
    ('active', 'available', 'reserved', 'sold', 'archived', 'unpublished', 'draft', 'pending_approval', 'rejected', 'private')) not valid,
  add constraint car_listings_transmission_known check (transmission is null or transmission in ('Auto', 'Manual')) not valid,
  add constraint car_listings_condition_known check (condition is null or condition in ('used', 'recon', 'new')) not valid,
  add constraint car_listings_condition_grade_known check (condition_grade is null or condition_grade in ('Excellent', 'Good', 'Fair', 'Needs work')) not valid,
  add constraint car_listings_fuel_known check (fuel_type is null or fuel_type in ('Petrol', 'Diesel', 'Hybrid', 'Plug-in hybrid', 'Electric')) not valid,
  add constraint car_listings_body_known check (body_type is null or body_type in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Coupe', 'Pickup')) not valid;

alter table public.car_listings validate constraint car_listings_status_known;
alter table public.car_listings validate constraint car_listings_transmission_known;
alter table public.car_listings validate constraint car_listings_condition_known;
alter table public.car_listings validate constraint car_listings_condition_grade_known;
alter table public.car_listings validate constraint car_listings_fuel_known;
alter table public.car_listings validate constraint car_listings_body_known;

commit;
