-- SAVED-SOLD (2026-12-29, owner: "Build it"): email a buyer once when a car they saved sells,
-- with similar cars still for sale.
--
-- NOT APPLIED YET. The job this creates starts SWITCHED OFF, so applying it sends nothing.
-- To switch on: deploy the function notify-saved-sold (verify_jwt off, it checks the cron key),
-- then run
--   select cron.alter_job(job_id := (select jobid from cron.job where jobname = 'notify-saved-sold'), active := true);
-- Who would be emailed right now:  select count(distinct user_id) from public.saved_sold_due();
--
-- Only cars sold in the last 3 days count, so switching on never emails about old sales. A car
-- must be sold for an hour first, so a "sold" tapped by mistake can be undone.
--
-- Undo: select cron.unschedule('notify-saved-sold');
--       drop function public.saved_sold_due(integer); drop function public.saved_sold_unsubscribe(uuid);
--       drop table public.saved_sold_notices; drop table public.saved_sold_prefs;

begin;

-- The stop link's token, and whether the buyer used it. Service role and the two functions only.
create table if not exists public.saved_sold_prefs (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  opted_out_at      timestamptz,
  created_at        timestamptz not null default now()
);

-- One row per buyer per car already told, so nobody is told twice.
create table if not exists public.saved_sold_notices (
  user_id    uuid not null references auth.users(id) on delete cascade,
  listing_id uuid not null references public.car_listings(id) on delete cascade,
  sent_at    timestamptz not null default now(),
  primary key (user_id, listing_id)
);

alter table public.saved_sold_prefs   enable row level security;
alter table public.saved_sold_notices enable row level security;
revoke all on public.saved_sold_prefs   from anon, authenticated;
revoke all on public.saved_sold_notices from anon, authenticated;

-- Every (buyer, sold car) pair that should be emailed now, for at most p_limit buyers.
create or replace function public.saved_sold_due(p_limit integer default 50)
returns table (user_id uuid, email text, unsubscribe_token uuid, listing_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
#variable_conflict use_column
begin
  -- Give every buyer with a recently sold saved car a stop-link token.
  insert into public.saved_sold_prefs (user_id)
  select distinct s.user_id
    from public.saved_cars s
    join public.car_listings c on c.id = s.listing_id
    join auth.users u on u.id = s.user_id
   where c.status = 'sold' and c.sold_at > now() - interval '3 days'
  on conflict (user_id) do nothing;

  return query
  with due as (
    select distinct s.user_id, u.email::text as email, p.unsubscribe_token, s.listing_id
      from public.saved_cars s
      join public.car_listings c      on c.id = s.listing_id
      join auth.users u               on u.id = s.user_id
      join public.saved_sold_prefs p  on p.user_id = s.user_id
      left join public.profiles pr    on pr.id = s.user_id
     where c.status = 'sold'
       and c.sold_at > now() - interval '3 days'
       and c.sold_at < now() - interval '1 hour'
       and c.sold_at > s.created_at                                  -- saved before it sold
       and not (c.new_car_model_id is not null and not coalesce(c.new_car_unit, false))
       and s.user_id is distinct from c.dealer_id                    -- not the seller's own car
       and s.user_id is distinct from c.assigned_to
       and u.email is not null and u.email_confirmed_at is not null
       and p.opted_out_at is null
       and coalesce(pr.account_status, 'active') = 'active'
       and not exists (select 1 from public.saved_sold_notices n
                        where n.user_id = s.user_id and n.listing_id = s.listing_id)
  ),
  buyers as (
    select distinct d.user_id from due d order by d.user_id limit greatest(p_limit, 0)
  )
  select d.user_id, d.email, d.unsubscribe_token, d.listing_id
    from due d
    join buyers b on b.user_id = d.user_id
   order by d.user_id, d.listing_id;
end;
$function$;

revoke all on function public.saved_sold_due(integer) from public, anon, authenticated;
grant execute on function public.saved_sold_due(integer) to service_role;

-- The stop link. Takes the token as an argument; a second click still says done.
create or replace function public.saved_sold_unsubscribe(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare v_id uuid;
begin
  if p_token is null then return false; end if;
  update public.saved_sold_prefs
     set opted_out_at = coalesce(opted_out_at, now())
   where unsubscribe_token = p_token
  returning user_id into v_id;
  return v_id is not null;
end;
$function$;

revoke all on function public.saved_sold_unsubscribe(uuid) from public;
grant execute on function public.saved_sold_unsubscribe(uuid) to anon, authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'notify-saved-sold') then
    perform cron.unschedule('notify-saved-sold');
  end if;
end $$;

select cron.schedule('notify-saved-sold', '45 * * * *', $cron$
  select net.http_post(
    url     := 'https://lemdkdizdlcirhbzqlos.supabase.co/functions/v1/notify-saved-sold',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || coalesce(public.get_cron_edge_key(), '')
    ),
    body    := '{}'::jsonb, timeout_milliseconds := 60000
  )
  where exists (select 1 from public.car_listings c
                 where c.status = 'sold' and c.sold_at > now() - interval '3 days');
$cron$);

-- Starts OFF. Switching it on is the owner's call.
select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'notify-saved-sold'),
  active := false
);

commit;
