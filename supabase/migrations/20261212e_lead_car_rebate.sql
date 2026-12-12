-- LEAD-REBATE (owner, 2026-12-12: "the buyer form needs every detail, rebate +
-- deposit; the deposit is already customisable, just add the rebate").
-- A new-car advisor types the deal's rebate on the lead (side panel, under the
-- variant). It is saved on leads.car_rebate (whole RM, the seller's own number,
-- never invented). _loan_link_car returns price = list price - rebate, plus
-- list_price + rebate to SHOW; loan_check_link_get passes them to the buyer
-- page; api/enquiry.js already prices the result on _get's 'price', so the
-- buyer's result, the deposit % and the seller's copy all use the net price.

begin;

alter table public.leads
  add column if not exists car_rebate integer
    constraint leads_car_rebate_ok check (car_rebate is null or (car_rebate > 0 and car_rebate <= 500000));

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
  select car_listing_id, new_car_model_id, car_rebate into v_lead from public.leads where id = p_lead_id;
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
  -- LEAD-REBATE: the seller's rebate on this deal comes off the price (only a
  -- positive rebate below the price counts; mirrored by netOfRebate in
  -- src/utils/loanLinkSubmit.js). The buyer form and its result use 'price'.
  if coalesce(v_lead.car_rebate, 0) > 0 and v_lead.car_rebate < round(v_price) then
    return jsonb_build_object('label', v_label, 'price', round(v_price) - v_lead.car_rebate,
      'list_price', round(v_price), 'rebate', v_lead.car_rebate,
      'photo', (select x from unnest(v_car.images) x where coalesce(x, '') <> '' limit 1));
  end if;
  return jsonb_build_object('label', v_label, 'price', round(v_price),
    'photo', (select x from unnest(v_car.images) x where coalesce(x, '') <> '' limit 1));
end $$;

create or replace function public.loan_check_link_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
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
  -- The lead's car as it is NOW (a variant picked after the link went out).
  v_car := public._loan_link_car(r.lead_id);
  if v_car is null or v_car ? 'pick_variant' then v_car := r.link_car; end if;
  return jsonb_build_object(
    'status', 'open',
    'seller', jsonb_build_object('name', r.seller_name, 'photo', r.avatar_url, 'area', r.area,
      'slug', r.seller_slug, 'has_whatsapp', r.has_wa),
    'car', jsonb_build_object('label', v_car->>'label', 'price', (v_car->>'price')::numeric,
      'list_price', (v_car->>'list_price')::numeric, 'rebate', (v_car->>'rebate')::numeric,
      'photo', coalesce(v_car->>'photo', r.link_car->>'photo')),
    'lang', r.buyer_lang);
end $$;

revoke all on function public._loan_link_car(uuid) from public, anon, authenticated;
revoke all on function public.loan_check_link_get(text) from public;
grant execute on function public.loan_check_link_get(text) to anon, authenticated, service_role;

commit;
