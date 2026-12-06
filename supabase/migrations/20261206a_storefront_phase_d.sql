-- STOREFRONT phase D (owner, 2026-12-05): the dealer home page grows the sections a dealership
-- site is expected to have (research in the session: trade-in, finance, what you get, team, FAQ,
-- visit). One migration, one schema reload.
--
-- 1. storefront_layout_ok learns the seven new section ids and allows up to 30 sections.
-- 2. Two content columns on profiles, written by the dealer from Storefront > Content:
--      storefront_included  { items: [key...], warranty_months?: int }  what comes with every car
--      storefront_faq       [ { q, a } ... ]                             the dealer's own answers
--    Size-capped here; the app's rules file (src/utils/storefrontContent.js) mirrors the caps.
-- APPLIED 2026-12-05 ~20:00 UTC (04:00 MYT, nobody live).
-- 3. get_storefront_extras(subdomain): what the public page needs that profiles RLS hides from
--    anon: the two content columns and the dealer's team (name, photo, job title, page slug and
--    whether they have WhatsApp). NEVER a phone number: buttons go through /api/wa (CDP-3).
--    Same "public storefront" rule as get_dealer_recent_sales.

begin;

create or replace function public.storefront_layout_ok(p jsonb)
 returns boolean
 language sql
 immutable
 set search_path to 'pg_catalog', 'public'
as $function$
  -- coalesce: a CHECK passes on NULL, so a missing key must read as false, never unknown.
  select coalesce(p is null or (
    jsonb_typeof(p) = 'object'
    and p->>'v' = '1'
    and jsonb_typeof(p->'sections') = 'array'
    and jsonb_array_length(p->'sections') <= 30
    and pg_column_size(p) <= 4096
    and not exists (
      select 1 from jsonb_array_elements(p->'sections') s
      where jsonb_typeof(s) <> 'object'
         or coalesce(s->>'id', '') not in ('hero', 'strip', 'brands', 'video', 'hot_deals', 'browse', 'cars', 'about',
                                          'reviews', 'sold', 'deliveries', 'why', 'stats', 'how', 'testimonials',
                                          'calculator', 'contact',
                                          'shop', 'included', 'tradein', 'finance', 'team', 'faq', 'visit')
         or jsonb_typeof(s->'on') is distinct from 'boolean'
         or coalesce(s->>'variant', '') not in ('a', 'b', 'c')
    )
  ), false)
$function$;

alter table public.profiles
  add column if not exists storefront_included jsonb,
  add column if not exists storefront_faq jsonb;

alter table public.profiles
  add constraint profiles_storefront_included_ok check (
    storefront_included is null or (
      jsonb_typeof(storefront_included) = 'object'
      and pg_column_size(storefront_included) <= 2048
    )),
  add constraint profiles_storefront_faq_ok check (
    storefront_faq is null or (
      jsonb_typeof(storefront_faq) = 'array'
      and jsonb_array_length(storefront_faq) <= 10
      and pg_column_size(storefront_faq) <= 8192
    ));

create or replace function public.get_storefront_extras(p_subdomain text)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select jsonb_build_object(
    'included', p.storefront_included,
    'faq', p.storefront_faq,
    'team', coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', s.full_name, 'photo', s.avatar_url, 'title', s.job_title, 'slug', s.slug,
               'has_whatsapp', coalesce(s.whatsapp_number, '') <> '')
             order by s.full_name)
        from profiles s
       where s.dealer_id = p.id
         and s.role = 'salesman'
         and s.is_active = true
         and s.account_status is distinct from 'deleted'
         and coalesce(s.full_name, '') <> ''
         and coalesce(s.slug, '') <> ''
    ), '[]'::jsonb))
    from profiles p
   where p.subdomain = p_subdomain
     and p.role = any (array['dealer'::text, 'owner'::text, 'superadmin'::text])
     and p.payment_status is distinct from 'pending'
     and p.is_active = true
     and p.account_status is distinct from 'deleted'
   limit 1;
$function$;

revoke all on function public.get_storefront_extras(text) from public;
grant execute on function public.get_storefront_extras(text) to anon, authenticated;

commit;
