-- USAGE-PAGE (2027-01-01, QUEUED for the 00:00-09:00 MYT window): Console > Usage (Internal / External).
--
-- How it connects:
--   public pages   src/hooks/useUsageRecorder.js -> /api/track -> analytics_events
--                  'route_view' (every public page) and 'feature_tap' (buttons with data-usage)
--   dashboards     same hook -> record_usage() -> usage_daily (tab opens and button taps),
--                  only for a seller / dealer who said yes (seller_usage_consent)
--   console        src/components/platform/usage/UsagePage.jsx -> get_usage_metrics()
--
-- route_view and feature_tap carry no seller, dealer or car, so no seller's own numbers change.
-- usage_daily holds a page or button name and a count per day. Never a buyer, a name or typed text.
begin;

alter table public.analytics_events drop constraint if exists analytics_events_event_type_check;
alter table public.analytics_events add constraint analytics_events_event_type_check check (event_type = any (array[
  'link_visit','car_view','whatsapp_click','call_click','page_view','page_exit','store_visit',
  'calculator_view','card_click','booking_click','share','minipage_view','minipage_card_click',
  'pwa_installed','landing_page_view','landing_page_exit','enquiry','listing_view','search_run',
  'listing_impressions','signin_prompt','signin_done','car_saved','engaged','machine',
  'landing_whatsapp_click','route_view','feature_tap']));

create table if not exists public.usage_daily (
  user_id uuid    not null references public.profiles(id) on delete cascade,
  day     date    not null,
  kind    text    not null check (kind in ('tab','tap')),
  key     text    not null check (key ~ '^[sd]:[a-z0-9_-]{1,30}$'),
  n       integer not null default 1,
  primary key (user_id, day, kind, key)
);
create index if not exists usage_daily_day_idx on public.usage_daily (day);
-- No policy on purpose: nobody reads or writes this table directly. Only the two functions below do.
alter table public.usage_daily enable row level security;
revoke all on public.usage_daily from public, anon, authenticated;

-- One tab opened or button tapped by the signed-in seller. Silently does nothing for anyone who
-- is not a seller / dealer who said yes. The account is always auth.uid(), never an argument.
create or replace function public.record_usage(p_kind text, p_key text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  if v_uid is null or p_kind is null or p_kind not in ('tab','tap')
     or p_key is null or p_key !~ '^[sd]:[a-z0-9_-]{1,30}$' then
    return;
  end if;
  if not exists (
    select 1 from profiles p
      join seller_usage_consent c on c.user_id = p.id and c.allowed
     where p.id = v_uid and p.role in ('salesman','dealer','owner')
  ) then
    return;
  end if;
  -- A script on a real account cannot grow the table without limit.
  if (select count(*) from usage_daily u where u.user_id = v_uid and u.day = v_day) >= 150 then
    return;
  end if;
  insert into usage_daily as u (user_id, day, kind, key)
  values (v_uid, v_day, p_kind, p_key)
  on conflict (user_id, day, kind, key) do update set n = least(u.n + 1, 1000);
end;
$function$;
revoke all on function public.record_usage(text, text) from public, anon;
grant execute on function public.record_usage(text, text) to authenticated;

-- Which page a public address is. The names live in src/components/platform/usage/pages.js:
-- a new route needs a line in BOTH (an unlisted address counts as 'other').
create or replace function public._usage_page(p_path text)
 returns text
 language sql
 immutable
 set search_path to 'public'
as $function$
  select case
    when p is null then null
    when p = '' then 'home'
    when p in ('/showroom','/cars') then 'showroom'
    when p like '/showroom/%' or p like '/cars/%' then 'car'
    when p like '/used-cars%' then 'used_cars'
    when p ~ '^(/en)?/new-cars/[^/]+/[^/]+$' then 'new_car_model'
    when p like '/new-cars/%' then 'new_car_brand'
    when p like '/sales-advisors%' then 'advisors'
    when p like '/deals%' then 'deals'
    when p = '/compare' then 'compare'
    when p like '/compare/%' then 'compare_pair'
    when p = '/saved' then 'saved'
    when p like '/find-me%' then 'find_me'
    when p = '/calculator' then 'calculator'
    when p like '/kalkulator-loan/%' then 'brand_loan'
    when p like '/stories%' then 'stories'
    when p like '/articles/%' then 'article:' || split_part(p, '/', 3)
    when p = '/articles' then 'articles'
    when p like '/guides%' then 'guides'
    when p like '/s/%' then 'seller_page'
    when p like '/u/%' then 'buyer_profile'
    when p = '/account' then 'account'
    when p = '/account/messages' then 'account_messages'
    when p like '/loan/%' then 'loan_docs'
    when p like '/semak-loan/%' then 'loan_check'
    when p like '/q/%' then 'quote_page'
    when p like '/deal/%' then 'deal_page'
    when p = '/login' then 'login'
    when p in ('/buyer-login','/buyer-signup') then 'buyer_login'
    when p in ('/plans','/choose-plan') then 'plans'
    when p like '/salesman-onboarding%' or p = '/salesman-setup' then 'seller_signup'
    when p like '/dealer-onboarding%' then 'dealer_signup'
    when p like '/auth/%' or p = '/reset-password' then 'auth'
    when p like '/features/%' then 'features'
    when p = '/dms' then 'shiftos'
    when p in ('/your-story','/vehicle-services','/automotive-products','/unsubscribe','/shiftos',
               '/for-salesmen','/mindmap','/waitlist','/sensus-ai','/terms','/privacy','/delete-account')
      then substr(p, 2)
    else 'other'
  end
  from (select rtrim(lower(btrim(p_path)), '/') as p) x
$function$;
revoke all on function public._usage_page(text) from public, anon;

-- Console > Usage. Superadmin only. Counts only: no name, phone or id leaves this function.
-- `cur` = the picked range, `prev` = the same length just before it. usage_daily is by Malaysia day.
create or replace function public.get_usage_metrics(p_from timestamptz, p_to timestamptz)
 returns jsonb
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
declare
  v_prev timestamptz;
  v_days integer;
  v_day_to date;
  v_day_from date;
  v_day_prev date;
  v_out jsonb;
begin
  if not public.is_superadmin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_to <= p_from or p_to - p_from > interval '100 days' then
    raise exception 'bad range';
  end if;
  v_prev := p_from - (p_to - p_from);
  v_days := greatest(1, round(extract(epoch from (p_to - p_from)) / 86400)::int);
  v_day_to := (p_to at time zone 'Asia/Kuala_Lumpur')::date;
  v_day_from := v_day_to - (v_days - 1);
  v_day_prev := v_day_from - v_days;

  with acct as (
    select p.id,
           case when p.role = 'salesman' then 'sellers' else 'dealers' end as aud,
           coalesce(c.allowed, false) as yes,
           c.user_id is not null as answered
      from profiles p
      left join seller_usage_consent c on c.user_id = p.id
     where p.role in ('salesman','dealer','owner')
       and coalesce(p.account_status, 'active') <> 'deleted'
  ),
  -- what sellers saved (the same sources as get_feature_usage, plus the period before)
  f(feature, who, at) as (
    select 'Cars listed', dealer_id, created_at from car_listings
      where status <> 'archived' and not (new_car_model_id is not null and not coalesce(new_car_unit, false))
        and created_at >= v_prev and created_at < p_to
    union all select 'Leads added', coalesce(salesman_id, dealer_id), created_at from leads
      where not coalesce(is_deleted, false) and created_at >= v_prev and created_at < p_to
    union all select 'Calls and stage moves logged', created_by, created_at from lead_activities where created_at >= v_prev and created_at < p_to
    union all select 'Bookings made', coalesce(salesman_id, dealer_id), created_at from appointments where created_at >= v_prev and created_at < p_to
    union all select 'Loan check', salesman_id, created_at from loan_checks where created_at >= v_prev and created_at < p_to
    union all select 'Loan application', coalesce(salesman_id, dealer_id), created_at from loan_applications where created_at >= v_prev and created_at < p_to
    union all select 'Loan poster', user_id, created_at from loan_poster_uses where created_at >= v_prev and created_at < p_to
    union all select 'Live presentation', seller_id, started_at from live_sessions where started_at >= v_prev and started_at < p_to
    union all select 'Studio design saved', user_id, created_at from studio_designs where created_at >= v_prev and created_at < p_to
    union all select 'Follow-up reminder', salesman_id, created_at from scheduled_nudges where created_at >= v_prev and created_at < p_to
    union all select 'AI caption', salesman_id, created_at from ai_caption_logs where created_at >= v_prev and created_at < p_to
    union all select 'AI WhatsApp reply', salesman_id, created_at from ai_wa_reply_logs where created_at >= v_prev and created_at < p_to
    union all select 'Handover step ticked', salesman_id, updated_at from post_sale_tasks where status = 'done' and updated_at >= v_prev and updated_at < p_to
    union all select 'Seller note', salesman_id, created_at from salesman_notes where created_at >= v_prev and created_at < p_to
    union all select 'Featured a dealer car', salesman_id, created_at from salesman_listings where created_at >= v_prev and created_at < p_to
    union all select 'Dealer document', dealer_id, created_at from dealer_documents where created_at >= v_prev and created_at < p_to
    union all select 'Add-on product', dealer_id, created_at from dealer_products where created_at >= v_prev and created_at < p_to
  ),
  fa as (
    select a.aud, a.yes, f.feature, f.who, f.at >= p_from as cur from f join acct a on a.id = f.who
  ),
  features as (
    select aud, feature,
           count(distinct who) filter (where cur) as cur,
           count(distinct who) filter (where not cur) as prev
      from fa where yes group by 1, 2
  ),
  used3 as (
    select aud,
           count(*) filter (where c >= 3) as cur,
           count(*) filter (where p >= 3) as prev
      from (select aud, who,
                   count(distinct feature) filter (where cur) as c,
                   count(distinct feature) filter (where not cur) as p
              from fa where yes group by 1, 2) x
     group by aud
  ),
  made as (
    select aud, feature,
           count(*) filter (where cur) as cur,
           count(*) filter (where not cur) as prev
      from fa where feature in ('Cars listed','Leads added') group by 1, 2
  ),
  -- audience = the app that was used (a dealer's own salesman on the dealer dashboard counts there)
  u as (
    select case when d.key like 's:%' then 'sellers' else 'dealers' end as aud,
           d.user_id, d.kind, d.key, d.n, d.day >= v_day_from as cur
      from usage_daily d join acct a on a.id = d.user_id and a.yes
     where d.day >= v_day_prev and d.day <= v_day_to
  ),
  tabs as (
    select aud, key,
           count(distinct user_id) filter (where cur) as cur,
           count(distinct user_id) filter (where not cur) as prev
      from u where kind = 'tab' group by 1, 2
  ),
  taps as (
    select aud, key,
           coalesce(sum(n) filter (where cur), 0) as cur,
           coalesce(sum(n) filter (where not cur), 0) as prev
      from u where kind = 'tap' group by 1, 2
  ),
  opened as (
    select aud,
           count(distinct user_id) filter (where cur) as cur,
           count(distinct user_id) filter (where not cur) as prev
      from u where kind = 'tab' group by 1
  ),
  audience as (
    select aud, jsonb_build_object(
      'total', count(*),
      'yes', count(*) filter (where yes),
      'no', count(*) filter (where answered and not yes)) as j
    from acct group by aud
  ),
  -- buyers: signed-up accounts and what they saved
  bf(feature, who, at) as (
    select 'Saved a car', user_id, created_at from saved_cars where created_at >= v_prev and created_at < p_to
    union all select 'Price alert', user_id, created_at from price_alerts where user_id is not null and created_at >= v_prev and created_at < p_to
    union all select 'Find me', buyer_id, created_at from find_me_posts where created_at >= v_prev and created_at < p_to
    union all select 'Chat with a seller', buyer_id, created_at from chat_threads where created_at >= v_prev and created_at < p_to
  ),
  bfeatures as (
    select feature,
           count(distinct who) filter (where at >= p_from) as cur,
           count(distinct who) filter (where at < p_from) as prev,
           count(*) filter (where at >= p_from) as made_cur,
           count(*) filter (where at < p_from) as made_prev
      from bf group by feature
  ),
  ev as (
    select e.event_type, e.session_id, e.page_path, e.metadata, e.dealer_id, e.created_at >= p_from as cur
      from analytics_events e
     where e.created_at >= v_prev and e.created_at < p_to and e.event_type <> 'machine'
  ),
  pages as (
    select page,
           count(distinct session_id) filter (where cur) as cur,
           count(distinct session_id) filter (where not cur) as prev
      from (
        select case when metadata->>'site' = 'store' or (event_type = 'store_visit' and dealer_id is not null)
                    then 'dealer_page' else public._usage_page(page_path) end as page,
               session_id, cur
          from ev
         where event_type in ('route_view','page_view','store_visit','minipage_view','car_view',
                              'listing_view','calculator_view','link_visit','landing_page_view')
      ) x
     where page is not null and session_id is not null
     group by page
  ),
  xtaps as (
    select key,
           count(*) filter (where cur) as cur,
           count(*) filter (where not cur) as prev
      from (
        select case
                 when event_type = 'feature_tap' then metadata->>'f'
                 when event_type = 'enquiry' and metadata->>'source' = 'find_me' then 'find_me_sent'
                 when event_type in ('whatsapp_click','call_click','booking_click','share','car_saved','search_run') then event_type
               end as key, cur
          from ev
      ) x
     where key is not null and key ~ '^[a-z_]{1,30}$'
     group by key
  )
  select jsonb_build_object(
    'since', jsonb_build_object(
      'dash', (select min(day) from usage_daily),
      'pages', (select (min(created_at) at time zone 'Asia/Kuala_Lumpur')::date from analytics_events where event_type = 'route_view'),
      'prev_day', v_day_prev),
    'audience', coalesce((select jsonb_object_agg(aud, j) from audience), '{}'::jsonb),
    'used3', coalesce((select jsonb_object_agg(aud, jsonb_build_object('cur', cur, 'prev', prev)) from used3), '{}'::jsonb),
    'opened', coalesce((select jsonb_object_agg(aud, jsonb_build_object('cur', cur, 'prev', prev)) from opened), '{}'::jsonb),
    'made', coalesce((select jsonb_agg(to_jsonb(m)) from made m), '[]'::jsonb),
    'features', coalesce((select jsonb_agg(to_jsonb(x)) from features x), '[]'::jsonb),
    'tabs', coalesce((select jsonb_agg(to_jsonb(x)) from tabs x), '[]'::jsonb),
    'taps', coalesce((select jsonb_agg(to_jsonb(x)) from taps x), '[]'::jsonb),
    'buyers', jsonb_build_object(
      'total', (select count(*) from profiles where role = 'buyer' and deleted_at is null),
      'new_cur', (select count(*) from profiles where role = 'buyer' and deleted_at is null and created_at >= p_from and created_at < p_to),
      'new_prev', (select count(*) from profiles where role = 'buyer' and deleted_at is null and created_at >= v_prev and created_at < p_from),
      'features', coalesce((select jsonb_agg(to_jsonb(b)) from bfeatures b), '[]'::jsonb)),
    'pages', coalesce((select jsonb_agg(to_jsonb(x)) from pages x), '[]'::jsonb),
    'xtaps', coalesce((select jsonb_agg(to_jsonb(x)) from xtaps x), '[]'::jsonb)
  ) into v_out;

  return v_out;
end;
$function$;
revoke all on function public.get_usage_metrics(timestamptz, timestamptz) from public, anon;
grant execute on function public.get_usage_metrics(timestamptz, timestamptz) to authenticated;

commit;
