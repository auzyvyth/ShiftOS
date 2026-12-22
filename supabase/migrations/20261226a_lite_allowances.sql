-- 20261226a_lite_allowances.sql  (LITE-TASTE, owner 2026-12-21)
-- APPLIED 2026-12-21 about 9 PM MYT on the owner's word ("apply the migration"), outside the window, nobody live.
--
-- What it does
--   1. ONE rule for "is this salesman Premium?": _salesman_is_premium(id). is_salesman_premium() (RLS, the caller)
--      now calls it, so the rule lives in one place. Same answer as before, nothing about who is Premium changes.
--      Plain words: plan = 'salesman_full' is what the seller CHOSE, not what they HAVE. A row can say
--      'salesman_full' with an end date in the past: that seller is Lite. Rows are not rewritten.
--   2. Lite gets a small monthly allowance of quotes (create_quote / create_quote_custom): lite_quote_monthly_limit()
--      a calendar month (Malaysia time). Premium is unchanged (only the old 200 a day guard).
--   3. Find me: Premium sellers can answer a new request first. For the first find_me_premium_head_start() after a
--      request is posted, find_me_reply refuses a Lite salesman with 'premium_first'. After that Lite answers as now.
--      Dealers / owners and dealer-linked salesmen are not affected.
--   4. my_plan_allowances(): what the signed-in seller has left, for the screens (one call).
--
-- The two numbers live in ONE function each (change them there, nothing else):
--   lite_quote_monthly_limit()     3
--   find_me_premium_head_start()   60 minutes
-- The app reads them through my_plan_allowances(); it never hard-codes them.
--
-- Connects to: src/utils/salesmanPlan.js (isPremiumSalesman mirrors _salesman_is_premium),
--   src/hooks/usePlanAllowances.js, src/components/premium/LiteAllowanceNote.jsx,
--   src/components/chat/send/sellerForms.jsx (QuoteForm), src/pages/salesmanPremium/QuoteTab.jsx (also opened on Lite),
--   src/pages/FindMePage.jsx (premium-first sheet), src/utils/findMe.js (error 'premium_first').

begin;

-- 1. The numbers ---------------------------------------------------------------------------------------------------
create or replace function public.lite_quote_monthly_limit()
returns integer language sql immutable set search_path = 'public' as $$ select 3 $$;
comment on function public.lite_quote_monthly_limit() is
  'LITE-TASTE: how many quotes a Lite salesman can make in a calendar month (Malaysia time). Premium: no monthly limit.';

create or replace function public.find_me_premium_head_start()
returns interval language sql immutable set search_path = 'public' as $$ select interval '60 minutes' $$;
comment on function public.find_me_premium_head_start() is
  'LITE-TASTE: how long after a Find me request only Premium salesmen (and dealers) can answer it.';

-- 2. One Premium rule ------------------------------------------------------------------------------------------------
create or replace function public._salesman_is_premium(p_id uuid)
returns boolean
language sql stable security definer
set search_path = 'pg_catalog', 'public'
as $$
  -- Premium = a salesman whose plan is salesman_full AND who has one of:
  --   dealer_id         a dealer covers them (no end date, ends when unlinked)
  --   plan_expires_at   paid or trial time still running
  --   payment_status    'received' = comped by hand (none left today)
  -- Anything else is Lite, whatever `plan` says. Mirror: isPremiumSalesman (src/utils/salesmanPlan.js).
  select exists (
    select 1 from profiles
     where id = p_id
       and role = 'salesman'
       and is_active = true
       and plan = 'salesman_full'
       and (dealer_id is not null or plan_expires_at > now() or payment_status = 'received')
  );
$$;
revoke all on function public._salesman_is_premium(uuid) from public, anon, authenticated;
comment on function public._salesman_is_premium(uuid) is
  'The ONE Premium rule (definer-only helper). is_salesman_premium() = this for auth.uid(). plan=salesman_full with no dealer, no future plan_expires_at and no payment_status=received is LITE.';

create or replace function public.is_salesman_premium()
returns boolean
language sql stable security definer
set search_path = 'pg_catalog', 'public'
as $$ select public._salesman_is_premium(auth.uid()) $$;
comment on function public.is_salesman_premium() is
  'Is the CALLER a Premium salesman? Used by RLS. Rule: _salesman_is_premium(id).';

comment on column public.profiles.plan is
  'The plan the seller chose. For salesmen this is NOT entitlement: salesman_full with an ended plan_expires_at (and no dealer_id / payment_status=received) is Lite. Ask _salesman_is_premium(id) / is_salesman_premium() / isPremiumSalesman().';
comment on column public.profiles.plan_expires_at is
  'Premium paid-through date (trial or paid). In the past = Lite. Set only by record_subscription_payment / start_premium_trial / console tools.';

-- 3. Quote allowance -------------------------------------------------------------------------------------------------
-- Start of this calendar month, Malaysia time.
create or replace function public._myt_month_start()
returns timestamptz language sql stable set search_path = 'public' as $$
  select (date_trunc('month', now() at time zone 'Asia/Kuala_Lumpur')) at time zone 'Asia/Kuala_Lumpur'
$$;
revoke all on function public._myt_month_start() from public, anon, authenticated;

-- Raises unless the caller may make one more quote. Called first thing by create_quote and create_quote_custom.
--   not_allowed       not an active salesman
--   lite_quote_limit  Lite, and this month's allowance is used up
create or replace function public._quote_gate(p_uid uuid)
returns void
language plpgsql security definer
set search_path = 'public'
as $$
declare v_me record;
begin
  select role, is_active into v_me from public.profiles where id = p_uid;
  if p_uid is null or v_me.role is distinct from 'salesman' or not coalesce(v_me.is_active, false) then
    raise exception 'not_allowed';
  end if;
  if (select count(*) from public.quotes where seller_id = p_uid and created_at > now() - interval '1 day') >= 200 then
    raise exception 'too_many';
  end if;
  if public._salesman_is_premium(p_uid) then return; end if;
  -- Lite: one at a time per seller, so two quick taps cannot both take the last one.
  perform pg_advisory_xact_lock(hashtext('lite_quote:' || p_uid::text));
  if (select count(*) from public.quotes where seller_id = p_uid and created_at >= public._myt_month_start())
       >= public.lite_quote_monthly_limit() then
    raise exception 'lite_quote_limit';
  end if;
end $$;
revoke all on function public._quote_gate(uuid) from public, anon, authenticated;

-- create_quote: same as 20261216c / 20261223d, only the plan check is now _quote_gate.
create or replace function public.create_quote(p_listing_id uuid, p_variant_id uuid, p_rebate numeric, p_insurance numeric,
  p_deposit numeric, p_years integer, p_rate numeric, p_basis text, p_buyer_label text default null::text)
returns jsonb
language plpgsql security definer
set search_path = 'public', 'extensions'
as $function$
declare
  v_uid uuid := auth.uid();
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
  perform public._quote_gate(v_uid);   -- LITE-TASTE: Premium, or Lite inside its monthly allowance

  select id, year, brand, model, variant, selling_price, images, new_car_model_id, new_car_unit,
         dealer_id, assigned_to, condition, status into v_car
    from public.car_listings where id = p_listing_id;
  if v_car.id is null or v_car.status = 'archived' then raise exception 'no_car'; end if;
  if not (coalesce(v_car.assigned_to = v_uid, false) or coalesce(v_car.dealer_id = v_uid, false)
          or exists (select 1 from public.salesman_listings sl where sl.listing_id = v_car.id and sl.salesman_id = v_uid)) then
    raise exception 'not_allowed';
  end if;

  v_label := concat_ws(' ', v_car.year::text, v_car.brand, v_car.model, nullif(v_car.variant, ''));
  v_price := v_car.selling_price;
  v_brand := v_car.brand;
  if v_car.new_car_model_id is not null and not coalesce(v_car.new_car_unit, false) then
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
  return jsonb_build_object('id', v_id, 'token', v_token, 'price', v_price);
end $function$;

-- create_quote_custom (a car not in stock): same change.
create or replace function public.create_quote_custom(p_car_label text, p_price numeric, p_rebate numeric, p_insurance numeric,
  p_deposit numeric, p_years integer, p_rate numeric, p_basis text, p_buyer_label text default null::text)
returns jsonb
language plpgsql security definer
set search_path = 'public', 'extensions'
as $function$
declare
  v_uid uuid := auth.uid();
  v_label text := left(nullif(btrim(coalesce(p_car_label, '')), ''), 80);
  v_price numeric;
  v_net numeric;
  v_token text;
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_allowed'; end if;
  perform public._quote_gate(v_uid);   -- LITE-TASTE
  if v_label is null or length(v_label) < 2 or v_label ~ '[0-9][0-9 -]{8,}[0-9]' then raise exception 'no_car'; end if;
  if p_price is null or p_price < 1000 or p_price > 5000000 then raise exception 'no_car'; end if;
  v_price := round(p_price);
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
  values (v_uid, null, null, encode(extensions.digest(v_token, 'sha256'), 'hex'),
    jsonb_build_object('label', v_label, 'brand', null, 'condition', null, 'photo', null, 'custom', true),
    v_price, round(coalesce(p_rebate, 0)), round(coalesce(p_insurance, 0)), round(coalesce(p_deposit, 0)),
    p_years, round(p_rate, 2), p_basis, left(nullif(btrim(coalesce(p_buyer_label, '')), ''), 40))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token, 'price', v_price);
end $function$;

-- 4. Find me: Premium answers first ----------------------------------------------------------------------------------
-- Same as 20261223b, plus the 'premium_first' check (marked LITE-TASTE).
create or replace function public.find_me_reply(p_post_id uuid, p_message text)
returns uuid
language plpgsql security definer
set search_path = 'public'
as $function$
declare
  v_uid uuid := auth.uid(); v_anon boolean; v_me public.profiles; v_post public.find_me_posts;
  v_dealer uuid; v_salesman uuid; v_key uuid; v_id uuid; v_msg text := btrim(coalesce(p_message, ''));
begin
  if v_uid is null then raise exception 'sign_in_required'; end if;
  select coalesce(u.is_anonymous, false) into v_anon from auth.users u where u.id = v_uid;
  if v_anon then raise exception 'sign_in_required'; end if;
  select * into v_me from public.profiles where id = v_uid;
  if v_me.role is null or v_me.role not in ('dealer', 'owner', 'salesman') then raise exception 'not_a_seller'; end if;
  if v_me.approval_status is distinct from 'approved' or v_me.is_active is not true
     or coalesce(v_me.account_status, 'active') <> 'active' then raise exception 'seller_under_review'; end if;
  v_dealer := public.get_my_dealer_id();
  v_salesman := case when v_me.role = 'salesman' then v_uid else null end;
  v_key := coalesce(v_salesman, v_dealer);
  select * into v_post from public.find_me_posts where id = p_post_id for update;
  if v_post.id is null or v_post.status <> 'open' or v_post.expires_at <= now() then raise exception 'post_closed'; end if;
  if v_post.buyer_id = v_uid then raise exception 'own_post'; end if;
  select t.id into v_id from public.chat_threads t where t.find_me_post_id = p_post_id and coalesce(t.salesman_id, t.dealer_id) = v_key;
  if v_id is not null then return v_id; end if;
  -- LITE-TASTE: a Lite salesman waits out the Premium head start before answering a new request.
  if v_me.role = 'salesman' and not public._salesman_is_premium(v_uid)
     and v_post.created_at > now() - public.find_me_premium_head_start() then
    raise exception 'premium_first';
  end if;
  if v_msg = '' or length(v_msg) > 2000 then raise exception 'invalid_message'; end if;
  if v_post.reply_count >= 5 then raise exception 'post_full'; end if;
  if (select count(*) from public.chat_threads t where t.find_me_post_id is not null
       and coalesce(t.salesman_id, t.dealer_id) = v_key and t.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'daily_limit'; end if;
  insert into public.chat_threads (listing_id, find_me_post_id, dealer_id, salesman_id, buyer_id, buyer_label, buyer_is_anon, buyer_revealed)
  values (null, p_post_id, v_dealer, v_salesman, v_post.buyer_id, 'Buyer in ' || coalesce(v_post.state, 'Malaysia'), false, false)
  returning id into v_id;
  update public.find_me_posts set reply_count = reply_count + 1 where id = p_post_id;
  insert into public.chat_messages (thread_id, sender_role, sender_id, body) values (v_id, 'seller', v_uid, v_msg);
  return v_id;
end; $function$;

-- 5. What the signed-in seller has left (for the screens) ------------------------------------------------------------
-- { premium, quote_limit (null on Premium and for dealers), quotes_used (this month), quotes_left (null on Premium),
--   resets_at (next month start, MYT), find_me_head_start_min (0 for Premium / dealers) }
create or replace function public.my_plan_allowances()
returns jsonb
language plpgsql stable security definer
set search_path = 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_prem boolean;
  v_used int;
  v_start timestamptz := public._myt_month_start();
begin
  if v_uid is null then return null; end if;
  select role into v_role from public.profiles where id = v_uid;
  v_prem := public._salesman_is_premium(v_uid);
  select count(*) into v_used from public.quotes where seller_id = v_uid and created_at >= v_start;
  return jsonb_build_object(
    'premium', v_prem,
    -- quote_limit / quotes_left are null for Premium (no monthly limit) and for non-salesmen (no quotes at all).
    'quote_limit', case when v_prem or v_role is distinct from 'salesman' then null else public.lite_quote_monthly_limit() end,
    'quotes_used', v_used,
    'quotes_left', case when v_prem or v_role is distinct from 'salesman' then null
                        else greatest(public.lite_quote_monthly_limit() - v_used, 0) end,
    'resets_at', (((date_trunc('month', now() at time zone 'Asia/Kuala_Lumpur') + interval '1 month')) at time zone 'Asia/Kuala_Lumpur'),
    'find_me_head_start_min', case when v_role = 'salesman' and not v_prem
                                   then (extract(epoch from public.find_me_premium_head_start()) / 60)::int else 0 end);
end $$;
revoke all on function public.my_plan_allowances() from public, anon;
grant execute on function public.my_plan_allowances() to authenticated;

-- Grants on the rewritten callables stay as they were (CREATE OR REPLACE keeps them). Re-assert anyway.
revoke all on function public.create_quote(uuid,uuid,numeric,numeric,numeric,integer,numeric,text,text) from public, anon;
grant execute on function public.create_quote(uuid,uuid,numeric,numeric,numeric,integer,numeric,text,text) to authenticated;
revoke all on function public.create_quote_custom(text,numeric,numeric,numeric,numeric,integer,numeric,text,text) from public, anon;
grant execute on function public.create_quote_custom(text,numeric,numeric,numeric,numeric,integer,numeric,text,text) to authenticated;

commit;

-- After applying (checks):
--   select oid::regprocedure from pg_proc where proname in ('create_quote','create_quote_custom','find_me_reply','is_salesman_premium');  -- one row each
--   select has_function_privilege('anon', 'public.my_plan_allowances()', 'execute');            -- false
--   select has_function_privilege('authenticated', 'public._salesman_is_premium(uuid)', 'execute');  -- false
--   then get_advisors (security).
