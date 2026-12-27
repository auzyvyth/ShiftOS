-- PRO-PAYWALL (owner, 2026-12-27: Pro is paid before anyone can use it).
-- The comment auto-reply did not check Pro, so it would have kept running after Pro ran out.
-- Now an automation is wanted only while the seller has Pro paid up (or is a superadmin), the same
-- rule as supabase/functions/zernio-seller/context.ts sellerAccess. When Pro runs out, the
-- 15-minute sweep pauses it; when Pro is paid again, it resumes.
-- Only this one function changes (20261230a made it). Safe to run twice. Rollback: re-run the
-- seller_comment_dm_due block of 20261230a.
begin;

create or replace function public.seller_comment_dm_due(p_limit int default 40)
returns table (id uuid, automation_id text, gone boolean, want boolean, tries int)
language sql stable security definer set search_path = pg_catalog, public as $$
  select x.id, x.automation_id, x.gone, x.want, x.tries
  from (
    select a.id, a.automation_id, a.active, a.tries, a.created_at,
           (a.seller_id is null or c.id is null) as gone,
           coalesce(c.status in ('available','active') and coalesce(s.comment_dm, true), false)
             and (exists (select 1 from public.pro_subscriptions ps
                           where ps.user_id = a.seller_id and ps.paid_until > now())
                  or exists (select 1 from public.profiles p
                              where p.id = a.seller_id and p.role = 'superadmin')) as want
    from public.seller_comment_automations a
    left join public.car_listings c on c.id = a.listing_id
    left join public.seller_autopost_settings s on s.seller_id = a.seller_id
  ) x
  where x.tries < 10 and (x.gone or x.active is distinct from x.want)
  order by x.tries, x.created_at
  limit greatest(coalesce(p_limit, 40), 1);
$$;
revoke all on function public.seller_comment_dm_due(int) from public, anon, authenticated;
grant execute on function public.seller_comment_dm_due(int) to service_role;

commit;
