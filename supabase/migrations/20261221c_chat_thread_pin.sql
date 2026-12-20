-- CHAT-PIN (owner, 2026-12-20: "Start builds", chat sales tools build 1 of 3):
-- the card pinned at the top of a chat. A Find me chat pins the buyer's answers
-- (budget, cash or loan, trade-in, when, new or used, place, note); a car enquiry
-- pins the car the buyer asked about. Both sides of the chat see it.
--
-- WRITTEN, NOT APPLIED. Staging shares the live database: apply 00:00-09:00 MYT on
-- the owner's yes. Needs 20261221b_find_me_new_used_form.sql (already applied) for
-- the new find_me_posts columns. Adds one read-only function, no table, no column.
--
-- Why a new function and not a wider chat_post_subjects(): that one feeds the
-- seller inbox list (src/hooks/useChat.js useChatThreads) and returns 200 rows at a
-- time; this one is for ONE open thread, both roles, and also covers car enquiries.
-- Sellers cannot read find_me_posts and buyers cannot read car_listings (RLS), so
-- the card has to come from a SECURITY DEFINER function gated by chat_thread_role().
--
-- Read by: src/hooks/useChatPin.js -> src/components/chat/PinnedRequestCard.jsx,
-- mounted in src/components/chat/ChatThread.jsx.
-- Privacy: find_me_posts.note is already stored redacted (create_find_me_post runs
-- redact_for_ai) and shown on the public request page, so it is safe here. No buyer
-- name, phone or email is returned. A hidden price stays hidden from the buyer, the
-- same rule chat_thread_cards() uses.

begin;

create or replace function public.chat_thread_pin(p_thread_id uuid)
 returns table(
   kind text,                       -- 'find_me' or 'listing'
   brand text, model text, variant text, condition text, body_type text,
   min_year integer, max_year integer,
   max_budget numeric, max_monthly numeric, pay_method text, buy_when text, trade_in boolean,
   state text, note text, post_status text,
   listing_id uuid, slug text, year integer, selling_price numeric, mileage integer, image text, listing_status text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  -- Find me chat: the buyer's own answers.
  select 'find_me', p.brand, p.model, p.variant, p.condition, p.body_type,
         p.min_year, p.max_year,
         p.max_budget, p.max_monthly, p.pay_method, p.buy_when, p.trade_in,
         p.state, p.note, p.status,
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

revoke all on function public.chat_thread_pin(uuid) from public, anon;
grant execute on function public.chat_thread_pin(uuid) to authenticated;

commit;

-- After applying, check (expected: false, true):
--   select has_function_privilege('anon', 'public.chat_thread_pin(uuid)', 'execute'),
--          has_function_privilege('authenticated', 'public.chat_thread_pin(uuid)', 'execute');
-- Then run the Supabase security advisor.
