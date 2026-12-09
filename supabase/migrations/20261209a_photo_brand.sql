-- PHOTO-MARK 2 (owner, 2026-12-09): whose logo goes on a car's first photo.
-- QUEUED: apply after midnight Malaysia time, only when nobody is live.
--
-- One answer for /api/photo-mark (api/_cards/mark.js), which runs as anon:
--   * a dealer's car (the dealer, or a salesman linked to them, listed it) -> the dealer's storefront logo
--   * a standalone salesman's car -> their own logo (profiles.logo_url), ONLY while they have Premium
--     (salesman_has_full_page); Lite and a lapsed trial get none
--   * a new-car model card, a car that is not public, or a logo outside our own storage -> none
-- Returns a URL only, never the profile row. anon cannot read profiles, so this is the one way in.

create or replace function public.get_photo_brand(p_slug text)
returns text
language sql
stable
security definer
set search_path to 'public'
as $function$
  with car as (
    select v.dealer_id
      from public_car_listings v
     where v.slug = p_slug
       and not coalesce(v.is_model_card, false)
     limit 1
  ), seller as (
    select p.id, p.role, p.dealer_id, p.logo_url, p.site_logo_url
      from profiles p
      join car on car.dealer_id = p.id
  ), pick as (
    select case
             when s.role = 'salesman' and s.dealer_id is null then
               case when public.salesman_has_full_page(s.id) then s.logo_url end
             when s.role = 'salesman' then null
             else s.site_logo_url
           end as url
      from seller s
  )
  select url
    from pick
   where url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/(avatars|car-images)/'
$function$;

revoke all on function public.get_photo_brand(text) from public;
revoke all on function public.get_photo_brand(text) from anon;
grant execute on function public.get_photo_brand(text) to anon, authenticated, service_role;
