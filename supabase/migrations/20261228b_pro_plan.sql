-- Drevo Pro (SELLER-SOCIAL step 3, 2026-12-22; was parked as supabase/parked/pro_tier.sql, IDEA-34).
-- Pro = the plan above Premium for recon and used car sellers (owner, 2026-12-22, docs/PRO.md):
-- everything in Premium, plus posting to the seller's own Facebook Page / Instagram / TikTok
-- (zernio-seller) and the per-car "which platform brought the views" breakdown.
--
-- NOT APPLIED. Waits for the owner's word and the 00:00-09:00 MYT window. Until it runs, Pro
-- cannot be recorded and only superadmins + the ZERNIO_SELLER_PILOT_IDS secret can connect.
--
-- Owner's terms: paid upfront, no free trial, no pay = no use. Payment is by WhatsApp / bank
-- transfer and logged by the owner in Console > Accounts ("Log Pro payment"); nothing is charged
-- by the app. Zernio bills Drevo per CONNECTED account, so each Pro row carries how many accounts
-- the seller paid for (2 included, more as paid extras); zernio-seller refuses a connect beyond it.
--
-- Design: its OWN table, not a column on `profiles` (profiles carries escalation guards and a seller
-- can write their own row). RLS lets a seller READ their own row; the only writers are the two
-- SECURITY DEFINER functions below, both superadmin-only (same pattern as record_subscription_payment).
-- A Pro payment also moves Premium forward by the same months (grant_premium_months), because Pro
-- includes Premium; the money is logged here, not in subscription_payments (no invite reward).
-- Who reads it: supabase/functions/zernio-seller/context.ts (service role),
-- src/components/platform/ProPaymentRow.jsx (console). Map: docs/DATABASE_MAP.md.

begin;

create table if not exists public.pro_subscriptions (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  paid_until      timestamptz not null,
  accounts        integer not null default 2 check (accounts between 1 and 6),
  last_payment_at timestamptz not null default now(),
  payments        integer not null default 1,
  amount_total    numeric not null default 0 check (amount_total >= 0),
  created_at      timestamptz not null default now()
);

alter table public.pro_subscriptions enable row level security;

drop policy if exists pro_subscriptions_read_own on public.pro_subscriptions;
create policy pro_subscriptions_read_own on public.pro_subscriptions
  for select to authenticated using (user_id = auth.uid() or public.is_superadmin());

-- No insert / update / delete policy: nobody writes this table from a browser.
revoke all on table public.pro_subscriptions from public, anon, authenticated;
grant select on table public.pro_subscriptions to authenticated;

-- Log a Pro payment: months paid, how many social accounts are paid for, and the amount received.
-- Extends from the later of now() and the current paid_until, so paying early never loses days.
-- Also moves Premium forward by the same months (Pro includes Premium). Superadmin only.
create or replace function public.record_pro_payment(p_user uuid, p_months integer default 1, p_accounts integer default 2, p_amount numeric default 0)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_until timestamptz;
begin
  if not public.is_superadmin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_months is null or p_months < 1 or p_months > 12 then raise exception 'bad_months'; end if;
  if p_accounts is null or p_accounts < 1 or p_accounts > 6 then raise exception 'bad_accounts'; end if;
  if p_amount is null or p_amount < 0 then raise exception 'bad_amount'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'no_such_user'; end if;

  insert into public.pro_subscriptions as s (user_id, paid_until, accounts, amount_total)
  values (p_user, now() + make_interval(months => p_months), p_accounts, p_amount)
  on conflict (user_id) do update
    set paid_until      = greatest(s.paid_until, now()) + make_interval(months => p_months),
        accounts        = p_accounts,
        last_payment_at = now(),
        payments        = s.payments + 1,
        amount_total    = s.amount_total + p_amount
  returning paid_until into v_until;

  perform public.grant_premium_months(p_user, p_months);
  return v_until;
end;
$$;

-- Take Pro away at once (refund, chargeback, mistaken payment). Premium is left as it is
-- (change it with the console's Premium tools). Superadmin only.
create or replace function public.revoke_pro(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_superadmin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.pro_subscriptions where user_id = p_user;
end;
$$;

-- "Am I paid up?" for the caller only: the paid-through date while it is in the future, else null.
create or replace function public.my_pro_status()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select paid_until from public.pro_subscriptions
  where user_id = auth.uid() and paid_until > now();
$$;

-- Supabase grants new functions to anon directly: revoke from public AND anon, then grant explicitly.
revoke all on function public.record_pro_payment(uuid, integer, integer, numeric) from public, anon;
revoke all on function public.revoke_pro(uuid)                                    from public, anon;
revoke all on function public.my_pro_status()                                     from public, anon;
grant execute on function public.record_pro_payment(uuid, integer, integer, numeric) to authenticated;
grant execute on function public.revoke_pro(uuid)                                    to authenticated;
grant execute on function public.my_pro_status()                                     to authenticated;

commit;

-- Verify after applying (read-only):
--   select has_function_privilege('anon', 'public.record_pro_payment(uuid,integer,integer,numeric)', 'execute');  -- false
--   select has_function_privilege('anon', 'public.my_pro_status()', 'execute');                                   -- false
--   select has_table_privilege('authenticated', 'public.pro_subscriptions', 'insert');                            -- false
