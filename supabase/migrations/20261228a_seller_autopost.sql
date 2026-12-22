-- SELLER-SOCIAL step 2 (2026-12-22), part of the Pro plan for recon and used sellers (docs/PRO.md):
-- a seller's cars post THEMSELVES to the seller's own
-- connected Facebook Page and Instagram (TikTok gets a "ready, tap to post" alert, because TikTok
-- needs the seller's approval on every post).
--
-- NOT APPLIED. Waits for the owner's word and the 00:00-09:00 MYT window. Until it runs, the app
-- hides the "Siar automatik" card (the settings read fails) and nothing posts by itself.
-- Deploy edge function `zernio-seller` (with sweep.ts) BEFORE this runs, or the cron call 404s.
--
-- What it adds:
--   1. seller_autopost_settings  one row per seller: on/off, which networks, which events.
--                                Read: the seller's own row (RLS). Write: set_seller_autopost() only.
--   2. seller_social_queue       one row per thing to post: a car went live ('new'), its price went
--                                down ('price'), it sold ('sold' = take the Facebook post down). Unique per car + kind + ref, so a car
--                                that goes live twice, or a retry, never posts twice.
--                                Read: the seller's own rows (RLS). Write: the trigger and the edge
--                                function (service role) only.
--   3. trg_seller_social_queue   on car_listings: fills the queue when a seller with autopost on
--                                publishes a car, drops its price, or marks it sold.
--   4. cron 'seller-social-sweep' every 15 minutes on :00/:15/:30/:45 (IO-5): calls edge function
--                                `zernio-seller` {action:'sweep'} with the Vault cron key, only when
--                                something is queued (the where-exists guard costs nothing).
-- Who reads it: supabase/functions/zernio-seller/sweep.ts, src/components/autopost/AutoPostCard.jsx.
-- Map: docs/DATABASE_MAP.md (Active, SELLER-SOCIAL). Plan: docs/PRO.md, docs/DREVO_ACTION_PLAN.md Part 3.

-- 1. Settings -----------------------------------------------------------------------------------
create table if not exists public.seller_autopost_settings (
  seller_id   uuid primary key references public.profiles(id) on delete cascade,
  enabled     boolean not null default false,
  platforms   text[]  not null default array['facebook','instagram']::text[],
  post_new    boolean not null default true,
  post_price  boolean not null default true,
  updated_at  timestamptz not null default now(),
  -- facebook / instagram = a feed post, *_story = a Story (both may be on), tiktok = the hand-post alert
  constraint seller_autopost_platforms_ok check (platforms <@ array['facebook','instagram','tiktok','facebook_story','instagram_story']::text[])
);
alter table public.seller_autopost_settings enable row level security;
drop policy if exists seller_autopost_settings_own on public.seller_autopost_settings;
create policy seller_autopost_settings_own on public.seller_autopost_settings
  for select to authenticated using (seller_id = auth.uid());
revoke all on public.seller_autopost_settings from anon;
revoke insert, update, delete on public.seller_autopost_settings from authenticated;

-- The one write path. The caller is auth.uid(), never an argument.
create or replace function public.set_seller_autopost(
  p_enabled boolean, p_platforms text[], p_new boolean, p_price boolean
) returns public.seller_autopost_settings
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  me uuid := auth.uid();
  r  public.seller_autopost_settings;
  pf text[];
begin
  if me is null then raise exception 'not_signed_in'; end if;
  -- Only a solo seller's own account (a linked salesman posts through the dealer, later).
  if not exists (select 1 from public.profiles where id = me and dealer_id is null) then
    raise exception 'not_allowed';
  end if;
  select coalesce(array_agg(distinct x), '{}') into pf
    from unnest(coalesce(p_platforms, '{}')) x where x in ('facebook','instagram','tiktok','facebook_story','instagram_story');
  insert into public.seller_autopost_settings as s (seller_id, enabled, platforms, post_new, post_price, updated_at)
  values (me, coalesce(p_enabled,false), pf, coalesce(p_new,true), coalesce(p_price,true), now())
  on conflict (seller_id) do update set enabled = excluded.enabled, platforms = excluded.platforms,
    post_new = excluded.post_new, post_price = excluded.post_price, updated_at = now()
  returning * into r;
  return r;
end $$;
revoke all on function public.set_seller_autopost(boolean, text[], boolean, boolean) from public, anon;
grant execute on function public.set_seller_autopost(boolean, text[], boolean, boolean) to authenticated;

-- 2. Queue --------------------------------------------------------------------------------------
create table if not exists public.seller_social_queue (
  id             uuid primary key default gen_random_uuid(),
  seller_id      uuid not null references public.profiles(id) on delete cascade,
  listing_id     uuid not null references public.car_listings(id) on delete cascade,
  kind           text not null check (kind in ('new','price','sold')),
  ref            text not null default '',          -- price: the new price; else ''
  old_price      numeric,                           -- price: the price before the drop (it was live)
  status         text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  attempts       int  not null default 0,
  error          text,
  zernio_post_id text,
  created_at     timestamptz not null default now(),
  done_at        timestamptz,
  constraint seller_social_queue_once unique (listing_id, kind, ref)
);
create index if not exists seller_social_queue_due on public.seller_social_queue (created_at) where status = 'queued';
create index if not exists seller_social_queue_seller on public.seller_social_queue (seller_id, created_at desc);
alter table public.seller_social_queue enable row level security;
drop policy if exists seller_social_queue_own on public.seller_social_queue;
create policy seller_social_queue_own on public.seller_social_queue
  for select to authenticated using (seller_id = auth.uid());
revoke all on public.seller_social_queue from anon;
revoke insert, update, delete on public.seller_social_queue from authenticated;

-- 3. Trigger on car_listings ----------------------------------------------------------------------
create or replace function public._seller_social_enqueue()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  s public.seller_autopost_settings;
  live_now boolean := new.status in ('available','active');
  live_before boolean := tg_op = 'UPDATE' and old.status in ('available','active');
begin
  select * into s from public.seller_autopost_settings where seller_id = new.dealer_id and enabled;
  if not found then return new; end if;

  if live_now and not live_before and s.post_new then
    insert into public.seller_social_queue (seller_id, listing_id, kind)
    values (new.dealer_id, new.id, 'new') on conflict do nothing;
  elsif live_now and live_before and s.post_price
        and new.selling_price is not null and old.selling_price is not null
        and new.selling_price < old.selling_price and coalesce(new.hide_price, false) = false then
    insert into public.seller_social_queue (seller_id, listing_id, kind, ref, old_price)
    values (new.dealer_id, new.id, 'price', new.selling_price::text, old.selling_price) on conflict do nothing;
  elsif new.status = 'sold' and tg_op = 'UPDATE' and old.status is distinct from 'sold' then
    insert into public.seller_social_queue (seller_id, listing_id, kind)
    values (new.dealer_id, new.id, 'sold') on conflict do nothing;
  end if;
  return new;
exception when others then
  -- Never block a car save because of social posting.
  raise warning '_seller_social_enqueue failed (non-fatal): %', sqlerrm;
  return new;
end $$;
revoke all on function public._seller_social_enqueue() from public, anon, authenticated;

drop trigger if exists trg_seller_social_queue on public.car_listings;
create trigger trg_seller_social_queue
  after insert or update of status, selling_price on public.car_listings
  for each row execute function public._seller_social_enqueue();

-- 4. Schedule (IO-5: quarter hours only) ---------------------------------------------------------
do $$
begin
  if exists (select 1 from cron.job where jobname = 'seller-social-sweep') then perform cron.unschedule('seller-social-sweep'); end if;
end $$;

select cron.schedule('seller-social-sweep', '0,15,30,45 * * * *', $cron$
  select net.http_post(
    url     := 'https://lemdkdizdlcirhbzqlos.supabase.co/functions/v1/zernio-seller',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || coalesce(public.get_cron_edge_key(), '')
    ),
    body    := '{"action":"sweep"}'::jsonb
  )
  where exists (select 1 from public.seller_social_queue where status = 'queued');
$cron$);

