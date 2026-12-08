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

commit;
