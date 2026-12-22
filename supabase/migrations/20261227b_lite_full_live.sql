-- 20261227b_lite_full_live.sql  (LITE-FULL-LIVE, owner 2026-12-22: picked "Full Live presenter" for Lite)
-- APPLIED 2026-12-22 about 3:35 PM MYT on the owner's word ("Run now"), outside the window; one other seller was live
-- (a read function only, nothing they use changed). Checked after: anon cannot run my_plan_allowances, a Lite
-- account gets the five new keys, the security advisor shows only the usual notice for this function.
--
-- What it does
--   A Lite salesman gets ONE "full Live" a calendar month (Malaysia time): on that Live the presenter also has
--   the Budget tab, with its Viewer view ("gaji saya dapat kereta apa?"). Every other Live stays the basic
--   presenter. Premium is unchanged (every Live is full).
--
--   Which Live is the full one: the first Live of the month, where "a Live" = one row in live_sessions (written by
--   set_live_listing, which already reopens a session ended less than 10 minutes ago, so a refresh or a crash
--   stays the SAME Live). A Live that ended before lite_full_live_grace() (3 minutes) does not count, so a quick
--   test does not use it up.
--
--   Nothing new is stored and no table changes: the answer is worked out from live_sessions each time.
--   Only my_plan_allowances() changes; it gains five keys (old keys unchanged):
--     full_live_limit   1 for a Lite salesman, null for Premium / dealers (no limit)
--     full_lives_used   Lives this month that count (open now, ended < 10 min ago, or lasted >= grace)
--     full_lives_left   greatest(limit - used, 0), null when no limit
--     full_live_now     may the Live being opened now (or the one running) use the full presenter?
--     full_live_grace_min  the grace in minutes (3), for the screen text
--
-- The numbers live in ONE function each (change them there, nothing else):
--   lite_full_live_monthly_limit()   1
--   lite_full_live_grace()           3 minutes
--
-- Enforced where: in the app only. Budget is maths on the seller's own screen (no server call), the same as the
-- basic / full split has always been (LivePresenter `basic`). The DB decides, the app shows.
--
-- Connects to: src/hooks/usePlanAllowances.js (reads it), src/utils/liteFullLive.js (reads the five keys),
--   src/components/live/LivePresenter.jsx (`liteFull`: unlocks Budget for that Live),
--   src/pages/SalesmanProfilePage.jsx (the seller-only line beside the Live button),
--   live_sessions + set_live_listing (unchanged; they define what one Live is).
--
-- Before this ran the app showed nothing new: full_live_now was missing, so the Lite presenter stayed basic.

begin;

-- 1. The numbers ---------------------------------------------------------------------------------------------------
create or replace function public.lite_full_live_monthly_limit()
returns integer language sql immutable set search_path = 'public' as $$ select 1 $$;
comment on function public.lite_full_live_monthly_limit() is
  'LITE-FULL-LIVE: how many Lives a calendar month (Malaysia time) a Lite salesman gets with the full presenter (Budget + Viewer).';

create or replace function public.lite_full_live_grace()
returns interval language sql immutable set search_path = 'public' as $$ select interval '3 minutes' $$;
comment on function public.lite_full_live_grace() is
  'LITE-FULL-LIVE: a Lite Live that ended before this long does not use up the month''s full Live (a quick test).';

-- 2. my_plan_allowances(): same as 20261226a, plus the full Live keys (marked LITE-FULL-LIVE) ---------------------
create or replace function public.my_plan_allowances()
returns jsonb
language plpgsql stable security definer
set search_path = 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_prem boolean;
  v_used int;
  v_start timestamptz := public._myt_month_start();
  v_lite boolean;
  v_fl_limit int := public.lite_full_live_monthly_limit();
  v_fl_used int := 0;
  v_cur_rank int;      -- the running (or just ended) Live's place among this month's counted Lives
  v_cur_exists boolean := false;
  v_fl_now boolean;
begin
  if v_uid is null then return null; end if;
  select role into v_role from public.profiles where id = v_uid;
  v_prem := public._salesman_is_premium(v_uid);
  v_lite := v_role = 'salesman' and not v_prem;
  select count(*) into v_used from public.quotes where seller_id = v_uid and created_at >= v_start;

  -- LITE-FULL-LIVE. "Current" = open, or ended less than 10 minutes ago (set_live_listing reopens that one).
  -- "Counted" = current, or lasted at least the grace. Ranked by start time: the first counted Live(s) are full.
  if v_lite then
    with s as (
      select id, started_at,
             coalesce(ended_at, last_seen_at) > now() - interval '10 minutes' as cur,
             (coalesce(ended_at, last_seen_at) > now() - interval '10 minutes')
               or (coalesce(ended_at, last_seen_at) - started_at) >= public.lite_full_live_grace() as counted
        from public.live_sessions
       where seller_id = v_uid and started_at >= v_start
    ), c as (
      select id, cur, row_number() over (order by started_at, id) as rn from s where counted
    )
    select (select count(*) from c),
           (select rn from c where cur order by rn desc limit 1),
           exists (select 1 from c where cur)
      into v_fl_used, v_cur_rank, v_cur_exists;
    v_fl_now := case when v_cur_exists then v_cur_rank <= v_fl_limit else v_fl_used < v_fl_limit end;
  else
    v_fl_now := true;   -- Premium (and dealers): every Live is full
  end if;

  return jsonb_build_object(
    'premium', v_prem,
    -- quote_limit / quotes_left are null for Premium (no monthly limit) and for non-salesmen (no quotes at all).
    'quote_limit', case when v_prem or v_role is distinct from 'salesman' then null else public.lite_quote_monthly_limit() end,
    'quotes_used', v_used,
    'quotes_left', case when v_prem or v_role is distinct from 'salesman' then null
                        else greatest(public.lite_quote_monthly_limit() - v_used, 0) end,
    'resets_at', (((date_trunc('month', now() at time zone 'Asia/Kuala_Lumpur') + interval '1 month')) at time zone 'Asia/Kuala_Lumpur'),
    'find_me_head_start_min', case when v_role = 'salesman' and not v_prem
                                   then (extract(epoch from public.find_me_premium_head_start()) / 60)::int else 0 end,
    -- LITE-FULL-LIVE
    'full_live_limit', case when v_lite then v_fl_limit end,
    'full_lives_used', case when v_lite then v_fl_used end,
    'full_lives_left', case when v_lite then greatest(v_fl_limit - v_fl_used, 0) end,
    'full_live_now', v_fl_now,
    'full_live_grace_min', (extract(epoch from public.lite_full_live_grace()) / 60)::int);
end $$;
revoke all on function public.my_plan_allowances() from public, anon;
grant execute on function public.my_plan_allowances() to authenticated;

commit;

-- After applying (checks):
--   select has_function_privilege('anon', 'public.my_plan_allowances()', 'execute');   -- false
--   as a Lite salesman: select my_plan_allowances();  -- has full_live_limit 1, full_live_now true/false
--   then get_advisors (security).
-- Undo: re-run section 5 of 20261226a_lite_allowances.sql (the app then hides the full Live again).
