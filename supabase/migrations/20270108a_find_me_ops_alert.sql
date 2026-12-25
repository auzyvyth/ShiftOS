-- FINDME-OPS (2026-12-26, owner: "set an alert for find me request in the console. For every
-- request, I'll need you to send me a notification").
--
-- 1. trg_notify_ops_find_me   every new find_me_posts row raises one ops alert through notify_ops():
--    phone push to the superadmin account (tap opens /platform) and the ops Telegram chat.
--    The key carries the post id, so each request rings on its own: notify_ops holds repeats of
--    one KEY for 15 minutes and the push tag is built from the key up to the first ':'.
-- 2. admin_find_me_requests() the open requests, for the card on console Home
--    (src/components/platform/FindMeRequestsCard.jsx). Superadmin only.
--
-- Neither carries anything about the buyer: no name, phone, WhatsApp number or note.

create or replace function public.notify_ops_on_find_me_post()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_msg text;
begin
  v_msg := 'New Find me request: ' || public._find_me_post_label(new) || E'\n' ||
    concat_ws(' · ',
      coalesce(new.state, 'Anywhere in Malaysia'),
      case new.buy_when when 'this_month' then 'buying this month' when '3_months' then 'within 3 months' when 'looking' then 'just looking' end,
      case new.pay_method when 'loan' then 'loan' when 'cash' then 'cash' end,
      case when new.max_monthly is not null then 'up to RM' || to_char(new.max_monthly, 'FM999,999') || '/month'
           when new.max_budget  is not null then 'up to RM' || to_char(new.max_budget, 'FM999,999,999') end,
      case when new.trade_in then 'has a trade-in' end);
  perform public.notify_ops('find_me_' || new.id::text, v_msg);
  return new;
exception when others then
  -- An alert must never stop a buyer's request from posting.
  raise warning 'notify_ops_on_find_me_post failed (non-fatal): %', sqlerrm;
  return new;
end; $function$;
revoke all on function public.notify_ops_on_find_me_post() from public, anon, authenticated;

drop trigger if exists trg_notify_ops_find_me on public.find_me_posts;
create trigger trg_notify_ops_find_me
  after insert on public.find_me_posts
  for each row execute function public.notify_ops_on_find_me_post();

create or replace function public.admin_find_me_requests()
returns table (id uuid, label text, state text, max_budget numeric, max_monthly numeric,
               pay_method text, buy_when text, reply_count integer, created_at timestamptz)
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_superadmin() then raise exception 'not_authorized'; end if;
  return query
    select f.id, public._find_me_post_label(f), f.state, f.max_budget, f.max_monthly,
           f.pay_method, f.buy_when, f.reply_count, f.created_at
      from public.find_me_posts f
     where f.status = 'open' and f.expires_at > now()
     order by f.created_at desc
     limit 20;
end; $function$;
revoke all on function public.admin_find_me_requests() from public, anon;
grant execute on function public.admin_find_me_requests() to authenticated;
