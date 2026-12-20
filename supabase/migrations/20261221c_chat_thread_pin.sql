-- CHAT-PIN (owner, 2026-12-20: "Start builds", chat sales tools build 1 of 3):
-- the card pinned at the top of a chat. A Find me chat pins the buyer's answers
-- (budget, cash or loan, trade-in, when, new or used, place, note); a car enquiry
-- pins the car the buyer asked about. Both sides of the chat see it.
--
-- WRITTEN, NOT APPLIED. Staging shares the live database: apply 00:00-09:00 MYT on
-- the owner's yes. Needs 20261221b_find_me_new_used_form.sql (already applied) for
-- the new find_me_posts columns. Adds one read-only function and one trigger that
-- stamps the lead when a seller replies in the chat (part 2). No table, no column.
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

-- 2. CHAT-CRM (owner, 2026-12-20: "connected to the CRM and the dashboard"): a seller's
-- reply in the chat counts as contact on the lead. Before this, only a logged call, a
-- WhatsApp tap or Outreach stamped leads.last_contacted_at, so a buyer the seller had
-- answered in the chat still showed as "not answered" on the dealer Overview
-- (first_response_at), as "never replied" in This week (last_contacted_at) and was
-- missing from the response time in Sales performance. A quick reply is an ordinary
-- seller message, so it counts too.
--
-- Its own trigger, NOT a change to chat_after_message(): the photo build may replace
-- that function, and two "create or replace" of one function would undo each other.
-- Read by: OverviewTab.jsx (first_response_at), utils/thisWeek.js, lib/leadsHelpers.js,
-- crm/OutreachHub.jsx, crm/NudgeQueue.jsx (last_contacted_at), utils/salesPerformance.js.
create or replace function public.chat_stamp_lead_contact()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.sender_role = 'seller' then
    update public.leads l
       set last_contacted_at = greatest(coalesce(l.last_contacted_at, new.created_at), new.created_at),
           first_response_at = coalesce(l.first_response_at, new.created_at)
      from public.chat_threads t
     where t.id = new.thread_id
       and l.id = t.lead_id
       and new.created_at >= l.created_at
       -- At most one stamp an hour per lead: every leads update writes a row to the
       -- dealer activity log, and follow-ups are measured in days, not minutes.
       and (l.first_response_at is null or l.last_contacted_at is null
            or l.last_contacted_at < new.created_at - interval '1 hour');
  end if;
  return new;
exception when others then
  -- Never block a chat message because the lead could not be stamped.
  raise warning 'chat_stamp_lead_contact failed (non-fatal): %', sqlerrm;
  return new;
end; $function$;
revoke all on function public.chat_stamp_lead_contact() from public, anon, authenticated;

drop trigger if exists trg_chat_stamp_lead_contact on public.chat_messages;
create trigger trg_chat_stamp_lead_contact
  after insert on public.chat_messages
  for each row execute function public.chat_stamp_lead_contact();

-- One-time catch-up for chats answered before this trigger existed (3 leads on
-- 20 Dec). Only fills what is missing or older; never clears anything.
update public.leads l
   set last_contacted_at = greatest(coalesce(l.last_contacted_at, x.last_reply), x.last_reply),
       first_response_at = coalesce(l.first_response_at, x.first_reply)
  from (select t.lead_id, min(m.created_at) as first_reply, max(m.created_at) as last_reply
          from public.chat_threads t
          join public.chat_messages m on m.thread_id = t.id and m.sender_role = 'seller'
          join public.leads ld on ld.id = t.lead_id and m.created_at >= ld.created_at
         where t.lead_id is not null
         group by t.lead_id) x
 where l.id = x.lead_id
   and (l.last_contacted_at is null or l.last_contacted_at < x.last_reply or l.first_response_at is null);

commit;

-- After applying, check (expected: false, true, then false):
--   select has_function_privilege('anon', 'public.chat_thread_pin(uuid)', 'execute'),
--          has_function_privilege('authenticated', 'public.chat_thread_pin(uuid)', 'execute'),
--          has_function_privilege('authenticated', 'public.chat_stamp_lead_contact()', 'execute');
-- Then run the Supabase security advisor.
