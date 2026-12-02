-- TRACK-REAL (2026-12-02): "which seller is bringing us organic traffic?"
-- One superadmin-only read over analytics_events, per seller (or the marketplace
-- itself), split by where the visit came from. Counts SESSIONS, not events, so a
-- page that fires two page_views for one visit is not counted twice.
--
-- Source groups (same list as ORGANIC_CHANNELS in src/utils/detectChannel.js):
--   organic = google, search, ai          (found us on their own)
--   social  = facebook, instagram, tiktok, threads, messenger, twitter, ...
--   shared  = share, copy, whatsapp, telegram, sticker, autopost
--   unknown = nothing told us (no tag, no in-app browser, no referrer)
-- "engaged" = the session did something (2+ pages, a tap, or 5s+ on a page):
-- a one-event blip is often a machine or a bounce.
--
-- Read-only, returns counts only: no session id, no path, no buyer data.

create or replace function public.platform_traffic_by_seller(p_from timestamptz, p_to timestamptz)
returns table (
  seller_slug text, seller_name text,
  sessions bigint, engaged bigint,
  organic bigint, social bigint, shared bigint, unknown bigint,
  google bigint, ai bigint, tiktok bigint, facebook bigint, instagram bigint
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_superadmin() then
    raise exception 'not authorized';
  end if;

  return query
  with ev as (
    select e.session_id,
           coalesce(e.salesman_slug, nullif(owner.slug, '')) as slug,
           e.metadata->>'channel' as ch,
           e.event_type, e.page_path, e.time_spent
    from analytics_events e
    left join profiles owner on owner.id = e.dealer_id
    where e.created_at >= p_from and e.created_at < p_to
  ),
  s as (
    select ev.session_id, ev.slug,
           max(ev.ch) as ch,
           (count(distinct ev.page_path) > 1
             or bool_or(ev.event_type in ('whatsapp_click','call_click','booking_click','card_click',
                                          'minipage_card_click','search_run','share','enquiry','car_saved'))
             or coalesce(max(ev.time_spent), 0) >= 5) as did_something
    from ev group by ev.session_id, ev.slug
  )
  select s.slug, p.full_name,
         count(*),
         count(*) filter (where s.did_something),
         count(*) filter (where s.ch in ('google','search','ai')),
         count(*) filter (where s.ch in ('facebook','instagram','tiktok','threads','messenger','twitter',
                                         'xiaohongshu','snapchat','line','wechat')),
         count(*) filter (where s.ch in ('share','copy','whatsapp','telegram','sticker','autopost')),
         count(*) filter (where s.ch is null),
         count(*) filter (where s.ch = 'google'),
         count(*) filter (where s.ch = 'ai'),
         count(*) filter (where s.ch = 'tiktok'),
         count(*) filter (where s.ch = 'facebook'),
         count(*) filter (where s.ch = 'instagram')
  from s
  -- slug '' is common on profiles (accounts with no page): never join on it.
  left join profiles p on s.slug is not null and p.slug = s.slug
  group by s.slug, p.full_name
  order by count(*) desc;
end;
$$;

revoke all on function public.platform_traffic_by_seller(timestamptz, timestamptz) from public, anon;
grant execute on function public.platform_traffic_by_seller(timestamptz, timestamptz) to authenticated;
