-- GOOGLE-REVIEWS (2026-12-23): a seller's own Google Business Profile reviews on their seller page.
--
-- NOT APPLIED when written. Needs 20261228a and 20261230a. Until it runs, the app shows nothing new.
--
-- Google's Business Profile API rules this follows: stored copies are kept at most 30 days, are never
-- edited or combined with other ratings, and keep Google's name on them.
-- Facebook Page reviews are deliberately NOT here: Meta removed reading Page recommendations from
-- Graph API v22 on, and v21 ends 21 Jan 2027.
--
-- What it adds:
--   1. seller_google_listing    one row per seller: the switch, Google's own total + average, last sync.
--   2. seller_google_reviews    the copy of the reviews (newest 50). Read: the seller's own rows (RLS).
--                               Write: service role only, through (4).
--   3. set_seller_google_reviews(p_on)   the seller's one write path. Caller = auth.uid().
--   4. seller_google_reviews_replace / _tried / _clear / _due   service role only (edge function).
--   5. get_seller_google_reviews(p_seller)   what the PUBLIC page reads: only when the switch is on
--                               and the copy is under 30 days old; public fields only.
--   6. seller_google_reviews_purge() + daily cron   deletes copies older than 30 days.
--   7. cron 'seller-social-sweep'   same job, now also runs when a copy is due for a refresh.
--
-- How it connects:
--   zernio-seller/reviews.ts  -> Zernio GET /inbox/reviews -> (4)
--   src/components/autopost/GoogleReviewsCard.jsx (seller's switch) -> (3)
--   src/components/reviews/GoogleReviews.jsx (seller page) -> (5)
-- Safe to run twice. Rollback at the bottom.
begin;

create table if not exists public.seller_google_listing (
  seller_id    uuid primary key references public.profiles(id) on delete cascade,
  shown        boolean not null default false,
  account_id   text,
  total        integer,
  average      numeric(2,1),
  synced_at    timestamptz,
  last_try_at  timestamptz,
  updated_at   timestamptz not null default now()
);

create table if not exists public.seller_google_reviews (
  seller_id     uuid not null references public.seller_google_listing(seller_id) on delete cascade,
  external_id   text not null,
  reviewer_name text not null,
  rating        smallint not null check (rating between 1 and 5),
  body          text,
  reply_text    text,
  review_url    text,
  reviewed_at   timestamptz,
  primary key (seller_id, external_id)
);

alter table public.seller_google_listing enable row level security;
alter table public.seller_google_reviews enable row level security;
drop policy if exists seller_google_listing_own on public.seller_google_listing;
create policy seller_google_listing_own on public.seller_google_listing
  for select to authenticated using (seller_id = auth.uid());
drop policy if exists seller_google_reviews_own on public.seller_google_reviews;
create policy seller_google_reviews_own on public.seller_google_reviews
  for select to authenticated using (seller_id = auth.uid());
revoke all on public.seller_google_listing, public.seller_google_reviews from anon, authenticated;
grant select on public.seller_google_listing, public.seller_google_reviews to authenticated;
grant all on public.seller_google_listing, public.seller_google_reviews to service_role;

create or replace function public.set_seller_google_reviews(p_on boolean)
returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  -- Same rule as set_seller_autopost: a solo seller's own account.
  if not exists (select 1 from public.profiles where id = me and dealer_id is null) then
    raise exception 'not_allowed';
  end if;
  insert into public.seller_google_listing as l (seller_id, shown, updated_at)
  values (me, coalesce(p_on, false), now())
  on conflict (seller_id) do update set shown = excluded.shown, updated_at = now();
end $$;
revoke all on function public.set_seller_google_reviews(boolean) from public, anon;
grant execute on function public.set_seller_google_reviews(boolean) to authenticated;

-- One sync, in one go: reviews Google no longer returns are deleted, unchanged rows are not rewritten.
create or replace function public.seller_google_reviews_replace(
  p_seller uuid, p_account text, p_total integer, p_average numeric, p_rows jsonb)
returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  insert into public.seller_google_listing as l (seller_id, account_id, total, average, synced_at, last_try_at, updated_at)
  values (p_seller, p_account, p_total, p_average, now(), now(), now())
  on conflict (seller_id) do update set account_id = excluded.account_id, total = excluded.total,
    average = excluded.average, synced_at = now(), last_try_at = now();

  delete from public.seller_google_reviews r
   where r.seller_id = p_seller
     and not exists (select 1 from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) x where x->>'external_id' = r.external_id);

  insert into public.seller_google_reviews as r
    (seller_id, external_id, reviewer_name, rating, body, reply_text, review_url, reviewed_at)
  select p_seller, x->>'external_id', x->>'reviewer_name', (x->>'rating')::smallint,
         x->>'body', x->>'reply_text', x->>'review_url', (x->>'reviewed_at')::timestamptz
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) x
  on conflict (seller_id, external_id) do update set
    reviewer_name = excluded.reviewer_name, rating = excluded.rating, body = excluded.body,
    reply_text = excluded.reply_text, review_url = excluded.review_url, reviewed_at = excluded.reviewed_at
  where (r.reviewer_name, r.rating, r.body, r.reply_text, r.review_url, r.reviewed_at)
        is distinct from
        (excluded.reviewer_name, excluded.rating, excluded.body, excluded.reply_text, excluded.review_url, excluded.reviewed_at);
end $$;
revoke all on function public.seller_google_reviews_replace(uuid, text, integer, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.seller_google_reviews_replace(uuid, text, integer, numeric, jsonb) to service_role;

create or replace function public.seller_google_reviews_tried(p_seller uuid)
returns void language sql security definer set search_path = pg_catalog, public as $$
  update public.seller_google_listing set last_try_at = now() where seller_id = p_seller;
$$;
revoke all on function public.seller_google_reviews_tried(uuid) from public, anon, authenticated;
grant execute on function public.seller_google_reviews_tried(uuid) to service_role;

-- The Google account was disconnected: forget the copy and turn the switch off.
create or replace function public.seller_google_reviews_clear(p_seller uuid)
returns void language sql security definer set search_path = pg_catalog, public as $$
  delete from public.seller_google_listing where seller_id = p_seller;
$$;
revoke all on function public.seller_google_reviews_clear(uuid) from public, anon, authenticated;
grant execute on function public.seller_google_reviews_clear(uuid) to service_role;

create or replace function public.seller_google_reviews_due(p_limit int default 5)
returns table (seller_id uuid)
language sql stable security definer set search_path = pg_catalog, public as $$
  select l.seller_id from public.seller_google_listing l
  where l.shown and (l.last_try_at is null or l.last_try_at < now() - interval '24 hours')
  order by l.last_try_at nulls first
  limit greatest(coalesce(p_limit, 5), 1);
$$;
revoke all on function public.seller_google_reviews_due(int) from public, anon, authenticated;
grant execute on function public.seller_google_reviews_due(int) to service_role;

-- The public read. Everything Google sent is shown, good or bad; nothing is filtered by rating.
create or replace function public.get_seller_google_reviews(p_seller uuid)
returns jsonb
language sql stable security definer set search_path = pg_catalog, public as $$
  select jsonb_build_object(
    'total', l.total,
    'average', l.average,
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.external_id, 'name', r.reviewer_name, 'rating', r.rating, 'body', r.body,
               'reply', r.reply_text, 'url', r.review_url, 'at', r.reviewed_at)
             order by r.reviewed_at desc nulls last)
      from public.seller_google_reviews r where r.seller_id = l.seller_id), '[]'::jsonb))
  from public.seller_google_listing l
  where l.seller_id = p_seller and l.shown and l.synced_at > now() - interval '30 days';
$$;
revoke all on function public.get_seller_google_reviews(uuid) from public;
grant execute on function public.get_seller_google_reviews(uuid) to anon, authenticated;

create or replace function public.seller_google_reviews_purge()
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  delete from public.seller_google_reviews r
   using public.seller_google_listing l
   where l.seller_id = r.seller_id and (l.synced_at is null or l.synced_at < now() - interval '29 days');
  update public.seller_google_listing set total = null, average = null, synced_at = null
   where synced_at < now() - interval '29 days';
end $$;
revoke all on function public.seller_google_reviews_purge() from public, anon, authenticated;
grant execute on function public.seller_google_reviews_purge() to service_role;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'seller-google-reviews-purge') then perform cron.unschedule('seller-google-reviews-purge'); end if;
  if exists (select 1 from cron.job where jobname = 'seller-social-sweep') then perform cron.unschedule('seller-social-sweep'); end if;
end $$;

-- 19:35 UTC = 3:35 AM Malaysia time.
select cron.schedule('seller-google-reviews-purge', '35 19 * * *', $cron$ select public.seller_google_reviews_purge(); $cron$);

select cron.schedule('seller-social-sweep', '0,15,30,45 * * * *', $cron$
  select net.http_post(
    url     := 'https://lemdkdizdlcirhbzqlos.supabase.co/functions/v1/zernio-seller',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || coalesce(public.get_cron_edge_key(), '')
    ),
    body    := '{"action":"sweep"}'::jsonb
  )
  where exists (select 1 from public.seller_social_queue where status = 'queued')
     or exists (select 1 from public.seller_comment_dm_due(1))
     or exists (select 1 from public.seller_google_reviews_due(1));
$cron$);

commit;

-- Rollback:
--   re-run the cron block of 20261230a (without the third condition), then:
--   select cron.unschedule('seller-google-reviews-purge');
--   drop function if exists public.get_seller_google_reviews(uuid), public.set_seller_google_reviews(boolean),
--     public.seller_google_reviews_replace(uuid, text, integer, numeric, jsonb), public.seller_google_reviews_tried(uuid),
--     public.seller_google_reviews_clear(uuid), public.seller_google_reviews_due(int), public.seller_google_reviews_purge();
--   drop table if exists public.seller_google_reviews, public.seller_google_listing;
