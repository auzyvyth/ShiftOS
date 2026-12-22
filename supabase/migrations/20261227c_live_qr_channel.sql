-- LIVE-QR (owner 2026-12-22): count the Live QR in the console's per-seller report.
--
-- The Live presenter can show a QR to the seller's own page (src/components/live/LiveQr.jsx).
-- Its link is /s/<slug>?src=live, so every event of that visit carries metadata.channel = 'live'
-- (src/utils/refTracking.js captureRef, then trackEvent). The seller's own dashboard
-- (get_salesman_minipage_stats) groups channels with no fixed list, so "Live QR" shows there
-- with no DB change. This report sorts channels into fixed groups, and without this change a
-- Live QR visit lands in "unknown". A scanned QR is a link the seller handed out, like the
-- window sticker, so 'live' joins the "shared" group.
--
-- The ONLY change from 20261203b_traffic_by_seller.sql is 'live' in the shared list (the live
-- definition was read with pg_get_functiondef on 2026-12-22 and matched that file). Same
-- argument types, so CREATE OR REPLACE replaces it: no second overload, grants kept and
-- re-asserted below. One statement batch, one schema reload.
--
-- NOT APPLIED. Runs only on the owner's word, in the 00:00-09:00 MYT window (CLAUDE.md "DB migrations").
-- After it runs: select oid::regprocedure from pg_proc where proname = 'platform_traffic_by_seller';
-- must return one row.

create or replace function public.platform_traffic_by_seller(p_from timestamptz, p_to timestamptz)
returns table (
  seller_slug text, seller_name text,
  visits bigint, engaged bigint, bounced bigint, machine bigint,
  engaged_organic bigint, engaged_social bigint, engaged_shared bigint, engaged_unknown bigint,
  bounced_organic bigint,
  engaged_google bigint, engaged_ai bigint, engaged_tiktok bigint, engaged_facebook bigint, engaged_instagram bigint
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_superadmin() then
    raise exception 'not authorized';
  end if;

  return query
  with ev as (
    select e.session_id, e.event_type, e.page_path, e.time_spent,
           e.metadata->>'channel' as ch,
           case
             when e.event_type = 'machine' and e.page_path like '/s/%'
               then nullif(split_part(e.page_path, '/', 3), '')
             else coalesce(e.salesman_slug, nullif(owner.slug, ''))
           end as slug
    from analytics_events e
    left join profiles owner on owner.id = e.dealer_id
    where e.created_at >= p_from and e.created_at < p_to
  ),
  sess as (
    select ev.session_id,
           bool_and(ev.event_type = 'machine') as is_machine,
           max(ev.ch) as ch,
           (bool_or(ev.event_type = 'engaged')
             or coalesce(max(ev.time_spent), 0) >= 10
             or count(distinct ev.page_path) filter (where ev.event_type <> 'machine') > 1
             or bool_or(ev.event_type in ('whatsapp_click','call_click','booking_click','card_click',
                                          'minipage_card_click','search_run','share','enquiry','car_saved'))
           ) as did
    from ev group by ev.session_id
  ),
  owned as (
    select distinct ev.session_id, ev.slug from ev
  ),
  s as (
    select o.slug, x.is_machine, x.did,
           case
             when x.ch in ('google','search','ai') then 'organic'
             when x.ch in ('facebook','instagram','tiktok','threads','messenger','twitter',
                           'xiaohongshu','snapchat','line','wechat') then 'social'
             when x.ch in ('share','copy','whatsapp','telegram','sticker','autopost','live') then 'shared'
             else 'unknown'
           end as grp,
           x.ch
    from owned o join sess x on x.session_id = o.session_id
  )
  select s.slug, p.full_name,
         count(*) filter (where not s.is_machine),
         count(*) filter (where not s.is_machine and s.did),
         count(*) filter (where not s.is_machine and not s.did),
         count(*) filter (where s.is_machine),
         count(*) filter (where not s.is_machine and s.did and s.grp = 'organic'),
         count(*) filter (where not s.is_machine and s.did and s.grp = 'social'),
         count(*) filter (where not s.is_machine and s.did and s.grp = 'shared'),
         count(*) filter (where not s.is_machine and s.did and s.grp = 'unknown'),
         count(*) filter (where not s.is_machine and not s.did and s.grp = 'organic'),
         count(*) filter (where not s.is_machine and s.did and s.ch = 'google'),
         count(*) filter (where not s.is_machine and s.did and s.ch = 'ai'),
         count(*) filter (where not s.is_machine and s.did and s.ch = 'tiktok'),
         count(*) filter (where not s.is_machine and s.did and s.ch = 'facebook'),
         count(*) filter (where not s.is_machine and s.did and s.ch = 'instagram')
  from s
  -- slug '' is common on profiles (accounts with no page): never join on it.
  left join profiles p on s.slug is not null and p.slug = s.slug
  group by s.slug, p.full_name
  order by count(*) filter (where not s.is_machine and s.did and s.grp = 'organic') desc,
           count(*) filter (where not s.is_machine and s.did) desc;
end;
$$;

revoke all on function public.platform_traffic_by_seller(timestamptz, timestamptz) from public, anon;
grant execute on function public.platform_traffic_by_seller(timestamptz, timestamptz) to authenticated;
