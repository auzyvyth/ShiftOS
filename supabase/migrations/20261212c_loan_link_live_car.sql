-- LEAD-VARIANT, part 2 (owner, 2026-12-12: "the price doesn't change, also
-- shows in the buyer link page"). The buyer page showed the car + price saved
-- when the link was SENT, so a variant picked (or changed) afterwards never
-- reached it, and the result was worked out on the old price.
-- Now the car is read LIVE from the lead each time: _loan_link_car(lead) is the
-- one place that turns a lead's car into {label, price, photo} (variant price
-- for the seller's zone on a model card). loan_check_link_get uses it (falls
-- back to the saved link_car, e.g. a broker lead with no car on it), and so
-- does loan_check_link_create. api/enquiry.js prices the result on what _get
-- returns, so the buyer's result follows too.

begin;

create or replace function public._loan_link_car(p_lead_id uuid)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  v_lead record;
  v_car record;
  v_card public.new_car_models;
  v_var public.new_car_models;
  v_zone text;
  v_n integer;
  v_label text;
  v_price numeric;
begin
  select car_listing_id, new_car_model_id into v_lead from public.leads where id = p_lead_id;
  if v_lead.car_listing_id is null then return null; end if;
  select year, brand, model, variant, selling_price, images, new_car_model_id, new_car_unit, dealer_id into v_car
    from public.car_listings where id = v_lead.car_listing_id and status <> 'archived';
  if not found or coalesce(v_car.selling_price, 0) <= 0 then return null; end if;

  v_label := concat_ws(' ', v_car.year::text, v_car.brand, v_car.model, nullif(v_car.variant, ''));
  v_price := v_car.selling_price;
  -- A new-car model card covers every variant: the lead must name one when the
  -- price list has 2+ priced variants; its price is for the card owner's zone
  -- (the same price get_new_car_listing_info shows).
  if v_car.new_car_model_id is not null and not coalesce(v_car.new_car_unit, false) then
    select * into v_card from public.new_car_models where id = v_car.new_car_model_id;
    select new_car_price_zone(p.state, p.city) into v_zone from public.profiles p where p.id = v_car.dealer_id;
    select count(*) into v_n from public.new_car_models vm
     where vm.brand = v_card.brand and vm.model = v_card.model and vm.is_active
       and public.new_car_zone_price(vm, v_zone) is not null;
    select * into v_var from public.new_car_models
     where id = v_lead.new_car_model_id and brand = v_card.brand and model = v_card.model and is_active;
    if v_var.id is null then
      if v_n >= 2 then return jsonb_build_object('pick_variant', true); end if;
      v_var := v_card;
    end if;
    v_price := coalesce(public.new_car_zone_price(v_var, v_zone), v_car.selling_price);
    v_label := concat_ws(' ', v_car.year::text, v_var.brand, v_var.model, nullif(v_var.variant, ''));
  end if;
  return jsonb_build_object('label', v_label, 'price', round(v_price),
    'photo', (select x from unnest(v_car.images) x where coalesce(x, '') <> '' limit 1));
end $$;

create or replace function public.loan_check_link_create(p_lead_id uuid, p_car_label text default null, p_price numeric default null)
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

  v_car := public._loan_link_car(v_lead.id);
  if v_car ? 'pick_variant' then raise exception 'pick_variant'; end if;
  if v_car is null then
    -- A dealer's car on a broker lead has no car on the lead: the salesman's
    -- screen sends the label and price it already shows.
    v_label := left(nullif(btrim(coalesce(p_car_label, '')), ''), 80);
    v_price := p_price;
    if v_label is null or v_price is null or v_price <= 0 or v_price > 5000000 then raise exception 'no_car'; end if;
    v_car := jsonb_build_object('label', v_label, 'price', round(v_price), 'photo', null);
  elsif (v_car->>'price')::numeric > 5000000 then
    raise exception 'no_car';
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
    listing_id = coalesce(excluded.listing_id, public.loan_checks.listing_id);
  return v_token;
end $$;

create or replace function public.loan_check_link_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare r record; v_car jsonb;
begin
  if p_token is null or length(p_token) not between 20 and 64 then return jsonb_build_object('status', 'invalid'); end if;
  select lc.lead_id, lc.completed_at, lc.link_sent_at, lc.link_car, lc.buyer_lang,
         coalesce(nullif(p.full_name, ''), nullif(p.site_name, ''), p.dealership) as seller_name,
         p.avatar_url, coalesce(nullif(p.city, ''), nullif(p.state, '')) as area,
         coalesce(p.is_active, true) as active
    into r
    from public.loan_checks lc join public.profiles p on p.id = lc.salesman_id
   where lc.link_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found or not r.active or r.link_sent_at < now() - interval '30 days' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if r.completed_at is not null then
    return jsonb_build_object('status', 'done', 'seller', jsonb_build_object('name', r.seller_name), 'lang', r.buyer_lang);
  end if;
  -- The lead's car as it is NOW (a variant picked after the link went out).
  v_car := public._loan_link_car(r.lead_id);
  if v_car is null or v_car ? 'pick_variant' then v_car := r.link_car; end if;
  return jsonb_build_object(
    'status', 'open',
    'seller', jsonb_build_object('name', r.seller_name, 'photo', r.avatar_url, 'area', r.area),
    'car', jsonb_build_object('label', v_car->>'label', 'price', (v_car->>'price')::numeric,
      'photo', coalesce(v_car->>'photo', r.link_car->>'photo')),
    'lang', r.buyer_lang);
end $$;

revoke all on function public._loan_link_car(uuid) from public, anon, authenticated;
revoke all on function public.loan_check_link_create(uuid, text, numeric) from public, anon;
grant execute on function public.loan_check_link_create(uuid, text, numeric) to authenticated;
revoke all on function public.loan_check_link_get(text) from public;
grant execute on function public.loan_check_link_get(text) to anon, authenticated, service_role;

commit;
