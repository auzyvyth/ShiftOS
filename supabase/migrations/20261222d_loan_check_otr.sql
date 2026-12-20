-- LOAN-OTR (owner, 2026-12-20, after trying the chat loan check: "it opens up a S70 loan check ... there's no OTR
-- budget ... the seller can customize the amount, but always prefill based on the customer's request").
--
-- STATUS: WRITTEN, NOT APPLIED. Apply when nobody is live (seller_live_state), with the owner's yes.
--
-- 1. create_find_me_post keeps BOTH budgets. A loan buyer now gives a monthly payment AND the car's on-the-road
--    (OTR) budget (src/pages/findme/FindMeWizard.jsx, step 'otr'). Until now the function threw max_budget away
--    whenever max_monthly was set ("one budget, cash OR monthly"). Nothing else in the function changes.
-- 2. loan_check_link_create gets p_custom (default false). With p_custom the check runs on the label and price the
--    seller typed (prefilled from the buyer's OTR budget in the chat's + sheet, components/chat/send/sellerForms.jsx),
--    instead of the lead's own car. The 3-argument version is dropped so a call with 3 named arguments (the lead
--    panel, components/loans/LoanLinkBlocks.jsx) is not ambiguous; it gets the default and works as before.
-- 3. loan_check_link_get honours a custom car: it re-reads the lead's live car (price changes) EXCEPT when the link
--    was made with a custom price ({"custom": true} on link_car).
-- The DSR is still worked out on the server price (api/enquiry.js reads loan_check_link_get), never the browser's.

begin;

-- 1 -------------------------------------------------------------------------------------------------------------
create or replace function public.create_find_me_post(p_brand text, p_model text default null::text,
  p_min_year integer default null::integer, p_max_year integer default null::integer,
  p_max_budget numeric default null::numeric, p_state text default null::text, p_note text default null::text,
  p_contact_consent boolean default false, p_show_photo boolean default false,
  p_condition text default null::text, p_variant text default null::text, p_max_monthly numeric default null::numeric,
  p_pay_method text default null::text, p_buy_when text default null::text, p_trade_in boolean default null::boolean,
  p_body_type text default null::text, p_car_photo text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid(); v_anon boolean; v_role text;
  v_brand text := nullif(btrim(coalesce(p_brand, '')), ''); v_model text;
  v_cond text := nullif(btrim(coalesce(p_condition, '')), '');
  v_photo text := nullif(btrim(coalesce(p_car_photo, '')), '');
  v_year int := extract(year from now())::int + 1; v_id uuid;
begin
  if v_uid is null then raise exception 'sign_in_required'; end if;
  select coalesce(u.is_anonymous, false) into v_anon from auth.users u where u.id = v_uid;
  if v_anon then raise exception 'sign_in_required'; end if;
  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'buyer' then raise exception 'buyers_only'; end if;
  if p_contact_consent is not true then raise exception 'consent_required'; end if;
  if v_brand is null or length(v_brand) > 40 then raise exception 'invalid_brand'; end if;
  if length(coalesce(p_model, '')) > 60 or length(coalesce(p_variant, '')) > 80 then raise exception 'invalid_model'; end if;
  if v_cond is not null and v_cond not in ('new', 'used') then raise exception 'invalid_condition'; end if;
  if (p_min_year is not null and (p_min_year < 1980 or p_min_year > v_year))
     or (p_max_year is not null and (p_max_year < 1980 or p_max_year > v_year)) then raise exception 'invalid_year'; end if;
  if p_max_budget is not null and (p_max_budget < 1000 or p_max_budget > 10000000) then raise exception 'invalid_budget'; end if;
  if p_max_monthly is not null and (p_max_monthly < 100 or p_max_monthly > 20000) then raise exception 'invalid_monthly'; end if;
  if p_pay_method is not null and p_pay_method not in ('cash', 'loan') then raise exception 'invalid_choice'; end if;
  if p_buy_when is not null and p_buy_when not in ('this_month', '3_months', 'looking') then raise exception 'invalid_choice'; end if;
  if p_body_type is not null and p_body_type not in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Coupe', 'Pickup') then raise exception 'invalid_choice'; end if;
  if length(coalesce(p_note, '')) > 280 then raise exception 'note_too_long'; end if;
  if not public._find_me_photo_ok(v_uid, v_photo) then raise exception 'invalid_photo'; end if;
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and status = 'open' and expires_at > now()) >= 3 then raise exception 'too_many_open_posts'; end if;
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and created_at > now() - interval '24 hours') >= 5 then raise exception 'rate_limited'; end if;
  v_model := (public.normalize_car_model_parts(v_brand, nullif(btrim(coalesce(p_model, '')), ''), null)).model;
  insert into public.find_me_posts (buyer_id, brand, model, min_year, max_year, max_budget, state, note, contact_consent_at, show_photo,
                                    condition, variant, max_monthly, pay_method, buy_when, trade_in, body_type, car_photo)
  values (v_uid, v_brand, v_model,
          case when v_cond = 'new' then null else p_min_year end,
          case when v_cond = 'new' then null else p_max_year end,
          p_max_budget,   -- LOAN-OTR: kept with the monthly too (the car's OTR budget for a loan buyer)
          nullif(btrim(coalesce(p_state, '')), ''),
          nullif(btrim(public.redact_for_ai(btrim(coalesce(p_note, '')))), ''),
          now(), coalesce(p_show_photo, false),
          v_cond, case when v_cond = 'new' then nullif(btrim(coalesce(p_variant, '')), '') end,
          p_max_monthly, p_pay_method, p_buy_when, p_trade_in,
          case when nullif(btrim(coalesce(p_model, '')), '') is null then p_body_type end,
          case when v_cond = 'new' then null else v_photo end)
  returning id into v_id;
  return v_id;
end; $function$;

-- 2 -------------------------------------------------------------------------------------------------------------
drop function if exists public.loan_check_link_create(uuid, text, numeric);
create function public.loan_check_link_create(p_lead_id uuid, p_car_label text default null, p_price numeric default null,
  p_custom boolean default false)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_lead record;
  v_car jsonb;
  v_label text;
  v_price numeric;
  v_token text;
begin
  if v_uid is null or not public.is_active_salesman() then raise exception 'not_allowed'; end if;
  select id, salesman_id, buyer_name, car_listing_id into v_lead from public.leads where id = p_lead_id;
  if v_lead.id is null or v_lead.salesman_id is distinct from v_uid then raise exception 'not_allowed'; end if;
  if (select count(*) from public.loan_checks where salesman_id = v_uid and link_sent_at > now() - interval '1 day') >= 50 then
    raise exception 'too_many';
  end if;

  if coalesce(p_custom, false) then
    -- The seller's own label and price (the buyer's OTR budget, or what they typed).
    v_label := left(nullif(btrim(coalesce(p_car_label, '')), ''), 80);
    v_price := p_price;
    if v_label is null or v_price is null or v_price < 1000 or v_price > 5000000 then raise exception 'no_car'; end if;
    v_car := jsonb_build_object('label', v_label, 'price', round(v_price), 'photo', null, 'custom', true);
  else
    v_car := public._loan_link_car(v_lead.id);
    if v_car ? 'pick_variant' then raise exception 'pick_variant'; end if;
    if v_car is null then
      v_label := left(nullif(btrim(coalesce(p_car_label, '')), ''), 80);
      v_price := p_price;
      if v_label is null or v_price is null or v_price <= 0 or v_price > 5000000 then raise exception 'no_car'; end if;
      v_car := jsonb_build_object('label', v_label, 'price', round(v_price), 'photo', null);
    elsif (v_car->>'price')::numeric > 5000000 then
      raise exception 'no_car';
    end if;
  end if;

  v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  perform set_config('app.loan_link', '1', true);
  insert into public.loan_checks (salesman_id, dealer_id, lead_id, listing_id, buyer_name, answers, outcome, source,
    link_token_hash, link_car, link_sent_at)
  values (v_uid, public.get_my_dealer_id(), v_lead.id, v_lead.car_listing_id, v_lead.buyer_name, '{}'::jsonb, null, 'link',
    encode(extensions.digest(v_token, 'sha256'), 'hex'), v_car, now())
  on conflict (lead_id) do update set
    source = 'link', link_token_hash = excluded.link_token_hash, link_car = excluded.link_car,
    link_sent_at = now(), opened_at = null, consent_at = null, consent_version = null, marketing_consent = null,
    started_at = null, last_seen_at = null, last_step = null, completed_at = null, delete_after = null,
    answers = '{}'::jsonb, outcome = null, fix_count = 0, monthly = null, dsr = null, band = null,
    docs = null, docs_received = '{}', buyer_lang = null,
    listing_id = coalesce(excluded.listing_id, public.loan_checks.listing_id);
  return v_token;
end $$;
revoke all on function public.loan_check_link_create(uuid, text, numeric, boolean) from public, anon;
grant execute on function public.loan_check_link_create(uuid, text, numeric, boolean) to authenticated, service_role;

-- 3 -------------------------------------------------------------------------------------------------------------
create or replace function public.loan_check_link_get(p_token text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'extensions'
as $function$
declare r record; v_car jsonb;
begin
  if p_token is null or length(p_token) not between 20 and 64 then return jsonb_build_object('status', 'invalid'); end if;
  select lc.lead_id, lc.completed_at, lc.link_sent_at, lc.link_car, lc.buyer_lang,
         coalesce(nullif(p.full_name, ''), nullif(p.site_name, ''), p.dealership) as seller_name,
         p.avatar_url, coalesce(nullif(p.city, ''), nullif(p.state, '')) as area,
         case when p.role = 'salesman' then p.slug end as seller_slug,
         coalesce(nullif(btrim(p.whatsapp_number), ''), nullif(btrim(p.phone), '')) is not null as has_wa,
         coalesce(p.is_active, true) as active
    into r
    from public.loan_checks lc join public.profiles p on p.id = lc.salesman_id
   where lc.link_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found or not r.active or r.link_sent_at < now() - interval '30 days' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if r.completed_at is not null then
    return jsonb_build_object('status', 'done', 'lang', r.buyer_lang,
      'seller', jsonb_build_object('name', r.seller_name, 'slug', r.seller_slug, 'has_whatsapp', r.has_wa));
  end if;
  -- LOAN-OTR: a custom price stays as the seller set it; otherwise the lead's live car (its price may have changed).
  if coalesce((r.link_car->>'custom')::boolean, false) then
    v_car := r.link_car;
  else
    v_car := public._loan_link_car(r.lead_id);
    if v_car is null or v_car ? 'pick_variant' then v_car := r.link_car; end if;
  end if;
  return jsonb_build_object(
    'status', 'open',
    'seller', jsonb_build_object('name', r.seller_name, 'photo', r.avatar_url, 'area', r.area,
      'slug', r.seller_slug, 'has_whatsapp', r.has_wa),
    'car', jsonb_build_object('label', v_car->>'label', 'price', (v_car->>'price')::numeric,
      'list_price', (v_car->>'list_price')::numeric, 'rebate', (v_car->>'rebate')::numeric,
      'brand', v_car->>'brand', 'condition', v_car->>'condition',
      'photo', coalesce(v_car->>'photo', r.link_car->>'photo')),
    'lang', r.buyer_lang);
end $function$;

commit;
