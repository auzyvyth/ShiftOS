-- 20261227d_lite_full_live_ask.sql  (LITE-FULL-LIVE v2, owner 2026-12-22 after testing on staging)
-- APPLIED 2026-12-22 about 9:52 PM MYT on the owner's word ("Merge and run now"), nobody live. Checked after: anon
-- cannot run claim_full_live, signed-in users cannot run _full_lives_used, a Lite account gets full_live_offer true
-- with 0 used (no old Live counts).
--
-- Owner: "always ask first ... nothing tells me the full is on, and when I closed it says I've used it already ...
-- always ask if they want to try it first, if they got it on for less than 5 minutes, then keep it usable, after
-- 5 minutes then that's once used".
--
-- What changes from 20261227b
--   1. A Live is full ONLY when the seller said yes to it. The app asks before the Live opens; on yes it calls
--      claim_full_live(), which marks the seller's running Live (new column live_sessions.full_live). Before, the
--      first Live of the month was full whether they wanted it or not, and any Live of 3+ minutes used it up.
--   2. The grace is 5 minutes (was 3): a full Live that ends before 5 minutes does not use up the month's one.
--   3. my_plan_allowances(): counts only Lives marked full; full_live_now = the running (or just ended, < 10 min)
--      Live is marked full (a refresh or rejoin stays full, no second question); new key full_live_offer = ask
--      this Lite seller now (Lite, a full Live left, none running). The app shows the question only when this key
--      exists, so on the old function nothing full is offered at all.
--
-- Numbers (one function each): lite_full_live_monthly_limit() 1, lite_full_live_grace() 5 minutes.
-- Connects to: set_live_listing / live_sessions (one row = one Live, reopened within 10 minutes; unchanged),
--   src/pages/SalesmanProfilePage.jsx (the question before Live, the seller-only line under WhatsApp),
--   src/components/live/LivePresenter.jsx (calls claim_full_live after the first heartbeat; `liteFull`),
--   src/utils/liteFullLive.js (reads the keys).
-- Old Lives keep full_live = false, so Lives before this ran never count.

begin;

-- 1. Which Live the seller chose to make full ----------------------------------------------------------------------
alter table public.live_sessions add column if not exists full_live boolean not null default false;
comment on column public.live_sessions.full_live is
  'LITE-FULL-LIVE: a Lite seller chose to use their free full Live (Budget + Viewer) on this Live (claim_full_live). Premium Lives stay false.';

-- 2. The grace: 5 minutes ---------------------------------------------------------------------------------------------
create or replace function public.lite_full_live_grace()
returns interval language sql immutable set search_path = 'public' as $$ select interval '5 minutes' $$;
comment on function public.lite_full_live_grace() is
  'LITE-FULL-LIVE: a full Live that ended before this long does not use up the month''s full Live (owner: under 5 minutes stays usable).';

-- 3. Lives this month that used the full Live, for one seller (definer-only helper) --------------------------------
-- Counted = marked full AND (still running / ended under 10 minutes ago, OR lasted at least the grace).
create or replace function public._full_lives_used(p_uid uuid, p_except bigint default null)
returns integer language sql stable security definer set search_path = 'public' as $$
  select count(*)::int from public.live_sessions
   where seller_id = p_uid and full_live and started_at >= public._myt_month_start()
     and id is distinct from p_except
     and (coalesce(ended_at, last_seen_at) > now() - interval '10 minutes'
          or coalesce(ended_at, last_seen_at) - started_at >= public.lite_full_live_grace());
$$;
revoke all on function public._full_lives_used(uuid, bigint) from public, anon, authenticated;

-- 4. The seller said yes: mark the running Live full ----------------------------------------------------------------
-- Returns 'ok' (marked, or already full), 'no_live' (no running Live yet: the app tries again at the next heartbeat),
-- 'used_up' (this month's are used), 'not_lite' (Premium needs none; dealers have no Lite).
create or replace function public.claim_full_live()
returns text
language plpgsql security definer
set search_path = 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_sid bigint;
  v_full boolean;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select role into v_role from public.profiles where id = v_uid;
  if v_role is distinct from 'salesman' or public._salesman_is_premium(v_uid) then return 'not_lite'; end if;
  perform pg_advisory_xact_lock(hashtext('full_live:' || v_uid::text));   -- two tabs cannot both take the last one
  select id, full_live into v_sid, v_full from public.live_sessions
   where seller_id = v_uid and coalesce(ended_at, last_seen_at) > now() - interval '10 minutes'
   order by started_at desc limit 1;
  if v_sid is null then return 'no_live'; end if;
  if v_full then return 'ok'; end if;
  if public._full_lives_used(v_uid, v_sid) >= public.lite_full_live_monthly_limit() then return 'used_up'; end if;
  update public.live_sessions set full_live = true where id = v_sid;
  return 'ok';
end $$;
revoke all on function public.claim_full_live() from public, anon;
grant execute on function public.claim_full_live() to authenticated;
comment on function public.claim_full_live() is
  'LITE-FULL-LIVE: a Lite seller said yes to this month''s free full Live; marks their running Live (live_sessions.full_live).';

-- 5. my_plan_allowances(): same as 20261227b, the full Live keys now from marked Lives (LITE-FULL-LIVE v2) ---------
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
  v_fl_now boolean := false;
begin
  if v_uid is null then return null; end if;
  select role into v_role from public.profiles where id = v_uid;
  v_prem := public._salesman_is_premium(v_uid);
  v_lite := v_role = 'salesman' and not v_prem;
  select count(*) into v_used from public.quotes where seller_id = v_uid and created_at >= v_start;

  if v_lite then
    v_fl_used := public._full_lives_used(v_uid);
    -- The running (or just ended) Live is marked full: a refresh or rejoin keeps it full, with no second question.
    select coalesce((select full_live from public.live_sessions
                      where seller_id = v_uid and coalesce(ended_at, last_seen_at) > now() - interval '10 minutes'
                      order by started_at desc limit 1), false)
      into v_fl_now;
  else
    v_fl_now := true;   -- Premium (and dealers): every Live is full
  end if;

  return jsonb_build_object(
    'premium', v_prem,
    'quote_limit', case when v_prem or v_role is distinct from 'salesman' then null else public.lite_quote_monthly_limit() end,
    'quotes_used', v_used,
    'quotes_left', case when v_prem or v_role is distinct from 'salesman' then null
                        else greatest(public.lite_quote_monthly_limit() - v_used, 0) end,
    'resets_at', (((date_trunc('month', now() at time zone 'Asia/Kuala_Lumpur') + interval '1 month')) at time zone 'Asia/Kuala_Lumpur'),
    'find_me_head_start_min', case when v_role = 'salesman' and not v_prem
                                   then (extract(epoch from public.find_me_premium_head_start()) / 60)::int else 0 end,
    'full_live_limit', case when v_lite then v_fl_limit end,
    'full_lives_used', case when v_lite then v_fl_used end,
    'full_lives_left', case when v_lite then greatest(v_fl_limit - v_fl_used, 0) end,
    'full_live_now', v_fl_now,
    -- LITE-FULL-LIVE v2: ask this seller before their next Live (Lite, one left, none running full).
    'full_live_offer', v_lite and not v_fl_now and v_fl_used < v_fl_limit,
    'full_live_grace_min', (extract(epoch from public.lite_full_live_grace()) / 60)::int);
end $$;
revoke all on function public.my_plan_allowances() from public, anon;
grant execute on function public.my_plan_allowances() to authenticated;

commit;

-- After applying (checks):
--   select has_function_privilege('anon', 'public.claim_full_live()', 'execute');          -- false
--   select has_function_privilege('authenticated', 'public._full_lives_used(uuid,bigint)', 'execute');  -- false
--   as a Lite salesman: my_plan_allowances() has full_live_offer true and full_lives_used 0 (old Lives never count)
--   then get_advisors (security).
-- Undo: re-run section 2 of 20261227b (my_plan_allowances); the column can stay (default false, nothing reads it).
