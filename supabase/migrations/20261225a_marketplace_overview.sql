-- MKT-OVERVIEW (owner, 2026-12-21): Console > Marketplace > Overview, one tab for every marketplace
-- number, plus tagged share links and one-click fixes. Owner: "if it's anything to do with marketplace
-- and it's fragmented ... put it all in one tab ... and also actions I can take."
--
-- NOT APPLIED when written. Runs in the 00:00-09:00 MYT window, or earlier on the owner's word.
-- Until it runs, the Overview tab says so and shows only the parts that read older functions.
--
-- What it adds (no table, no column, no policy change):
--   _mkt_page_group(path)              which marketplace page a path is (deals, find_me, ...); null = not
--                                      a marketplace page (for-salesmen, login, the seller panels ...).
--   get_marketplace_overview(from,to)  superadmin only. One jsonb with: totals (+ previous period),
--                                      pages, top paths, channels, share tags (?c=), sellers reached,
--                                      daily visitors, stock, and the fix list.
--   admin_find_me_realert(post)        superadmin only. Alerts every active seller again about an open
--                                      Find me request nobody answered in 24h. Refuses if sellers were
--                                      alerted about it in the last 12 hours.
--
-- How a visit is counted: one SESSION (sessionStorage id, one tab) = one visitor. A session's landing
-- page is its first visit event on a marketplace page; its channel is the ?src= / in-app browser /
-- referrer stamped as metadata.channel by src/utils/analytics.js; its share tag is metadata.c, the ?c=
-- of a link made in the Overview's share link box (src/utils/refTracking.js keeps it 24h).
-- "Contacted" = a WhatsApp, call or booking tap, a chat started or an enquiry form sent.
-- "Find me" = a Find me request sent (event 'enquiry' with metadata.source = 'find_me').
-- Machines (crawlers, link previews) are never visitors; they are counted on their own.
--
-- Read by: src/components/platform/marketplace/MarketplaceOverview.jsx (via useOverviewData.js).
-- Writes (admin_find_me_realert): salesman_notifications / dealer_notifications, same as the Find me
-- trigger find_me_alert_sellers() (20261223b); the notification trigger sends the phone push.

create or replace function public._mkt_page_group(p_path text)
 returns text
 language sql
 immutable
 set search_path to 'public'
as $function$
  select case
    when p is null then null
    when p = '' or p like '/showroom%' then 'showroom'
    when p like '/cars/%' then 'cars'
    when p like '/deals%' then 'deals'
    when p like '/find-me%' then 'find_me'
    when p like '/new-cars%' then 'new_cars'
    when p like '/used-cars%' then 'used_cars'
    when p like '/sales-advisors%' then 'advisors'
    when p like '/s/%' then 'seller_pages'
    when p like '/kalkulator-loan%' or p like '/calculator%' then 'loan_tools'
    when p like '/articles%' or p like '/guides%' or p like '/stories%' then 'articles'
    when p like '/compare%' or p like '/saved%' then 'buyer_tools'
  end
  from (select rtrim(lower(btrim(p_path)), '/') as p) x
$function$;

create or replace function public.get_marketplace_overview(p_from timestamptz, p_to timestamptz)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_prev timestamptz;
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_out jsonb;
  v_fix jsonb;
  v_stock jsonb;
begin
  if not public.is_superadmin() then
    raise exception 'not authorized';
  end if;
  if p_to <= p_from or p_to - p_from > interval '400 days' then
    raise exception 'bad range';
  end if;
  v_prev := p_from - (p_to - p_from);

  with ev as (
    select e.session_id, e.event_type, e.page_path, e.created_at,
           nullif(e.metadata->>'channel', '') as ch,
           nullif(e.metadata->>'c', '') as tag,
           e.metadata->>'source' as src,
           public._mkt_page_group(e.page_path) as grp,
           coalesce(e.salesman_slug,
                    case when lower(e.page_path) like '/s/%' then nullif(split_part(lower(e.page_path), '/', 3), '') end,
                    owner.slug) as slug,
           e.event_type in ('page_view','store_visit','minipage_view','car_view','listing_view',
                            'calculator_view','link_visit') as is_visit
      from analytics_events e
      left join profiles owner on owner.id = e.dealer_id and owner.role = 'salesman'
     where e.created_at >= v_prev and e.created_at < p_to
       and e.session_id is not null
       and e.event_type <> 'machine'
       -- a dealer's own storefront (<sub>.drevo.my) sends store_visit with its dealer id: not the marketplace
       and not (e.event_type = 'store_visit' and e.dealer_id is not null)
  ),
  sess as (
    select ev.session_id,
           min(ev.created_at) as first_at,
           max(ev.ch) as ch,
           max(ev.tag) as tag,
           (array_agg(ev.grp order by ev.created_at) filter (where ev.is_visit and ev.grp is not null))[1] as landing,
           (array_agg(ev.page_path order by ev.created_at) filter (where ev.is_visit and ev.grp is not null))[1] as landing_path,
           (array_agg(ev.slug order by ev.created_at) filter (where ev.is_visit and ev.grp is not null))[1] as landing_slug,
           bool_or(ev.event_type = 'engaged') as engaged,
           bool_or(ev.event_type in ('card_click','minipage_card_click','car_view') or ev.grp = 'cars') as opened_car,
           bool_or(ev.grp = 'seller_pages') as opened_seller,
           bool_or(ev.event_type in ('whatsapp_click','call_click','booking_click')
                   or (ev.event_type = 'enquiry' and coalesce(ev.src, '') <> 'find_me')) as contacted,
           bool_or(ev.event_type = 'enquiry' and ev.src = 'find_me') as findme
      from ev
     group by ev.session_id
  ),
  s as (
    select sess.*, sess.first_at >= p_from as cur from sess where sess.landing is not null
  ),
  pv as (
    select distinct ev.session_id, ev.grp, ev.page_path
      from ev where ev.is_visit and ev.grp is not null
  ),
  tot as (
    select jsonb_build_object(
      'visitors',      count(*) filter (where cur),
      'engaged',       count(*) filter (where cur and engaged),
      'opened_car',    count(*) filter (where cur and opened_car),
      'opened_seller', count(*) filter (where cur and opened_seller),
      'contacted',     count(*) filter (where cur and contacted),
      'findme',        count(*) filter (where cur and findme),
      'prev', jsonb_build_object(
        'visitors',      count(*) filter (where not cur),
        'engaged',       count(*) filter (where not cur and engaged),
        'opened_car',    count(*) filter (where not cur and opened_car),
        'opened_seller', count(*) filter (where not cur and opened_seller),
        'contacted',     count(*) filter (where not cur and contacted),
        'findme',        count(*) filter (where not cur and findme))
    ) as j from s
  ),
  page_ch as (
    select x.grp, jsonb_object_agg(x.ch, x.n) as chans
      from (select pv.grp, coalesce(s.ch, 'direct') as ch, count(distinct pv.session_id) as n
              from pv join s on s.session_id = pv.session_id and s.cur
             group by 1, 2) x
     group by x.grp
  ),
  pages as (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.visitors desc), '[]'::jsonb) as j from (
      select pv.grp as page,
             count(distinct pv.session_id) filter (where s.cur) as visitors,
             count(distinct pv.session_id) filter (where not s.cur) as prev,
             count(distinct pv.session_id) filter (where s.cur and s.landing = pv.grp) as landed,
             count(distinct pv.session_id) filter (where s.cur and s.engaged) as engaged,
             count(distinct pv.session_id) filter (where s.cur and s.contacted) as contacted,
             coalesce(max(pc.chans::text)::jsonb, '{}'::jsonb) as channels
        from pv join s on s.session_id = pv.session_id
        left join page_ch pc on pc.grp = pv.grp
       group by pv.grp) x
  ),
  paths as (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.visitors desc), '[]'::jsonb) as j from (
      select lower(pv.page_path) as path, min(pv.grp) as page,
             count(distinct pv.session_id) as visitors,
             count(distinct pv.session_id) filter (where s.contacted) as contacted
        from pv join s on s.session_id = pv.session_id and s.cur
       group by lower(pv.page_path)
       order by count(distinct pv.session_id) desc
       limit 40) x
  ),
  chans as (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.visitors desc), '[]'::jsonb) as j from (
      select coalesce(s.ch, 'direct') as channel,
             count(*) filter (where s.cur) as visitors,
             count(*) filter (where not s.cur) as prev,
             count(*) filter (where s.cur and s.engaged) as engaged,
             count(*) filter (where s.cur and s.contacted) as contacted,
             count(*) filter (where s.cur and s.findme) as findme
        from s group by 1) x
  ),
  tags as (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.last_at desc), '[]'::jsonb) as j from (
      select s.tag,
             mode() within group (order by s.landing_path) as path,
             mode() within group (order by coalesce(s.ch, 'direct')) as channel,
             count(*) as visitors,
             count(*) filter (where s.engaged) as engaged,
             count(*) filter (where s.opened_car) as opened_car,
             count(*) filter (where s.opened_seller) as opened_seller,
             count(*) filter (where s.contacted) as contacted,
             count(*) filter (where s.findme) as findme,
             min(s.first_at) as first_at,
             max(s.first_at) as last_at
        from s where s.cur and s.tag is not null
       group by s.tag
       limit 200) x
  ),
  daily as (
    select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'visitors', coalesce(c.n, 0), 'contacted', coalesce(c.k, 0))
                              order by d.day), '[]'::jsonb) as j
      from generate_series((p_from at time zone 'Asia/Kuala_Lumpur')::date,
                           ((p_to - interval '1 second') at time zone 'Asia/Kuala_Lumpur')::date,
                           interval '1 day') as d(day)
      left join (select (s.first_at at time zone 'Asia/Kuala_Lumpur')::date as day,
                        count(*) as n, count(*) filter (where s.contacted) as k
                   from s where s.cur group by 1) c on c.day = d.day::date
  ),
  sv as (
    select distinct ev.session_id, ev.slug from ev where ev.slug is not null
  ),
  sc as (
    select distinct ev.session_id, ev.slug from ev
     where ev.slug is not null
       and ev.event_type in ('whatsapp_click','call_click','booking_click','enquiry')
  ),
  sellers as (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.reached desc), '[]'::jsonb) as j from (
      select sv.slug, p.full_name as name,
             count(*) as reached,
             count(*) filter (where s.landing_slug is null or s.tag is not null) as from_drevo,
             count(*) filter (where s.landing_slug = sv.slug and s.tag is null) as own_link,
             count(sc.session_id) as contacted
        from sv
        join s on s.session_id = sv.session_id and s.cur
        join profiles p on p.slug = sv.slug and p.role = 'salesman'
        left join sc on sc.session_id = sv.session_id and sc.slug = sv.slug
       group by sv.slug, p.full_name
       order by count(*) desc
       limit 150) x
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to,
    'totals', (select j from tot),
    'pages', (select j from pages),
    'paths', (select j from paths),
    'channels', (select j from chans),
    'tags', (select j from tags),
    'daily', (select j from daily),
    'sellers', (select j from sellers),
    'machines', (select count(*) from analytics_events m
                  where m.event_type = 'machine' and m.created_at >= p_from and m.created_at < p_to
                    and public._mkt_page_group(m.page_path) is not null),
    'leads', jsonb_build_object(
      'cur',  (select count(*) from leads l where l.created_at >= p_from and l.created_at < p_to),
      'prev', (select count(*) from leads l where l.created_at >= v_prev and l.created_at < p_from))
  ) into v_out;

  -- What is for sale right now (not limited to the range).
  select jsonb_build_object(
    'cars_for_sale', (select count(*) from public_car_listings c
                       where c.status in ('active','available') and not coalesce(c.is_model_card, false)),
    'model_cards',   (select count(*) from public_car_listings c
                       where c.status in ('active','available','reserved') and coalesce(c.is_model_card, false)),
    'live_offers',   (select count(*) from public.get_deals()),
    'offer_sellers', (select count(distinct d.slug) from public.get_deals() d),
    'findme_open',   (select count(*) from find_me_posts f where f.status = 'open' and f.expires_at > now()),
    'buyers_total',  (select count(*) from profiles b where b.role = 'buyer' and b.deleted_at is null),
    'buyers_new',    (select count(*) from profiles b where b.role = 'buyer' and b.deleted_at is null
                       and b.created_at >= p_from and b.created_at < p_to)
  ) into v_stock;

  -- The fix list. Always "now", whatever range is picked.
  select jsonb_build_object(
    -- Premium ends within 7 days and the seller has live offers: they drop off /deals when it ends
    -- (get_deals() needs salesman_has_full_page). The Console offers a reminder for the owner to send.
    'premium_ending', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.ends_at) from (
        select p.slug, p.full_name as name,
               coalesce(nullif(btrim(p.whatsapp_number), ''), nullif(btrim(p.phone), '')) as phone,
               p.plan_expires_at as ends_at,
               (select count(*) from jsonb_array_elements(p.page_site->'promos') o(v)
                 where jsonb_typeof(o.v) = 'object'
                   and (o.v->>'until') ~ '^\d{4}-\d{2}-\d{2}$' and pg_input_is_valid(o.v->>'until', 'date')
                   and (o.v->>'until')::date >= v_today) as offers
          from profiles p
         where p.role = 'salesman' and p.deleted_at is null and p.suspended_at is null
           and p.plan = 'salesman_full'
           and p.plan_expires_at > now() and p.plan_expires_at < now() + interval '7 days'
           and jsonb_typeof(p.page_site->'promos') = 'array') x
       where x.offers > 0), '[]'::jsonb),
    -- Open Find me requests nobody answered after 24 hours.
    'findme_waiting', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at) from (
        select f.id, public._find_me_post_label(f) as label, f.state, f.created_at, f.expires_at,
               greatest((select max(n.created_at) from salesman_notifications n where n.ref_id = f.id and n.type = 'find_me_post'),
                        (select max(n.created_at) from dealer_notifications n where n.ref_id = f.id and n.type = 'find_me_post')) as last_alert
          from find_me_posts f
         where f.status = 'open' and f.expires_at > now()
           and coalesce(f.reply_count, 0) = 0
           and f.created_at < now() - interval '24 hours') x), '[]'::jsonb),
    -- A marketplace page that had real visitors last week and none in the last 48 hours: the
    -- tracking on it probably broke in a release. Warning only.
    'quiet_pages', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.before desc) from (
        select public._mkt_page_group(e.page_path) as page,
               count(distinct e.session_id) filter (where e.created_at < now() - interval '48 hours') as before,
               count(distinct e.session_id) filter (where e.created_at >= now() - interval '48 hours') as last48
          from analytics_events e
         where e.created_at >= now() - interval '9 days'
           and e.event_type in ('page_view','store_visit','minipage_view','car_view','listing_view','calculator_view','link_visit')
           and public._mkt_page_group(e.page_path) is not null
         group by 1) x
       where x.before >= 5 and x.last48 = 0), '[]'::jsonb),
    -- Models with a live offer on /deals, with the catalogue photos the page shows (first one first).
    -- The Console loads each first photo in the browser; one that fails gets a "Use next photo" button.
    'deal_photos', coalesce((
      select jsonb_agg(jsonb_build_object('brand', d.brand, 'model', d.model, 'images', to_jsonb(m.images)))
        from (select distinct g.brand, g.model from public.get_deals() g) d
        left join new_car_model_media m on m.brand = d.brand and m.model = d.model), '[]'::jsonb)
  ) into v_fix;

  return v_out || jsonb_build_object('stock', v_stock, 'fixes', v_fix);
end;
$function$;

create or replace function public.admin_find_me_realert(p_post_id uuid)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  p public.find_me_posts;
  v_title text; v_body text; n integer := 0; r record;
begin
  if not public.is_superadmin() then
    raise exception 'not authorized';
  end if;
  select * into p from public.find_me_posts where id = p_post_id;
  if not found or p.status <> 'open' or p.expires_at <= now() then
    raise exception 'request is not open';
  end if;
  if coalesce(p.reply_count, 0) > 0 then
    raise exception 'request already has a reply';
  end if;
  if exists (select 1 from public.salesman_notifications x where x.ref_id = p.id and x.type = 'find_me_post' and x.created_at > now() - interval '12 hours')
     or exists (select 1 from public.dealer_notifications x where x.ref_id = p.id and x.type = 'find_me_post' and x.created_at > now() - interval '12 hours') then
    raise exception 'sellers were alerted in the last 12 hours';
  end if;

  v_title := 'Still looking: a buyer wants a ' || public._find_me_post_label(p);
  v_body := concat_ws(' · ', coalesce(p.state, 'Anywhere in Malaysia'), 'no seller has answered yet', 'first 5 sellers can answer');
  -- Same sellers, same order as find_me_alert_sellers() (20261223b).
  for r in
    select s.id, s.role
      from public.profiles s
     where s.id <> p.buyer_id
       and public._find_me_seller_active(s.id)
     order by (p.state is not null and lower(coalesce(s.state, '')) = lower(p.state)) desc, s.created_at
     limit 300
  loop
    if r.role = 'salesman' then
      insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
      values (r.id, 'find_me_post', v_title, v_body, p.id);
    else
      insert into public.dealer_notifications (dealer_id, type, title, body, ref_id)
      values (r.id, 'find_me_post', v_title, v_body, p.id);
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$function$;

revoke all on function public.get_marketplace_overview(timestamptz, timestamptz) from public, anon;
grant execute on function public.get_marketplace_overview(timestamptz, timestamptz) to authenticated;
revoke all on function public.admin_find_me_realert(uuid) from public, anon;
grant execute on function public.admin_find_me_realert(uuid) to authenticated;
revoke all on function public._mkt_page_group(text) from public, anon;
grant execute on function public._mkt_page_group(text) to authenticated;
