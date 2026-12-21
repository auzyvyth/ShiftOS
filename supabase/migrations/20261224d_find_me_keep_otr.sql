-- FINDME-OTR-FIX (release check, 21 Dec 2026): a loan buyer's OTR budget is kept again.
--
-- Bug: 20261222d (LOAN-OTR, applied 20 Dec 23:59 MYT) made create_find_me_post() keep p_max_budget beside
-- p_max_monthly, so a loan buyer's OTR budget reaches the pinned chat card and prefills the seller's loan check.
-- 20261223a (FINDME-6, applied 6 minutes later) re-created the same function from the older body and put back
-- "case when p_max_monthly is not null then null else p_max_budget end", which throws the OTR away again.
--
-- Fix: the function exactly as 20261223a left it (one open request per buyer, photo, all checks), with ONE change:
-- max_budget = p_max_budget (cash budget for a cash buyer, OTR budget for a loan buyer). Same 17 arguments, so
-- create or replace is enough and the grants stay as they are (repeated below to be safe).
--
-- Where this connects: src/pages/findme/FindMeWizard.jsx (sends p_max_budget = OTR for loan buyers)
--   -> find_me_posts.max_budget -> chat_thread_pin() / src/utils/findMe.js postBudget ("OTR sehingga ...")
--   -> the seller's loan check in chat (buyerBudget(messages, pin.max_budget)).
--
-- STATUS: WRITTEN, NOT APPLIED. Run with nobody live, in the 00:00-09:00 MYT window or on the owner's word.
-- Check after: select count(*) from find_me_posts where max_monthly is not null and max_budget is not null;
-- grows once a loan buyer posts with an OTR budget.

begin;

create or replace function public.create_find_me_post(p_brand text, p_model text default null::text,
  p_min_year integer default null::integer, p_max_year integer default null::integer,
  p_max_budget numeric default null::numeric, p_state text default null::text, p_note text default null::text,
  p_contact_consent boolean default false, p_show_photo boolean default false,
  p_condition text default null::text, p_variant text default null::text, p_max_monthly numeric default null::numeric,
  p_pay_method text default null::text, p_buy_when text default null::text, p_trade_in boolean default null::boolean,
  p_body_type text default null::text, p_car_photo text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid(); v_anon boolean; v_role text;
  v_brand text := nullif(btrim(coalesce(p_brand, '')), ''); v_model text;
  v_cond text := nullif(btrim(coalesce(p_condition, '')), '');
  v_photo text := nullif(btrim(coalesce(p_car_photo, '')), '');
  v_year int := extract(year from now())::int + 1; v_id uuid;
begin
  if v_uid is null then raise exception 'sign_in_required'; end if;
  select coalesce(u.is_anonymous, false) into v_anon from auth.users u where u.id = v_uid;
  if v_anon then raise exception 'sign_in_required'; end if;
  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'buyer' then raise exception 'buyers_only'; end if;
  -- PDPA: the reply hands a seller the buyer's phone + email (chat_after_message). The buyer agrees first.
  if p_contact_consent is not true then raise exception 'consent_required'; end if;
  if v_brand is null or length(v_brand) > 40 then raise exception 'invalid_brand'; end if;
  if length(coalesce(p_model, '')) > 60 or length(coalesce(p_variant, '')) > 80 then raise exception 'invalid_model'; end if;
  if v_cond is not null and v_cond not in ('new', 'used') then raise exception 'invalid_condition'; end if;
  if (p_min_year is not null and (p_min_year < 1980 or p_min_year > v_year))
     or (p_max_year is not null and (p_max_year < 1980 or p_max_year > v_year)) then raise exception 'invalid_year'; end if;
  if p_max_budget is not null and (p_max_budget < 1000 or p_max_budget > 10000000) then raise exception 'invalid_budget'; end if;
  if p_max_monthly is not null and (p_max_monthly < 100 or p_max_monthly > 20000) then raise exception 'invalid_monthly'; end if;
  if p_pay_method is not null and p_pay_method not in ('cash', 'loan') then raise exception 'invalid_choice'; end if;
  if p_buy_when is not null and p_buy_when not in ('this_month', '3_months', 'looking') then raise exception 'invalid_choice'; end if;
  if p_body_type is not null and p_body_type not in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Coupe', 'Pickup') then raise exception 'invalid_choice'; end if;
  if length(coalesce(p_note, '')) > 280 then raise exception 'note_too_long'; end if;
  if not public._find_me_photo_ok(v_uid, v_photo) then raise exception 'invalid_photo'; end if;
  -- FINDME-6: one open request per buyer. Their own expired request is closed first, so it
  -- never blocks a new one; the unique index below is the hard guard if two posts race.
  update public.find_me_posts set status = 'closed', closed_at = expires_at
   where buyer_id = v_uid and status = 'open' and expires_at <= now();
  if exists (select 1 from public.find_me_posts where buyer_id = v_uid and status = 'open') then
    raise exception 'too_many_open_posts';
  end if;
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and created_at > now() - interval '24 hours') >= 5 then raise exception 'rate_limited'; end if;
  v_model := (public.normalize_car_model_parts(v_brand, nullif(btrim(coalesce(p_model, '')), ''), null)).model;
  insert into public.find_me_posts (buyer_id, brand, model, min_year, max_year, max_budget, state, note, contact_consent_at, show_photo,
                                    condition, variant, max_monthly, pay_method, buy_when, trade_in, body_type, car_photo)
  values (v_uid, v_brand, v_model,
          case when v_cond = 'new' then null else p_min_year end,   -- a new car has no year range
          case when v_cond = 'new' then null else p_max_year end,
          p_max_budget,   -- FINDME-OTR-FIX: cash budget, or the OTR budget beside the monthly for a loan buyer
          nullif(btrim(coalesce(p_state, '')), ''),
          nullif(btrim(public.redact_for_ai(btrim(coalesce(p_note, '')))), ''),
          now(), coalesce(p_show_photo, false),
          v_cond, case when v_cond = 'new' then nullif(btrim(coalesce(p_variant, '')), '') end,
          p_max_monthly, p_pay_method, p_buy_when, p_trade_in,
          case when nullif(btrim(coalesce(p_model, '')), '') is null then p_body_type end,
          case when v_cond = 'new' then null else v_photo end)           -- new cars use the catalogue photo
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'too_many_open_posts';   -- lost a race with the buyer's other tab
end; $function$;
revoke all on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text, text) from public, anon;
grant execute on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text, text) to authenticated;

commit;
