-- Console "Set end date": put a standalone seller's Premium end on a chosen day,
-- with a REQUIRED reason, and keep a record of every change.
--
-- Why: the console could only move Premium in whole months (log a payment, add a
-- free month). A short grace ("pays on the 15th, keep Premium until the 16th") or
-- a referral reward ("brought a seller, Premium to 4 Jan") had no honest way in,
-- so dates got changed with no trace of why.
--
-- Rules:
--   * Superadmin only, checked inside (anonymous guests hold `authenticated`).
--   * Standalone sellers only, same as grant_premium_months.
--   * The date is a Malaysia calendar day; Premium runs to the END of that day.
--   * Today .. 3 years ahead. Today = end Premium tonight.
--   * Writes NO payment row, so it never earns an inviter a referral reward.
--   * Leaves subscription_status / payment_status alone: a grace is not a payment.
--   * Every call adds a premium_date_changes row (old end, new end, reason, who).
--
-- Also (owner, 2026-12-09: "make it however long I set it to, use months"):
-- record_subscription_payment and grant_premium_months took 1..12 months, so a
-- 2-year deal (RM650 / 24 months) could not be logged as ONE payment. Logging it
-- as two would count as two paid payments and could pay the inviter a referral
-- month. Now 1..120 months (120 = 10 years, only to catch a typo). Bodies are
-- otherwise unchanged from the live versions read 2026-12-09.
begin;

create table if not exists public.premium_date_changes (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  old_until   timestamptz,
  new_until   timestamptz not null,
  reason      text not null check (char_length(reason) between 3 and 200),
  changed_by  uuid,
  created_at  timestamptz not null default now()
);
create index if not exists premium_date_changes_user_idx
  on public.premium_date_changes (user_id, created_at desc);

alter table public.premium_date_changes enable row level security;
revoke all on public.premium_date_changes from anon, authenticated;
grant select on public.premium_date_changes to authenticated;
drop policy if exists premium_date_changes_admin_read on public.premium_date_changes;
create policy premium_date_changes_admin_read on public.premium_date_changes
  for select to authenticated using (is_superadmin());
-- No insert/update/delete policy: only set_premium_until writes, and rows are never edited.

create or replace function public.set_premium_until(p_user uuid, p_until date, p_reason text)
returns timestamptz
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  target  public.profiles%rowtype;
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_end   timestamptz;
  v_why   text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not is_superadmin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_why is null or char_length(v_why) < 3 then
    raise exception 'reason required' using errcode = '22023';
  end if;
  if char_length(v_why) > 200 then
    raise exception 'reason too long' using errcode = '22023';
  end if;
  if p_until is null or p_until < v_today or p_until > v_today + interval '3 years' then
    raise exception 'date must be today to 3 years ahead' using errcode = '22023';
  end if;
  select * into target from public.profiles where id = p_user for update;
  if not found then raise exception 'account not found' using errcode = 'P0002'; end if;
  if not (target.role = 'salesman' and target.dealer_id is null) then
    raise exception 'only a standalone seller has Premium time' using errcode = '22023';
  end if;

  -- End of that day in Malaysia (23:59:59 MYT).
  v_end := ((p_until + 1)::timestamp at time zone 'Asia/Kuala_Lumpur') - interval '1 second';

  update public.profiles
     set plan = 'salesman_full',
         plan_expires_at = v_end
   where id = p_user;

  insert into public.premium_date_changes (user_id, old_until, new_until, reason, changed_by)
  values (p_user, target.plan_expires_at, v_end, v_why, auth.uid());

  return v_end;
end;
$function$;

revoke all on function public.set_premium_until(uuid, date, text) from public, anon;
grant execute on function public.set_premium_until(uuid, date, text) to authenticated;

create or replace function public.record_subscription_payment(p_user uuid, p_amount numeric default null::numeric, p_months integer default 1, p_paid_on date default null::date, p_note text default null::text)
returns subscription_payments
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  target public.profiles%rowtype;
  v_plan text;
  pay    public.subscription_payments%rowtype;
  solo   boolean;
begin
  if not is_superadmin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_months is null or p_months < 1 or p_months > 120 then
    raise exception 'months must be 1 to 120' using errcode = '22023';
  end if;
  select * into target from public.profiles where id = p_user for update;
  if not found then raise exception 'account not found' using errcode = 'P0002'; end if;

  solo   := target.role = 'salesman' and target.dealer_id is null;
  v_plan := case when target.role = 'salesman' then 'salesman_full'
                 else coalesce(target.plan::text, 'dealer_starter') end;

  insert into public.subscription_payments
    (user_id, plan, amount_myr, months, paid_on, note, recorded_by)
  values (
    p_user, v_plan,
    coalesce(p_amount, (select price_myr from public.plan_config where plan = v_plan) * p_months, 0),
    p_months,
    coalesce(p_paid_on, (now() at time zone 'Asia/Kuala_Lumpur')::date),
    nullif(trim(coalesce(p_note, '')), ''),
    auth.uid()
  ) returning * into pay;

  if solo then
    -- Paid THROUGH a date, not paid forever: payment_status goes back to
    -- NULL so is_salesman_premium() runs on plan_expires_at alone.
    update public.profiles
       set plan = 'salesman_full',
           plan_expires_at = greatest(now(), coalesce(plan_expires_at, now()))
                             + make_interval(months => p_months),
           payment_status = null,
           subscription_status = 'active'
     where id = p_user;
  else
    update public.profiles
       set payment_status = 'received', subscription_status = 'active'
     where id = p_user;
  end if;

  perform public.grant_referral_reward(p_user, pay.id);
  return pay;
end;
$function$;

create or replace function public.grant_premium_months(p_user uuid, p_months integer default 1)
returns timestamptz
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  target public.profiles%rowtype;
  v_end  timestamptz;
begin
  if not is_superadmin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_months is null or p_months < 1 or p_months > 120 then
    raise exception 'months must be 1 to 120' using errcode = '22023';
  end if;
  select * into target from public.profiles where id = p_user for update;
  if not found then raise exception 'account not found' using errcode = 'P0002'; end if;
  if not (target.role = 'salesman' and target.dealer_id is null) then
    raise exception 'only a standalone seller has Premium time' using errcode = '22023';
  end if;

  update public.profiles
     set plan = 'salesman_full',
         plan_expires_at = greatest(now(), coalesce(plan_expires_at, now()))
                           + make_interval(months => p_months),
         payment_status = null,
         subscription_status = 'active'
   where id = p_user
  returning plan_expires_at into v_end;

  return v_end;
end;
$function$;

-- Renewal push 3 days before (owner, 2026-12-09: "make them feel they're losing
-- value"). Same schedule and dedupe as before; the BODY now says what this
-- seller really loses: the number of cars the lapse will hide (same ranking as
-- _apply_premium_lapse and carsHiddenOnLite in PremiumStatusBanner.jsx), else
-- the Premium tools. No invented numbers. The push opens the Premium dashboard,
-- where the banner shows the QR already open in the last 3 days.
create or replace function public.sweep_premium_lapses()
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  r     record;
  v_cap int := (select listing_cap from plan_config where plan = 'salesman_lite');
begin
  insert into salesman_notifications (salesman_id, type, title, body)
  select p.id, 'premium_ending',
         'Your Premium ends in ' ||
           greatest(1, ceil(extract(epoch from (p.plan_expires_at - now())) / 86400))::int ||
           case when p.plan_expires_at - now() <= interval '1 day' then ' day' else ' days' end,
         case when h.n > 0
           then h.n || ' of your cars ' || case when h.n = 1 then 'goes' else 'go' end
                || ' hidden from buyers when it ends (Lite shows ' || v_cap || '). Renew now and '
                || case when h.n = 1 then 'it stays' else 'they stay' end || ' up. Your QR is on your dashboard.'
           else 'When it ends you lose booking reminders and the Performance tab. Renew now: your QR is on your dashboard.'
         end
    from profiles p
    cross join lateral (
      select count(*)::int as n from (
        select c.status,
               row_number() over (order by (c.status = 'reserved') desc, c.created_at desc) as rn
          from car_listings c
         where c.dealer_id = p.id
           and c.status not in ('sold', 'archived', 'unpublished', 'private')
           and c.new_car_model_id is null
      ) ranked
      where ranked.rn > v_cap and ranked.status in ('available', 'active')
    ) h
   where p.role = 'salesman' and p.plan::text = 'salesman_full'
     and p.dealer_id is null and coalesce(p.is_active, true)
     and p.payment_status is distinct from 'received'
     and p.plan_expires_at > now()
     and p.plan_expires_at <= now() + interval '3 days'
     and not exists (
       select 1 from salesman_notifications n
        where n.salesman_id = p.id and n.type = 'premium_ending'
          and n.created_at > p.plan_expires_at - interval '4 days');

  for r in
    select p.id, p.plan_expires_at from profiles p
     where p.role = 'salesman' and p.plan::text = 'salesman_full'
       and p.dealer_id is null and coalesce(p.is_active, true)
       and coalesce(p.account_status, '') <> 'deleted'
       and p.payment_status is distinct from 'received'
       and p.plan_expires_at is not null
       and p.plan_expires_at <= now()
  loop
    perform public._apply_premium_lapse(r.id, r.plan_expires_at);
  end loop;
end;
$function$;

-- Founding spots for the renewal pop-up (RenewSheet, owner 2026-12-09): the red
-- bars show how many of the 10 founder spots are taken. COUNTS ONLY: who paid
-- never leaves the database. A founder = a standalone seller with at least one
-- payment that was not voided. 10 = PLAN_CONFIG.salesman_full.foundingSpots.
-- Signed-in users only (a seller is signed in when the pop-up shows).
create or replace function public.premium_founding_spots()
returns table (taken integer, spots_left integer)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  with f as (
    select count(distinct sp.user_id)::int as n
    from subscription_payments sp
    join profiles p on p.id = sp.user_id
    where sp.voided_at is null and p.role = 'salesman' and p.dealer_id is null
  )
  select least(n, 10), greatest(10 - n, 0) from f;
$function$;
revoke all on function public.premium_founding_spots() from public, anon;
grant execute on function public.premium_founding_spots() to authenticated;

commit;
