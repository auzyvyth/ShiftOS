-- Quote tab (Premium, owner 2026-12-16: "Build the Quote tab").
-- QUEUED, NOT APPLIED. Apply in the 00:00-09:00 MYT window, then set DB_QUOTES = true
-- (src/utils/quoteMaths.js) in the same release. Until then the tab stays hidden.
--
-- An advisor picks one of their cars, sets rebate / deposit / years / rate and sends a
-- link on WhatsApp. The buyer opens /q/:token and sees the monthly payment, worked out
-- in the browser from the figures stored here with the same maths as Live
-- (src/utils/financing.js), so both screens show the same number.
--
-- Safety:
-- * The token is a password (CLAUDE.md "A share token is a PASSWORD"): 18 random bytes,
--   only its sha256 is stored, it is returned once by create_quote and never as a column.
-- * The buyer page reads ONLY through quote_open(token): car label/photo, the figures,
--   and the seller's public page facts (name, photo, area, page slug, has WhatsApp).
--   No phone number, no buyer label, no ids.
-- * The table has RLS: a seller reads their own rows. Nobody writes it directly; the
--   three functions below are the only writers. anon has no table access at all.
-- * Price and car label are taken from the listing server-side, never from the client.

begin;

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid references public.car_listings(id) on delete set null,
  variant_id uuid,
  token_hash text not null unique,
  car jsonb not null,
  price numeric not null check (price > 0 and price <= 5000000),
  rebate numeric not null default 0 check (rebate >= 0),
  insurance numeric not null default 0 check (insurance >= 0 and insurance <= 100000),
  deposit numeric not null default 0 check (deposit >= 0),
  years integer not null check (years between 1 and 9),
  rate numeric not null check (rate > 0 and rate <= 17),
  basis text not null check (basis in ('eir', 'flat')),
  buyer_label text check (buyer_label is null or length(buyer_label) <= 40),
  created_at timestamptz not null default now(),
  opened_count integer not null default 0,
  first_opened_at timestamptz,
  last_opened_at timestamptz,
  wa_taps integer not null default 0,
  loan_taps integer not null default 0,
  last_tap_at timestamptz
);

create index if not exists quotes_seller_created_idx on public.quotes (seller_id, created_at desc);

alter table public.quotes enable row level security;

drop policy if exists quotes_select_own on public.quotes;
create policy quotes_select_own on public.quotes for select to authenticated
  using (seller_id = (select auth.uid()));

revoke all on table public.quotes from public, anon, authenticated;
grant select on table public.quotes to authenticated;

-- The advisor makes a quote. Returns {id, token, price}; the token is never readable again.
create or replace function public.create_quote(
  p_listing_id uuid, p_variant_id uuid, p_rebate numeric, p_insurance numeric,
  p_deposit numeric, p_years integer, p_rate numeric, p_basis text, p_buyer_label text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_me record;
  v_car record;
  v_card public.new_car_models;
  v_var public.new_car_models;
  v_zone text;
  v_price numeric;
  v_label text;
  v_brand text;
  v_net numeric;
  v_token text;
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_allowed'; end if;
  -- Premium only (same rule as isPremiumSalesman in src/utils/salesmanPlan.js).
  select role, is_active, plan, dealer_id, plan_expires_at, payment_status into v_me
    from public.profiles where id = v_uid;
  if v_me.role is distinct from 'salesman' or not coalesce(v_me.is_active, false)
     or v_me.plan is distinct from 'salesman_full'
     or not (v_me.dealer_id is not null or coalesce(v_me.plan_expires_at > now(), false)
             or coalesce(v_me.payment_status = 'received', false)) then
    raise exception 'not_allowed';
  end if;

  select id, year, brand, model, variant, selling_price, images, new_car_model_id, new_car_unit,
         dealer_id, assigned_to, condition, status into v_car
    from public.car_listings where id = p_listing_id;
  if v_car.id is null or v_car.status = 'archived' then raise exception 'no_car'; end if;
  -- coalesce: a NULL owner column must never turn this check into "unknown" and let it through.
  if not (coalesce(v_car.assigned_to = v_uid, false) or coalesce(v_car.dealer_id = v_uid, false)
          or exists (select 1 from public.salesman_listings sl where sl.listing_id = v_car.id and sl.salesman_id = v_uid)) then
    raise exception 'not_allowed';
  end if;

  if (select count(*) from public.quotes where seller_id = v_uid and created_at > now() - interval '1 day') >= 200 then
    raise exception 'too_many';
  end if;

  v_label := concat_ws(' ', v_car.year::text, v_car.brand, v_car.model, nullif(v_car.variant, ''));
  v_price := v_car.selling_price;
  v_brand := v_car.brand;
  if v_car.new_car_model_id is not null and not coalesce(v_car.new_car_unit, false) then
    -- A model card: the price is the variant's zone price, as the Live screen shows it.
    select * into v_card from public.new_car_models where id = v_car.new_car_model_id;
    select public.new_car_price_zone(p.state, p.city) into v_zone from public.profiles p where p.id = v_car.dealer_id;
    if p_variant_id is not null then
      select * into v_var from public.new_car_models
       where id = p_variant_id and brand = v_card.brand and model = v_card.model and is_active;
      if v_var.id is null then raise exception 'pick_variant'; end if;
    else
      v_var := v_card;
    end if;
    v_price := coalesce(public.new_car_zone_price(v_var, v_zone), v_car.selling_price);
    v_label := concat_ws(' ', v_car.year::text, v_var.brand, v_var.model, nullif(v_var.variant, ''));
    v_brand := v_var.brand;
  elsif p_variant_id is not null then
    raise exception 'pick_variant';
  end if;
  if coalesce(v_price, 0) <= 0 or v_price > 5000000 then raise exception 'no_car'; end if;
  v_price := round(v_price);

  v_net := v_price - coalesce(p_rebate, 0);
  if coalesce(p_rebate, 0) < 0 or v_net <= 0
     or coalesce(p_insurance, 0) < 0 or coalesce(p_insurance, 0) > 100000
     or coalesce(p_deposit, 0) < 0 or coalesce(p_deposit, 0) >= v_net + coalesce(p_insurance, 0)
     or p_years is null or p_years not between 1 and 9
     or p_rate is null or p_rate <= 0 or p_rate > 17
     or coalesce(p_basis, '') not in ('eir', 'flat') then
    raise exception 'bad_figures';
  end if;

  v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  insert into public.quotes (seller_id, listing_id, variant_id, token_hash, car, price, rebate, insurance,
    deposit, years, rate, basis, buyer_label)
  values (v_uid, v_car.id, case when v_var.id is not null and v_var.id is distinct from v_card.id then v_var.id end,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    jsonb_build_object('label', v_label, 'brand', v_brand, 'condition', v_car.condition,
      'photo', (select x from unnest(v_car.images) x where coalesce(x, '') <> '' limit 1)),
    v_price, round(coalesce(p_rebate, 0)), round(coalesce(p_insurance, 0)), round(coalesce(p_deposit, 0)),
    p_years, round(p_rate, 2), p_basis,
    left(nullif(btrim(coalesce(p_buyer_label, '')), ''), 40))
  returning id into v_id;
  -- The price used, so the advisor's WhatsApp message shows the same monthly as the buyer's page.
  return jsonb_build_object('id', v_id, 'token', v_token, 'price', v_price);
end $$;

-- The buyer's page. p_count = false for a re-render that should not count as an open.
-- The seller opening their own link does not count either.
create or replace function public.quote_open(p_token text, p_count boolean default true)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record; v_en boolean;
begin
  if p_token is null or length(p_token) not between 20 and 64 then return jsonb_build_object('status', 'invalid'); end if;
  select q.id, q.seller_id, q.car, q.price, q.rebate, q.insurance, q.deposit, q.years, q.rate, q.basis,
         q.created_at, q.opened_count, q.buyer_label,
         public.public_seller_name(p.full_name, p.slug, p.dealer_id) as seller_name,
         p.avatar_url, coalesce(nullif(p.city, ''), nullif(p.state, '')) as area,
         case when p.role = 'salesman' then p.slug end as seller_slug,
         coalesce(nullif(btrim(p.whatsapp_number), ''), nullif(btrim(p.phone), '')) is not null as has_wa,
         coalesce(p.is_active, true) as active
    into r
    from public.quotes q join public.profiles p on p.id = q.seller_id
   where q.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found or not r.active or r.created_at < now() - interval '30 days' then
    return jsonb_build_object('status', 'invalid');
  end if;

  if coalesce(p_count, true) and auth.uid() is distinct from r.seller_id then
    update public.quotes set opened_count = least(opened_count + 1, 9999),
      first_opened_at = coalesce(first_opened_at, now()), last_opened_at = now()
     where id = r.id;
    if r.opened_count = 0 then
      -- First open only: one alert through the existing push path (salesman_notifications).
      select coalesce(u.raw_user_meta_data->>'lang', '') = 'en' into v_en from auth.users u where u.id = r.seller_id;
      v_en := coalesce(v_en, false);
      insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
      values (r.seller_id, 'quote_opened',
        case when v_en then 'Quote opened: ' || coalesce(r.buyer_label, r.car->>'label')
             else 'Sebut harga dibuka: ' || coalesce(r.buyer_label, r.car->>'label') end,
        case when v_en then 'Your buyer is looking at the monthly payment now. A good time to WhatsApp.'
             else 'Pembeli tengah tengok bayaran bulanan. Masa yang sesuai untuk WhatsApp.' end,
        r.id);
    end if;
  end if;

  return jsonb_build_object(
    'status', 'open',
    'car', jsonb_build_object('label', r.car->>'label', 'brand', r.car->>'brand',
      'condition', r.car->>'condition', 'photo', r.car->>'photo'),
    'price', r.price, 'rebate', r.rebate, 'insurance', r.insurance, 'deposit', r.deposit,
    'years', r.years, 'rate', r.rate, 'basis', r.basis, 'created_at', r.created_at,
    'seller', jsonb_build_object('name', r.seller_name, 'photo', r.avatar_url, 'area', r.area,
      'slug', r.seller_slug, 'has_whatsapp', r.has_wa));
end $$;

-- The buyer tapped WhatsApp ('wa') or the loan check button ('loan') on the quote page.
create or replace function public.quote_tap(p_token text, p_kind text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_token is null or length(p_token) not between 20 and 64 or p_kind not in ('wa', 'loan') then return; end if;
  update public.quotes set
    wa_taps = case when p_kind = 'wa' then least(wa_taps + 1, 999) else wa_taps end,
    loan_taps = case when p_kind = 'loan' then least(loan_taps + 1, 999) else loan_taps end,
    last_tap_at = now()
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and created_at > now() - interval '30 days'
     and seller_id is distinct from auth.uid();
end $$;

revoke all on function public.create_quote(uuid, uuid, numeric, numeric, numeric, integer, numeric, text, text) from public, anon;
grant execute on function public.create_quote(uuid, uuid, numeric, numeric, numeric, integer, numeric, text, text) to authenticated;
revoke all on function public.quote_open(text, boolean) from public;
grant execute on function public.quote_open(text, boolean) to anon, authenticated;
revoke all on function public.quote_tap(text, text) from public;
grant execute on function public.quote_tap(text, text) to anon, authenticated;

commit;

-- After applying, check (expected: f, t, t, f, t):
--   select has_function_privilege('anon', 'public.create_quote(uuid,uuid,numeric,numeric,numeric,integer,numeric,text,text)', 'execute'),
--          has_function_privilege('anon', 'public.quote_open(text,boolean)', 'execute'),
--          has_function_privilege('anon', 'public.quote_tap(text,text)', 'execute'),
--          has_table_privilege('anon', 'public.quotes', 'select'),
--          has_table_privilege('authenticated', 'public.quotes', 'select');
-- and run the Supabase security advisors.
