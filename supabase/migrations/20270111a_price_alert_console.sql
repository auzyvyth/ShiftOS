-- ALERT-CONSOLE (2026-12-27, owner: "I need you to turn that on and create the settings in console.
-- Tell me if anyone have ever set the alert yet").
--
-- 1. admin_price_alerts()               every buyer price alert (who, what for, last emailed) and
--                                       whether the email job is on. price_alerts is owner-only, so
--                                       the console cannot read it directly. Superadmin only.
-- 2. admin_set_price_alert_emails(bool) switches the pg_cron job notify-price-alerts on or off.
--                                       Superadmin only.
--
-- Card: src/components/platform/PriceAlertsCard.jsx (console > Marketplace > Buyers).
-- Undo: drop function public.admin_price_alerts(); drop function public.admin_set_price_alert_emails(boolean);

create or replace function public.admin_price_alerts()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_superadmin() then raise exception 'not_authorized'; end if;
  return jsonb_build_object(
    'sending', coalesce((select j.active from cron.job j where j.jobname = 'notify-price-alerts'), false),
    'alerts', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select a.id, a.email, coalesce(p.full_name, u.raw_user_meta_data ->> 'full_name') as name,
               a.keyword, a.brand, a.model, a.variant, a.body_type, a.state, a.condition,
               a.max_price, a.min_year, a.max_year, a.is_active, a.created_at, a.last_notified_at
          from public.price_alerts a
          left join public.profiles p on p.id = a.user_id
          left join auth.users u on u.id = a.user_id
         order by a.created_at desc
         limit 500
      ) x), '[]'::jsonb));
end; $function$;
revoke all on function public.admin_price_alerts() from public, anon;
grant execute on function public.admin_price_alerts() to authenticated;

create or replace function public.admin_set_price_alert_emails(p_on boolean)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_job bigint;
begin
  if not public.is_superadmin() then raise exception 'not_authorized'; end if;
  if p_on is null then raise exception 'on_or_off_required'; end if;
  select j.jobid into v_job from cron.job j where j.jobname = 'notify-price-alerts';
  if v_job is null then raise exception 'job_missing'; end if;
  perform cron.alter_job(job_id := v_job, active := p_on);
  return p_on;
end; $function$;
revoke all on function public.admin_set_price_alert_emails(boolean) from public, anon;
grant execute on function public.admin_set_price_alert_emails(boolean) to authenticated;
