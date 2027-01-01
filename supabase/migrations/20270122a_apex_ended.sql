-- APEX-END (2027-01-01): what happens to a seller's connected social accounts after Apex ends.
-- NOT applied yet. Apply only 00:00-09:00 MYT on the owner's yes, then deploy zernio-seller
-- (the cron below calls its new "cleanup" action).
--
--   1. revoke_pro()  keeps the record and ends it now, instead of deleting it, so the 7-day
--                    rule (supabase/functions/_shared/apexEnd.js) also covers a removed Apex.
--   2. cron 'seller-social-cleanup'  once a day, 11:15 MYT (03:15 UTC).
-- Safe to run twice. Rollback at the bottom.
begin;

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
  update public.pro_subscriptions set paid_until = least(paid_until, now()) where user_id = p_user;
end;
$$;

revoke all on function public.revoke_pro(uuid) from public, anon;
grant execute on function public.revoke_pro(uuid) to authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'seller-social-cleanup') then perform cron.unschedule('seller-social-cleanup'); end if;
end $$;

select cron.schedule('seller-social-cleanup', '15 3 * * *', $cron$
  select net.http_post(
    url     := 'https://lemdkdizdlcirhbzqlos.supabase.co/functions/v1/zernio-seller',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || coalesce(public.get_cron_edge_key(), '')
    ),
    body    := '{"action":"cleanup"}'::jsonb,
    timeout_milliseconds := 60000
  );
$cron$);

commit;

-- Verify after applying (read-only):
--   select jobname, schedule, active from cron.job where jobname = 'seller-social-cleanup';
--   select has_function_privilege('anon', 'public.revoke_pro(uuid)', 'execute');  -- false
-- Rollback:
--   select cron.unschedule('seller-social-cleanup');
--   and re-run revoke_pro() from 20261228b_pro_plan.sql.
