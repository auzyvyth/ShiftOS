-- FINDME-7 (owner, 2026-12-21): for now, EVERY new Find me request alerts EVERY active approved
-- seller, whatever the brand, model or new/used. Owner: "just ping everyone right now because we
-- want to see it works ... after it's proven it works, then we can integrate these flows."
-- Reason: on 20 Dec a used BMW M4 request matched no seller and a used Proton S70 matched one.
--
-- APPLIED 2026-12-20 ~16:27 UTC (21 Dec 12:27 AM MYT) on the owner's go ("Run it now"), nobody live.
-- Checked after: 33 sellers alertable, new trigger body with cap 300, the seller card returns the
-- open requests for a seller (2 at the time).
--
-- What it changes:
--   _find_me_seller_active(seller)  NEW: approved, active, not deleted salesman / dealer / owner.
--                                   (the first half of _find_me_seller_matches)
--   find_me_alert_sellers()         trigger on find_me_posts INSERT: alerts every active seller
--                                   (bell + phone push where they turned push on), same state
--                                   first, cap raised from 30 to 300 as a safety net only.
--   find_me_my_matches()            "Buyers looking for your cars" card: every open request for
--                                   every active seller; requests that match their stock first.
-- Not changed: _find_me_seller_matches (kept for the smarter matching later), find_me_reply
-- (already lets any approved seller answer, no match needed). Existing requests get no new alert.
--
-- To go back to brand matching later: in both functions swap _find_me_seller_active(x) for
-- _find_me_seller_matches(x, brand, condition) and set the cap back (earlier versions: 20261221b).
-- Read by: src/components/findme/FindMeMatchesCard.jsx (card), seller bells (notifications tables).

create or replace function public._find_me_seller_active(p_seller uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (
    select 1 from public.profiles s
     where s.id = p_seller
       and s.role in ('salesman', 'dealer', 'owner')
       and s.approval_status = 'approved' and s.is_active is true
       and coalesce(s.account_status, 'active') = 'active' and s.deleted_at is null);
$function$;
revoke all on function public._find_me_seller_active(uuid) from public, anon, authenticated;

create or replace function public.find_me_alert_sellers()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_title text; v_body text; r record;
begin
  v_title := 'A buyer is looking for a ' || public._find_me_post_label(new);
  v_body := concat_ws(' · ',
    coalesce(new.state, 'Anywhere in Malaysia'),
    case new.buy_when when 'this_month' then 'buying this month' when '3_months' then 'within 3 months' when 'looking' then 'just looking' end,
    case new.pay_method when 'loan' then 'loan' when 'cash' then 'cash' end,
    case when new.max_monthly is not null then 'up to RM' || to_char(new.max_monthly, 'FM999,999') || '/month'
         when new.max_budget  is not null then 'up to RM' || to_char(new.max_budget, 'FM999,999,999') end,
    case when new.trade_in then 'has a trade-in' end,
    'first 5 sellers can answer');
  for r in
    select s.id, s.role
      from public.profiles s
     where s.id <> new.buyer_id
       and public._find_me_seller_active(s.id)          -- FINDME-7: everyone, not only matches
     order by (new.state is not null and lower(coalesce(s.state, '')) = lower(new.state)) desc, s.created_at
     limit 300                                           -- safety net only (33 sellers on 21 Dec)
  loop
    if r.role = 'salesman' then
      insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
      values (r.id, 'find_me_post', v_title, v_body, new.id);
    else
      insert into public.dealer_notifications (dealer_id, type, title, body, ref_id)
      values (r.id, 'find_me_post', v_title, v_body, new.id);
    end if;
  end loop;
  return new;
exception when others then
  raise warning 'find_me_alert_sellers failed (non-fatal): %', sqlerrm;
  return new;
end; $function$;

create or replace function public.find_me_my_matches()
 returns table(id uuid, brand text, model text, variant text, condition text, body_type text, min_year integer, max_year integer, max_budget numeric, max_monthly numeric, pay_method text, buy_when text, trade_in boolean, state text, reply_count integer, created_at timestamp with time zone, same_state boolean, i_replied boolean)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select p.id, p.brand, p.model, p.variant, p.condition, p.body_type,
         p.min_year, p.max_year, p.max_budget, p.max_monthly, p.pay_method, p.buy_when, p.trade_in,
         p.state, p.reply_count, p.created_at,
         (p.state is not null and lower(coalesce(me.state, '')) = lower(p.state)),
         exists (select 1 from public.chat_threads t where t.find_me_post_id = p.id
                    and (t.salesman_id = auth.uid() or (t.salesman_id is null and t.dealer_id = public.get_my_dealer_id())))
    from public.find_me_posts p
    join public.profiles me on me.id = auth.uid()
   where auth.uid() is not null
     and p.status = 'open' and p.expires_at > now() and p.reply_count < 5
     and p.buyer_id <> auth.uid()
     and public._find_me_seller_active(auth.uid())       -- FINDME-7: every open request
   order by public._find_me_seller_matches(auth.uid(), p.brand, p.condition) desc,  -- their stock first
            (p.buy_when = 'this_month') desc nulls last, 17 desc, p.created_at desc
   limit 5;
$function$;
