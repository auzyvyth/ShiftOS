-- CRM-FLOW-1 #7: a follow-up date a seller set now reminds them.
-- Nothing read leads.follow_up_at server-side: 48 dates were set, all 48 passed unseen.
-- Inserting a salesman_notifications row IS the push (trg_push_on_salesman_notification)
-- and the bell row (type follow_up_due, ref_id = the lead; opened by SalesmanLite /
-- SalesmanPremium openNotif). Same rule as followUpLapsed (src/lib/leadsHelpers.js):
-- open stage, no contact since the date.
-- Only dates that came due in the last 35 min (IO-5: the job runs on :00/:15/:30/:45; 35 =
-- one skipped run lost nothing). Old missed dates are NOT pushed: they are on "This week".
-- Dedup: one row per lead per follow-up date.
-- Apply after midnight MYT with nobody live (one migration = one API freeze).

create or replace function public.notify_follow_ups_due()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  insert into salesman_notifications (salesman_id, type, title, body, ref_id)
  select l.salesman_id,
         'follow_up_due',
         'Follow up: ' || coalesce(nullif(trim(l.buyer_name), ''), 'your buyer'),
         coalesce(nullif(trim(concat_ws(' ', c.year::text, c.brand, c.model)), ''), 'The date you set has come.'),
         l.id
    from leads l
    left join car_listings c on c.id = l.car_listing_id
   where l.follow_up_at >  now() - interval '35 minutes'
     and l.follow_up_at <= now()
     and l.salesman_id is not null
     and coalesce(l.is_deleted, false) = false
     and l.stage not in ('won', 'closed_won', 'lost', 'closed_lost')
     and (l.last_contacted_at is null or l.last_contacted_at < l.follow_up_at)
     and not exists (
       select 1 from salesman_notifications s
        where s.type = 'follow_up_due' and s.ref_id = l.id and s.created_at >= l.follow_up_at);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.notify_follow_ups_due() from public, anon, authenticated;

-- Guarded (IO-1): an idle run costs one indexed check and no insert.
select cron.schedule('follow-up-due-push', '0,15,30,45 * * * *', $cron$
  select public.notify_follow_ups_due()
   where exists (select 1 from public.leads
                  where follow_up_at > now() - interval '35 minutes' and follow_up_at <= now());
$cron$);

-- Verify after applying:
--   select has_function_privilege('anon', 'public.notify_follow_ups_due()', 'execute');  -- false
--   select jobname, schedule from cron.job where jobname = 'follow-up-due-push';
