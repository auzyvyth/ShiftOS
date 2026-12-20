-- SEO-HUBS (owner, 2026-12-20): advisor hub pages /sales-advisors/{brand}/{state}/{city}
-- and the sitemap's lastmod for /s/{slug}.  QUEUED: write-only until the owner says yes.
-- Apply in the 00:00-09:00 MYT window (staging shares the live database).
--
-- Where this connects:
--   get_advisor_directory()  -> api/og.js (crawler HTML for the hubs), api/sitemap.js (hub URLs +
--                               /s/ lastmod), src/pages/AdvisorHubPage.jsx (the page people see).
--                               All three turn the rows into hubs with ONE file:
--                               src/utils/advisorHubs.js (npm run test:advisorhubs).
--   profiles.profile_updated_at -> stamped by trg_zzzz_profile_public_touch below, read by the
--                               function as the "profile changed" half of lastmod.
--
-- Until this runs, the code is safe: the RPC call returns nothing, the hubs 404 for
-- crawlers, the page shows "not found", and the sitemap falls back to the old
-- get_public_agent_slugs list (all /s/ pages, as before).

-- 1. When did the PUBLIC part of a seller's page last change? (profiles has no updated_at.)
--    Nullable, no default: adding it does not rewrite the table. Null = never changed since
--    this column was added; the function falls back to created_at.
alter table public.profiles add column if not exists profile_updated_at timestamptz;

comment on column public.profiles.profile_updated_at is
  'SEO-HUBS: last change to a field shown on the public mini page (set by trg_zzzz_profile_public_touch only). Sitemap lastmod.';

create or replace function public.profile_public_touch()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  -- Only the trigger writes this column: a value sent by the browser is replaced.
  if (new.full_name, new.slug, new.avatar_url, new.cover_url, new.bio, new.job_title,
      new.dealership, new.new_car_brand, new.city, new.state, new.areas_covered,
      new.specializations)
     is distinct from
     (old.full_name, old.slug, old.avatar_url, old.cover_url, old.bio, old.job_title,
      old.dealership, old.new_car_brand, old.city, old.state, old.areas_covered,
      old.specializations)
  then
    new.profile_updated_at := now();
  else
    new.profile_updated_at := old.profile_updated_at;
  end if;
  return new;
end;
$$;

revoke all on function public.profile_public_touch() from public, anon, authenticated;

-- Named zzzz so it runs AFTER every guard trigger on profiles (they fire in name order) and stamps
-- only what was really saved.
drop trigger if exists trg_zzzz_profile_public_touch on public.profiles;
create trigger trg_zzzz_profile_public_touch
  before update on public.profiles
  for each row
  when (old.role = 'salesman' or new.role = 'salesman')
  execute function public.profile_public_touch();

-- 2. One public read for the hubs and the sitemap.
--    "Active" = the same rule as get_public_agent_slugs (live salesman with at least one
--    available/reserved car), so a hub never lists a page that has nothing on it.
--    Returns ONLY what the mini page already shows the public:
--      name   = public_seller_name (a Lite seller with no dealer shows the page name, not
--               their full name, same as get_salesman_by_slug)
--      areas, job_title = Premium (full page) only, same gate as get_agent_about.
--    Never a phone, WhatsApp number, email, IC, address or plan detail.
create or replace function public.get_advisor_directory()
returns table(
  slug        text,
  name        text,
  avatar_url  text,
  dealership  text,
  brand       text,
  seller_type text,
  city        text,
  state       text,
  areas       text,
  job_title   text,
  full_page   boolean,
  verified    boolean,
  cars        integer,
  lastmod     timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with agent_cars as (
    select c.dealer_id as salesman_id, c.id, c.created_at
      from car_listings c
     where c.status in ('available', 'reserved')
    union all
    select c.assigned_to, c.id, c.created_at
      from car_listings c
     where c.assigned_to is not null
       and c.status in ('available', 'reserved')
    union all
    select sl.salesman_id, c.id, c.created_at
      from salesman_listings sl
      join car_listings c on c.id = sl.listing_id
     where c.status in ('available', 'reserved')
  ),
  per as (
    select salesman_id, count(distinct id)::int as cars, max(created_at) as last_car
      from agent_cars
     group by salesman_id
  )
  select p.slug,
         public.public_seller_name(p.full_name, p.slug, p.dealer_id),
         p.avatar_url,
         nullif(btrim(p.dealership), ''),
         nullif(btrim(p.new_car_brand), ''),
         p.seller_type,
         nullif(btrim(p.city), ''),
         nullif(btrim(p.state), ''),
         case when f.full_page then nullif(btrim(p.areas_covered), '') end,
         case when f.full_page then nullif(btrim(p.job_title), '') end,
         f.full_page,
         coalesce(p.is_verified, false),
         per.cars,
         greatest(per.last_car, p.profile_updated_at, p.created_at)
    from profiles p
    join per on per.salesman_id = p.id
    cross join lateral (select public.salesman_has_full_page(p.id) as full_page) f
   where p.role = 'salesman'
     and p.slug is not null
     and p.slug <> ''
     and coalesce(p.is_active, true) = true
     and p.suspended_at is null
     and p.deleted_at is null
     and coalesce(p.account_status, 'active') <> 'deleted';
$$;

revoke all on function public.get_advisor_directory() from public;
grant execute on function public.get_advisor_directory() to anon, authenticated;
