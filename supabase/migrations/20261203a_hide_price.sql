-- PRICE-HIDE (owner, 2026-12-02): a seller can hide a car's price from the public.
-- A dealership listing its stock on Drevo does not want prices shown; buyers see
-- "Contact seller for price" instead.
--
-- The price is hidden IN THE DATABASE, not only on screen: everything public reads
-- public_car_listings (or a definer function), so a hidden car's price never leaves
-- the server. Hiding it only in the UI would still send it to every browser.
--
-- Fields that give the price away are nulled for a hidden car: selling_price,
-- original_price, previous_price (the old "was" price), is_hot_deal, ai_captions
-- (captions quote the price). hide_price is appended as the last column.
-- Not allowed on a new-car model card (the brand's list price is public anyway).
-- QUEUED: apply after midnight MYT, nobody live.

begin;

alter table public.car_listings
  add column if not exists hide_price boolean not null default false;

alter table public.car_listings
  drop constraint if exists car_listings_hide_price_not_model;
alter table public.car_listings
  add constraint car_listings_hide_price_not_model
  check (not hide_price or new_car_model_id is null);

-- Same columns, same order, same types; only the price expressions change and
-- hide_price is appended, so CREATE OR REPLACE keeps every grant.
create or replace view public.public_car_listings as
 SELECT cl.id,
    cl.brand,
    cl.model,
    cl.variant,
    cl.year,
    cl.state,
    cl.mileage,
    cl.colour,
    cl.condition,
    cl.registration_date,
    cl.specs,
    cl.options,
    cl.features,
    CASE WHEN cl.hide_price THEN NULL::numeric ELSE cl.selling_price END AS selling_price,
    cl.images,
    cl.created_at,
    cl.transmission,
    cl.city,
    cl.body_type,
    cl.fuel_type,
    cl.status,
    cl.engine_cc,
    CASE WHEN cl.hide_price THEN NULL::numeric ELSE cl.previous_price END AS previous_price,
    CASE WHEN cl.hide_price THEN NULL::numeric ELSE cl.original_price END AS original_price,
    cl.dealer_id,
        CASE
            WHEN NULLIF(btrim(cl.vin_number, E' \t\r\n'::text), ''::text) IS NULL THEN NULL::text
            WHEN length(btrim(cl.vin_number, E' \t\r\n'::text)) <= 6 THEN repeat('•'::text, length(btrim(cl.vin_number, E' \t\r\n'::text)))
            ELSE "left"(btrim(cl.vin_number, E' \t\r\n'::text), '-6'::integer) || '••••••'::text
        END AS vin_number,
    cl.auction_grade,
    cl.interior_grade,
    cl.is_recon,
    cl.import_country,
    cl.damage_map,
    cl.local_reg_date,
    cl.auction_house,
    cl.chassis_status,
    cl.assigned_to,
    cl.slug,
    cl.video_url,
    cl.salesman_slug,
    ( SELECT COALESCE(array_agg(DISTINCT d.value ->> 'type'::text), ARRAY[]::text[]) AS "coalesce"
           FROM jsonb_array_elements(
                CASE
                    WHEN jsonb_typeof(cl.car_documents) = 'array'::text THEN cl.car_documents
                    ELSE '[]'::jsonb
                END) d(value)) AS document_types,
    cl.previous_owners,
    cl.road_tax_expiry,
    cl.loan_eligible,
    cl.warranty_months,
    cl.deposit_amount,
    CASE WHEN cl.hide_price THEN NULL ELSE cl.ai_captions END AS ai_captions,
    cl.financing_type,
    cl.payment_type,
    cl.dealer_perks,
    cl.canonical_variant,
    cl.description,
    cl.included_services,
    cl.horsepower,
    cl.doors,
    cl.seats,
    cl.co2_emissions,
    cl.fuel_consumption,
    cl.insurance_group,
    cl.acceleration,
    cl.top_speed,
    cl.boot_size,
    cl.safety_rating,
    cl.cylinders,
    mp.market_avg_price,
    mp.market_sample_count,
    su.puspakom_b5_date,
    su.puspakom_b7_date,
    ( SELECT pr.role
           FROM profiles pr
          WHERE pr.id = cl.dealer_id) AS seller_role,
    ( SELECT pr.is_verified
           FROM profiles pr
          WHERE pr.id = cl.dealer_id) AS dealer_is_verified,
    cl.docs_verified,
    cl.geran_status,
    cl.condition_declared_at,
    NOT cl.hide_price AND cl.original_price IS NOT NULL AND cl.original_price > 0::numeric AND cl.selling_price IS NOT NULL AND cl.selling_price > 0::numeric AND cl.selling_price <= (cl.original_price * 0.97) AS is_hot_deal,
    COALESCE(ss.sold_count, 0) AS seller_sold_count,
    cl.listing_title,
    cl.specs_overridden,
    ( SELECT pr.seller_type
           FROM profiles pr
          WHERE pr.id = cl.dealer_id) AS seller_type,
    cl.new_car_model_id IS NOT NULL AND NOT COALESCE(cl.new_car_unit, false) AS is_model_card,
    cl.stock_photos,
    cl.hide_price
   FROM car_listings cl
     LEFT JOIN market_price_stats mp ON lower(cl.brand) = mp.brand_key AND lower(cl.model) = mp.model_key AND floor(cl.year::numeric / 3::numeric) = mp.yr_bucket
     LEFT JOIN LATERAL ( SELECT s.puspakom_b5_date,
            s.puspakom_b7_date
           FROM stock_units s
          WHERE s.listing_id = cl.id
          ORDER BY s.created_at DESC
         LIMIT 1) su ON true
     LEFT JOIN seller_public_stats ss ON ss.seller_id = cl.dealer_id
  WHERE (cl.status = ANY (ARRAY['active'::text, 'available'::text, 'reserved'::text, 'sold'::text])) AND NOT (EXISTS ( SELECT 1
           FROM profiles pr
          WHERE pr.id = cl.dealer_id AND (pr.is_active = false OR pr.account_status = 'deleted'::text)));

-- Chat car cards: the seller side still sees the price, a buyer does not.
create or replace function public.chat_thread_cards(p_thread_id uuid)
 returns table(id uuid, slug text, brand text, model text, variant text, year integer, selling_price numeric, mileage integer, images text[], status text)
 language sql stable security definer
 set search_path to 'public'
as $function$
  select c.id, c.slug, c.brand, c.model, c.variant, c.year,
         case when c.hide_price and public.chat_thread_role(p_thread_id) = 'buyer'
              then null else c.selling_price end,
         c.mileage,
         case when c.images is null then null else c.images[1:1] end, c.status
    from public.car_listings c
   where public.chat_thread_role(p_thread_id) is not null
     and c.id in (select m.listing_id from public.chat_messages m
                   where m.thread_id = p_thread_id and m.listing_id is not null);
$function$;

-- The buyer's inbox (buyer-only function).
create or replace function public.get_my_chat_threads()
 returns table(thread_id uuid, listing_id uuid, status text, last_message_at timestamp with time zone, last_sender_role text, buyer_unread integer, last_preview text, car_slug text, car_brand text, car_model text, car_variant text, car_year integer, car_price numeric, car_image text, car_city text, car_state text, car_engine_cc integer, car_mileage integer, car_transmission text, seller_name text, seller_avatar text, seller_slug text, find_me_post_id uuid, post_brand text, post_model text, post_min_year integer, post_max_year integer)
 language sql stable security definer
 set search_path to 'public'
as $function$
  select
    t.id, t.listing_id, t.status, t.last_message_at, t.last_sender_role,
    coalesce(t.buyer_unread, 0),
    m.body_ai,
    c.slug, c.brand, c.model, c.variant, c.year,
    case when c.hide_price then null else c.selling_price end,
    (c.images)[1],
    c.city, c.state, c.engine_cc, c.mileage, c.transmission,
    coalesce(nullif(trim(s.full_name), ''), nullif(trim(s.dealership), ''),
             nullif(trim(s.site_name), ''), 'Seller'),
    coalesce(nullif(trim(s.avatar_url), ''), nullif(trim(s.logo_url), ''),
             nullif(trim(s.site_logo_url), '')),
    s.slug,
    p.id, p.brand, p.model, p.min_year, p.max_year
  from public.chat_threads t
  left join public.car_listings c on c.id = t.listing_id
  left join public.find_me_posts p on p.id = t.find_me_post_id
  left join public.profiles     s on s.id = coalesce(t.salesman_id, t.dealer_id)
  left join lateral (
    select cm.body_ai from public.chat_messages cm
     where cm.thread_id = t.id order by cm.created_at desc limit 1
  ) m on true
  where auth.uid() is not null and t.buyer_id = auth.uid()
  order by t.last_message_at desc nulls last;
$function$;

-- Public price range: a narrow brand + model + year query could isolate one hidden car.
create or replace function public.get_price_range(p_brand text default null::text, p_model text default null::text, p_variant text default null::text, p_year_from integer default null::integer, p_year_to integer default null::integer)
 returns table(min_price numeric, avg_price numeric, max_price numeric, sample_count bigint, min_year integer, max_year integer, avg_days_to_sell numeric)
 language sql stable security definer
 set search_path to 'public'
as $function$
  SELECT
    MIN(selling_price)::numeric,
    ROUND(AVG(selling_price))::numeric,
    MAX(selling_price)::numeric,
    COUNT(*)::bigint,
    MIN(year)::int,
    MAX(year)::int,
    ROUND(
      AVG(
        CASE
          WHEN status = 'sold' AND sold_at IS NOT NULL
            THEN EXTRACT(EPOCH FROM (sold_at - created_at)) / 86400.0
        END
      )::numeric, 0
    )
  FROM car_listings
  WHERE
    selling_price IS NOT NULL
    AND selling_price > 0
    AND NOT hide_price
    AND status IN ('available', 'reserved', 'sold')
    AND (p_brand   IS NULL OR brand  ILIKE p_brand)
    AND (p_model   IS NULL OR model  ILIKE p_model)
    AND (p_variant IS NULL OR variant ILIKE '%' || p_variant || '%')
    AND (p_year_from IS NULL OR year >= p_year_from)
    AND (p_year_to   IS NULL OR year <= p_year_to)
$function$;

-- The owner's Social queue (Console > Work > Social): a hidden-price car is posted with no
-- price. Dealer cars reach this queue too (owner, 2026-12-02), and the dealership that asked
-- for hidden prices is exactly the one whose cars would otherwise go out with the price on them.
create or replace function public.get_social_queue()
 returns table(kind text, id uuid, slug text, brand text, model text, variant text, year integer, selling_price numeric, mileage integer, state text, city text, transmission text, fuel_type text, description text, images jsonb, seller_id uuid, seller_name text, seller_slug text, social_consent_at timestamp with time zone, social_posted_at timestamp with time zone)
 language plpgsql stable security definer
 set search_path to 'public'
as $function$
begin
  if not public.is_superadmin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select case when c.social_consent is true then 'queue' else 'withdrawn' end,
         c.id, c.slug, c.brand, c.model, c.variant, c.year,
         case when c.hide_price then null else c.selling_price end,
         c.mileage, c.state, c.city, c.transmission, c.fuel_type,
         c.description, to_jsonb(c.images), c.dealer_id,
         coalesce(nullif(p.dealership, ''), nullif(p.site_name, ''), p.full_name),
         p.slug, c.social_consent_at, c.social_posted_at
    from public.car_listings c
    left join public.profiles p on p.id = c.dealer_id
   where c.new_car_model_id is null
     and (
       (c.social_consent is true and c.status = 'available'
          and c.social_posted_at is null and c.social_skipped_at is null)
       or
       (c.social_consent is false and c.social_posted_at is not null
          and c.social_posted_at > now() - interval '30 days')
     )
   order by c.social_consent_at desc nulls last
   limit 100;
end;
$function$;

commit;
