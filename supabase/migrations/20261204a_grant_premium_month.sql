-- Console "Add a month (no payment)": move a standalone seller's Premium forward
-- WITHOUT writing a subscription_payments row.
--
-- Why not record_subscription_payment: that logs a payment, and the second paid row
-- of an invited seller pays their inviter a free month (grant_referral_reward).
-- A gifted month is not revenue and must never earn a referral reward, so this
-- function touches only the seller's own dates.
--
-- Same date rule as record_subscription_payment: paid THROUGH a date, counted from
-- today if the seller already lapsed, else from the current end date.
-- Superadmin only, checked inside (anonymous guests hold the `authenticated` role).
begin;

create or replace function public.grant_premium_months(p_user uuid, p_months integer default 1)
returns timestamptz
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  target public.profiles%rowtype;
  v_end  timestamptz;
begin
  if not is_superadmin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_months is null or p_months < 1 or p_months > 12 then
    raise exception 'months must be 1 to 12' using errcode = '22023';
  end if;
  select * into target from public.profiles where id = p_user for update;
  if not found then raise exception 'account not found' using errcode = 'P0002'; end if;
  -- Standalone sellers only: a dealer-linked salesman rides on the dealer's plan and
  -- a dealer has no plan_expires_at.
  if not (target.role = 'salesman' and target.dealer_id is null) then
    raise exception 'only a standalone seller has Premium time' using errcode = '22023';
  end if;

  update public.profiles
     set plan = 'salesman_full',
         plan_expires_at = greatest(now(), coalesce(plan_expires_at, now()))
                           + make_interval(months => p_months),
         payment_status = null,
         subscription_status = 'active'
   where id = p_user
  returning plan_expires_at into v_end;

  return v_end;
end;
$function$;

revoke all on function public.grant_premium_months(uuid, integer) from public;
revoke all on function public.grant_premium_months(uuid, integer) from anon;
grant execute on function public.grant_premium_months(uuid, integer) to authenticated, service_role;

commit;
