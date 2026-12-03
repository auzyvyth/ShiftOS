-- TRACK-REAL (2026-12-02): who brings us real traffic, per seller, with three numbers
-- the owner asked for (console > Marketplace > Traffic):
--
--   engaged  = a real person who stayed: 10s+ on screen (the 'engaged' event, or a
--              page_exit with time_spent >= 10), OR 2+ pages, OR a key action
--              (WhatsApp / call / booking / card tap / search / share / enquiry / save).
--              This is Google Analytics' "engaged session" rule.
--   bounced  = a real person who left before any of that. Not a machine: on phones
--              about half of all visits bounce on any site.
--   machine  = a crawler / preview / headless browser that ran our page. api/track.js
--              writes ONE bare 'machine' row per page it opens (path only).
--
-- Source groups (ORGANIC_CHANNELS in src/utils/detectChannel.js):
--   organic = google, search, ai   social = facebook, instagram, tiktok, threads, ...
--   shared  = share, copy, whatsapp, telegram, sticker, autopost   unknown = no signal
-- Engagement and source are decided per SESSION (one tab visit), then the session is
-- counted for every seller whose page it opened (or the marketplace when none).
-- Read-only, counts only: no session id, path, buyer or device data leaves.

-- 1. The two new event types ('machine' only ever comes from the server).
alter table public.analytics_events drop constraint analytics_events_event_type_check;
alter table public.analytics_events add constraint analytics_events_event_type_check
  check (event_type = any (array[
    'link_visit','car_view','whatsapp_click','call_click','page_view','page_exit','store_visit',
    'calculator_view','card_click','booking_click','share','minipage_view','minipage_card_click',
    'pwa_installed','landing_page_view','landing_page_exit','enquiry','listing_view','search_run',
    'listing_impressions','signin_prompt','signin_done','car_saved',
    'engaged','machine'
  ]));

-- 2. The report.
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
             when x.ch in ('share','copy','whatsapp','telegram','sticker','autopost') then 'shared'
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
