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
