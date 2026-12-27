-- Saving a price alert failed for everyone (HTTP 500, 42P17 "infinite recursion detected in
-- policy for relation price_alerts"): alerts_owner_insert counted price_alerts inside its own
-- policy. The 20-alert limit now counts through a function that skips row level security.
-- NOT APPLIED YET.

begin;

-- VOLATILE on purpose: it must see rows added earlier by the same insert, so one request with
-- many rows cannot get past the limit.
create or replace function public.my_active_price_alert_count()
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  select count(*)::integer from public.price_alerts
  where user_id = auth.uid() and is_active
$$;

revoke all on function public.my_active_price_alert_count() from public, anon;
grant execute on function public.my_active_price_alert_count() to authenticated;

drop policy if exists alerts_owner_insert on public.price_alerts;
create policy alerts_owner_insert on public.price_alerts
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.my_active_price_alert_count() < 20
  );

commit;
