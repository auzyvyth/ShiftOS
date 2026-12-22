-- COMMENT-DM (2026-12-23): a buyer comments HARGA / LOAN / MINAT / INFO on a seller's Facebook or
-- Instagram car post, and Zernio sends them a DM with the car link.
--
-- NOT APPLIED. Waits for the owner's word and the 00:00-09:00 MYT window. Run it BEFORE deploying
-- the new `zernio-seller` or the other way round, both are safe: without it the function makes no
-- automations and the app hides the switch. Needs 20261228a.
--
-- What it adds:
--   1. seller_autopost_settings.comment_dm   the seller's switch, default on.
--   2. set_seller_comment_dm(p_on)           the one write path. Caller = auth.uid().
--   3. seller_comment_automations            one row per Zernio automation (post x network).
--                                            Read: the seller's own rows (RLS). Write: the edge
--                                            function (service role) only.
--   4. seller_comment_dm_due(p_limit)        rows whose automation must be paused, resumed or
--                                            deleted. Service role only.
--   5. cron 'seller-social-sweep'            same job, now also runs when something is due.
--
-- How it connects:
--   zernio-seller/comments.ts addCommentDm()  -> inserts rows after a post (index.ts, sweep.ts)
--   cron -> zernio-seller {action:'sweep'} -> syncCommentDms() -> seller_comment_dm_due()
--   src/components/autopost/CommentDmCard.jsx -> reads comment_dm, calls set_seller_comment_dm()
-- Safe to run twice. Rollback at the bottom.
begin;

alter table public.seller_autopost_settings
  add column if not exists comment_dm boolean not null default true;

create or replace function public.set_seller_comment_dm(p_on boolean)
returns public.seller_autopost_settings
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  me uuid := auth.uid();
  r  public.seller_autopost_settings;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  -- Same rule as set_seller_autopost: a solo seller's own account.
  if not exists (select 1 from public.profiles where id = me and dealer_id is null) then
    raise exception 'not_allowed';
  end if;
  insert into public.seller_autopost_settings as s (seller_id, comment_dm, updated_at)
  values (me, coalesce(p_on, true), now())
  on conflict (seller_id) do update set comment_dm = excluded.comment_dm, updated_at = now()
  returning * into r;
  return r;
end $$;
revoke all on function public.set_seller_comment_dm(boolean) from public, anon;
grant execute on function public.set_seller_comment_dm(boolean) to authenticated;

-- seller_id / listing_id go null (not cascade) when the seller or car is deleted, so the sweep can
-- still delete the automation on Zernio before the row goes.
create table if not exists public.seller_comment_automations (
  id             uuid primary key default gen_random_uuid(),
  seller_id      uuid references public.profiles(id) on delete set null,
  listing_id     uuid references public.car_listings(id) on delete set null,
  zernio_post_id text not null,
  platform       text not null check (platform in ('facebook','instagram')),
  automation_id  text not null,
  active         boolean not null default true,
  tries          int not null default 0,
  created_at     timestamptz not null default now(),
  constraint seller_comment_automations_once unique (zernio_post_id, platform)
);
create index if not exists seller_comment_automations_seller on public.seller_comment_automations (seller_id);
create index if not exists seller_comment_automations_listing on public.seller_comment_automations (listing_id);
alter table public.seller_comment_automations enable row level security;
drop policy if exists seller_comment_automations_own on public.seller_comment_automations;
create policy seller_comment_automations_own on public.seller_comment_automations
  for select to authenticated using (seller_id = auth.uid());
revoke all on public.seller_comment_automations from anon;
revoke insert, update, delete on public.seller_comment_automations from authenticated;

-- On only while the car is live AND the seller's switch is on. gone = delete it on Zernio.
create or replace function public.seller_comment_dm_due(p_limit int default 40)
returns table (id uuid, automation_id text, gone boolean, want boolean, tries int)
language sql stable security definer set search_path = pg_catalog, public as $$
  select x.id, x.automation_id, x.gone, x.want, x.tries
  from (
    select a.id, a.automation_id, a.active, a.tries, a.created_at,
           (a.seller_id is null or c.id is null) as gone,
           coalesce(c.status in ('available','active') and coalesce(s.comment_dm, true), false) as want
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
  where exists (select 1 from public.seller_social_queue where status = 'queued')
     or exists (select 1 from public.seller_comment_dm_due(1));
$cron$);

commit;

-- Rollback:
--   re-run the cron block of 20261228a (queue-only condition), then:
--   drop function if exists public.seller_comment_dm_due(int);
--   drop function if exists public.set_seller_comment_dm(boolean);
--   drop table if exists public.seller_comment_automations;
--   alter table public.seller_autopost_settings drop column if exists comment_dm;
