-- FINDME-8 (owner, 21 Dec 2026): "for every enquiry that's active, add an active signal ... on every
-- card that's relevant to the buyer Find me a car feature".
--
-- "Active" = the buyer's request is still open: find_me_posts.status = 'open' AND expires_at > now().
-- Nothing closes an expired request on a schedule (only the buyer's next post does, 20261223a), so
-- the expiry has to be checked here, the same way find_me_get() already does.
--
-- Sellers cannot read find_me_posts (RLS: own posts only), so the app cannot work this out by
-- itself. Two changes, NO table or column change:
--
--   1. NEW find_me_my_threads(): this seller's Find me chats, one row per chat:
--        thread_id, lead_id (chat_threads.lead_id, so the Enquiries cards can match), post_id,
--        active. Scope = the same seller rule find_me_my_matches() uses, plus chat_thread_role().
--      Read by: src/hooks/useFindMeActive.js -> the Enquiries lead cards (SalesmanPremium /
--      SalesmanLite renderLeadCard) and the chat list (src/components/chat/SellerInbox.jsx).
--
--   2. chat_thread_pin(): post_status now says 'expired' for an open request past its expiry
--      (same return type, so CREATE OR REPLACE is enough). PinnedRequestCard.jsx already reads
--      anything other than 'open' as closed, and shows the active icon only on 'open'.
--
-- Before this is applied the app shows no active icon on chats and leads (the hook gets an error
-- and returns empty sets). The Assistant's Find me list needs nothing new: find_me_my_matches()
-- only returns open, unexpired requests.

begin;

create or replace function public.find_me_my_threads()
 returns table(thread_id uuid, lead_id uuid, post_id uuid, active boolean)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select t.id, t.lead_id, p.id, (p.status = 'open' and p.expires_at > now())
    from public.chat_threads t
    join public.find_me_posts p on p.id = t.find_me_post_id
   where auth.uid() is not null
     and (t.salesman_id = auth.uid() or (t.salesman_id is null and t.dealer_id = public.get_my_dealer_id()))
     and public.chat_thread_role(t.id) is not null
   order by t.last_message_at desc nulls last
   limit 500;
$function$;

revoke all on function public.find_me_my_threads() from public, anon;
grant execute on function public.find_me_my_threads() to authenticated;

create or replace function public.chat_thread_pin(p_thread_id uuid)
 returns table(kind text, brand text, model text, variant text, condition text, body_type text, min_year integer, max_year integer, max_budget numeric, max_monthly numeric, pay_method text, buy_when text, trade_in boolean, state text, note text, post_status text, listing_id uuid, slug text, year integer, selling_price numeric, mileage integer, image text, listing_status text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  -- Find me chat: the buyer's own answers.
  select 'find_me', p.brand, p.model, p.variant, p.condition, p.body_type,
         p.min_year, p.max_year,
         p.max_budget, p.max_monthly, p.pay_method, p.buy_when, p.trade_in,
         p.state, p.note,
         -- FINDME-8: an open request past its expiry reads 'expired', not 'open'.
         case when p.status = 'open' and p.expires_at <= now() then 'expired' else p.status end,
         null::uuid, null::text, null::integer, null::numeric, null::integer, null::text, null::text
    from public.chat_threads t
    join public.find_me_posts p on p.id = t.find_me_post_id
   where t.id = p_thread_id
     and public.chat_thread_role(t.id) is not null
  union all
  -- Car enquiry: the car the chat started from.
  select 'listing', c.brand, c.model, c.variant, null, null,
         null, null,
         null, null, null, null, null,
         null, null, null,
         c.id, c.slug, c.year,
         case when c.hide_price and public.chat_thread_role(t.id) = 'buyer' then null else c.selling_price end,
         c.mileage,
         case when c.images is null then null else c.images[1] end,
         c.status
    from public.chat_threads t
    join public.car_listings c on c.id = t.listing_id
   where t.id = p_thread_id
     and t.find_me_post_id is null
     and public.chat_thread_role(t.id) is not null
   limit 1;
$function$;

commit;
