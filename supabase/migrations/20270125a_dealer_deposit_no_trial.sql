-- No free trial for dealer plans (owner, 2027-01-02): a new dealer starts with a 50% deposit.
-- profiles' column defaults (and prevent_profile_privilege_escalation) give every new dealer a
-- 14-day trial. This small trigger runs after that one (the zz name sorts last) and starts a
-- NEW dealer unpaid instead: no listings and no public storefront until the console logs the
-- payment (record_subscription_payment sets 'active'), and payment_status 'pending' puts the
-- payment screen over the dashboard. Sellers and existing dealers, trials included, are untouched.
-- Run it in the same release as that code (00:00-09:00 MYT): staging shares the live database,
-- so running it early would change drevo.my while its sign up still promises a trial.
create or replace function public.dealer_starts_unpaid()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.role = 'dealer'
     and (tg_op = 'INSERT' or old.role is distinct from 'dealer')
     and not is_superadmin() then
    new.subscription_status := 'expired';
    new.trial_ends_at := null;
    new.payment_status := 'pending';
  end if;
  return new;
end;
$function$;
revoke all on function public.dealer_starts_unpaid() from public, anon, authenticated;

drop trigger if exists trg_zz_dealer_starts_unpaid on public.profiles;
create trigger trg_zz_dealer_starts_unpaid
  before insert or update of role on public.profiles
  for each row execute function public.dealer_starts_unpaid();
