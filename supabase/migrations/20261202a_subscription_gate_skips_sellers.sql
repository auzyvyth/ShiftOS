-- 20261202a: the dealer-subscription gate stops blocking standalone sellers.
--
-- enforce_active_subscription (BEFORE INSERT on car_listings) was built for dealers.
-- For a standalone salesman `subscription_status` means nothing (Lite is free, Premium is
-- `plan_expires_at`), but a stale 'trial' with a past `trial_ends_at` still raised
-- subscription_inactive. So a PAYING Premium seller (plan_expires_at in the future) and
-- every Lite seller whose old trial stamp had passed could not add any car. Inside
-- new_car_add_cards the error was swallowed to 'error', so the form only said
-- "Couldn't save. Try again."
--
-- A standalone salesman's limits are the listing cap (enforce_listing_cap, entitlement
-- based) and the Premium lapse sweep, never this gate. A linked salesman's car carries the
-- DEALER's id, so the dealer's own status still applies to them.

create or replace function public.enforce_active_subscription()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
    v_role text;
    v_status text;
    v_trial timestamptz;
begin
    if new.dealer_id is null then
        return new;
    end if;

    if new.new_car_unit then
        return new;
    end if;

    select role, subscription_status, trial_ends_at
      into v_role, v_status, v_trial
      from public.profiles
     where id = new.dealer_id;

    if v_role in ('superadmin', 'salesman') then
        return new;
    end if;

    if v_status is null or v_status = 'active' then
        return new;
    end if;

    if v_status = 'trial' and v_trial is not null and v_trial > now() then
        return new;
    end if;

    raise exception 'subscription_inactive'
        using hint = 'Your trial has ended. Activate your subscription to continue',
              detail = format('status=%s trial_ends_at=%s', v_status, v_trial);
end;
$function$;

-- new_car_add_cards: report WHY a card was not made. It turned every failure into
-- 'error', so the form could only say "Couldn't save. Try again." Now the reason code
-- (subscription_inactive, listing_cap_exceeded, new_car_wrong_brand, ...) comes back as
-- the result and NewCarForm turns it into plain words. Same logic as before otherwise.
create or replace function public.new_car_add_cards(p_models text[])
returns table(model text, result text)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  p profiles%rowtype;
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
  v_dealer := get_my_dealer_id();

  for v_model in
    select distinct m from unnest(coalesce(p_models, '{}')) m where btrim(m) <> '' limit 30
  loop
    model := v_model;
    select images into v_imgs from new_car_model_media mm
     where mm.brand = p.new_car_brand and mm.model = v_model;
    select id, price_peninsular into v_mid, v_price from new_car_models nm
     where nm.brand = p.new_car_brand and nm.model = v_model and nm.is_active
     order by nm.price_peninsular limit 1;

    if v_imgs is null then result := 'no_photos';
    elsif v_mid is null then result := 'unavailable';
    elsif exists (select 1 from car_listings c
                   where c.dealer_id = v_dealer and c.brand = p.new_car_brand and c.model = v_model
                     and c.new_car_model_id is not null and not c.new_car_unit
                     and c.status <> all (array['sold','archived'])) then
      result := 'already_listed';
    else
      begin
        perform set_config('app.stock_cards', 'on', true);
        -- Price, variant, specs and slug are set by new_car_card_fill.
        insert into car_listings (dealer_id, assigned_to, new_car_model_id, brand, model,
                                  selling_price, condition, state, city, status, images, stock_photos)
        values (v_dealer, v_uid, v_mid, p.new_car_brand, v_model,
                v_price, 'new', p.state, p.city, 'available', v_imgs, true);
        perform set_config('app.stock_cards', '', true);
        result := 'added';
      exception
        when unique_violation then result := 'already_listed';
        when others then
          result := case
            when sqlerrm = 'new_car_no_price_for_zone' then 'no_price_for_area'
            when sqlerrm ~ '^[a-z_]+$' then sqlerrm   -- our own reason codes
            else 'error'
          end;
      end;
    end if;
    return next;
  end loop;
end $function$;
