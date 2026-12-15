-- SELLER-PROOF (owner, 2026-12-14): two public COUNTS for /for-salesmen. Counts only: no id, name, slug, plan list.
-- The owner's own test accounts (OWNER_TEST_SLUGS, src/utils/newsFunnel.js) are left out of both.
-- cars    = live used/recon cars (model cards and the owner's test accounts left out).
-- sellers = finished-signup, switched-on salesman accounts (solo + linked), not deleted.
-- paying  = solo sellers with a logged payment whose paid-through date is still ahead (same idea as billingState "paid").
begin;

create or replace function public.get_seller_proof()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'cars', (
      select count(*) from public.public_car_listings v
      left join public.profiles o on o.id = v.dealer_id
      where v.status = 'available' and not coalesce(v.is_model_card, false)
        and lower(coalesce(o.slug, '')) not in ('premiummotors', 'airymotors')
    ),
    'sellers', count(*),
    'paying', count(*) filter (
      where p.dealer_id is null
        and p.plan_expires_at > now()
        and exists (select 1 from public.subscription_payments sp where sp.user_id = p.id)
    )
  )
  from public.profiles p
  where p.role = 'salesman'
    and p.plan is distinct from 'superadmin'
    and lower(coalesce(p.slug, '')) not in ('premiummotors', 'airymotors')
    and coalesce(p.account_status, 'active') <> 'deleted'
    and coalesce(p.is_active, true)
    and coalesce(p.onboarding_complete, false);
$$;

revoke all on function public.get_seller_proof() from public;
grant execute on function public.get_seller_proof() to anon, authenticated, service_role;

commit;
