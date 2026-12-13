-- LEAD-VARIANT (owner, 2026-12-12): a lead on a new-car MODEL card must name
-- the variant before a loan check link is made, so the DSR uses that variant's
-- price (seller's zone), not the card's "from" price. Only where the price list
-- has 2+ priced variants for the model; otherwise the card's own variant.
-- The salesman picks it on the lead (leads.new_car_model_id, the column the
-- Won confirm already uses): src/components/newcar/LeadVariantPick.jsx.
-- Same signature as 20261212a, so CREATE OR REPLACE keeps the grants; they are
-- re-asserted anyway.

begin;

create or replace function public.loan_check_link_create(p_lead_id uuid, p_car_label text default null, p_price numeric default null)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_lead record;
  v_car record;
  v_label text;
  v_price numeric;
  v_photo text;
  v_token text;
  v_has boolean := false;
  v_card public.new_car_models;
  v_var public.new_car_models;
  v_zone text;
  v_n integer;
begin
  if v_uid is null or not public.is_active_salesman() then raise exception 'not_allowed'; end if;
  select id, salesman_id, buyer_name, car_listing_id, new_car_model_id into v_lead from public.leads where id = p_lead_id;
  if v_lead.id is null or v_lead.salesman_id is distinct from v_uid then raise exception 'not_allowed'; end if;
  if (select count(*) from public.loan_checks where salesman_id = v_uid and link_sent_at > now() - interval '1 day') >= 50 then
    raise exception 'too_many';
  end if;

  if v_lead.car_listing_id is not null then
    select year, brand, model, variant, selling_price, images, new_car_model_id, new_car_unit, dealer_id into v_car
      from public.car_listings where id = v_lead.car_listing_id and status <> 'archived';
    v_has := found and coalesce(v_car.selling_price, 0) > 0;
  end if;
  if v_has then
    v_label := concat_ws(' ', v_car.year::text, v_car.brand, v_car.model, nullif(v_car.variant, ''));
    v_price := v_car.selling_price;
    v_photo := (select x from unnest(v_car.images) x where coalesce(x, '') <> '' limit 1);
    -- LEAD-VARIANT: a new-car model card covers every variant. The lead must
    -- name one (leads.new_car_model_id, same brand + model) when the price list
    -- has 2+ priced variants; the price is that variant's for the card owner's
    -- zone, the same price get_new_car_listing_info shows.
    if v_car.new_car_model_id is not null and not coalesce(v_car.new_car_unit, false) then
      select * into v_card from public.new_car_models where id = v_car.new_car_model_id;
      select new_car_price_zone(p.state, p.city) into v_zone from public.profiles p where p.id = v_car.dealer_id;
      select count(*) into v_n from public.new_car_models vm
       where vm.brand = v_card.brand and vm.model = v_card.model and vm.is_active
         and public.new_car_zone_price(vm, v_zone) is not null;
      select * into v_var from public.new_car_models
       where id = v_lead.new_car_model_id and brand = v_card.brand and model = v_card.model and is_active;
      if v_var.id is null then
        if v_n >= 2 then raise exception 'pick_variant'; end if;
        v_var := v_card;
      end if;
      v_price := coalesce(public.new_car_zone_price(v_var, v_zone), v_car.selling_price);
      v_label := concat_ws(' ', v_car.year::text, v_var.brand, v_var.model, nullif(v_var.variant, ''));
    end if;
  else
    -- A dealer's car on a broker lead has no car on the lead: the salesman's
    -- screen sends the label and price it already shows.
    v_label := left(nullif(btrim(coalesce(p_car_label, '')), ''), 80);
    v_price := p_price;
  end if;
  if v_label is null or v_price is null or v_price <= 0 or v_price > 5000000 then raise exception 'no_car'; end if;

  v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  perform set_config('app.loan_link', '1', true);
  insert into public.loan_checks (salesman_id, dealer_id, lead_id, listing_id, buyer_name, answers, outcome, source,
    link_token_hash, link_car, link_sent_at)
  values (v_uid, public.get_my_dealer_id(), v_lead.id, v_lead.car_listing_id, v_lead.buyer_name, '{}'::jsonb, null, 'link',
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    jsonb_build_object('label', v_label, 'price', round(v_price), 'photo', v_photo), now())
  on conflict (lead_id) do update set
    source = 'link', link_token_hash = excluded.link_token_hash, link_car = excluded.link_car,
    link_sent_at = now(), opened_at = null, consent_at = null, consent_version = null, marketing_consent = null,
    started_at = null, last_seen_at = null, last_step = null, completed_at = null, delete_after = null,
    listing_id = coalesce(excluded.listing_id, public.loan_checks.listing_id);
  return v_token;
end $$;

revoke all on function public.loan_check_link_create(uuid, text, numeric) from public, anon;
grant execute on function public.loan_check_link_create(uuid, text, numeric) to authenticated;

commit;
