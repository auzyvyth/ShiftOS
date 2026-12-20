-- FINDME-6 (owner, 2026-12-20): ONE open request per buyer account.
-- Owner: "one buyer account, one request. If they want to make another request, they have to
-- delete the existing request and make a new one", to stop confusion and spam.
--
-- APPLIED 2026-12-20 ~16:05 UTC (21 Dec 12:05 AM MYT) on the owner's go ("Run it now"), nobody live.
-- Before it ran, one buyer account had two open requests (both made on 20 Dec while testing);
-- step 1 kept the newest open and closed the older one, and closed one expired request still
-- marked open. Checked after: one function, the index, a second post as that buyer is refused.
--
-- "Delete" is done as close (close_find_me_post, status 'closed'), not a real delete: deleting a
-- row also deletes every seller chat on it (chat_threads.find_me_post_id ON DELETE CASCADE).
-- A closed request is off the board for good and frees the buyer's one slot.
--
-- What it does:
--   1. closes expired requests that were still 'open', and every open request but the newest
--      for a buyer who has more than one (status 'closed', nothing deleted)
--   2. unique index: at most one row per buyer with status 'open' (the hard guard)
--   3. create_find_me_post: was "at most 3 open"; now closes the buyer's own expired request,
--      then refuses with 'too_many_open_posts' if one is still open
--
-- Read by: src/pages/FindMePage.jsx (asks to close the open request before the form starts),
-- src/utils/findMe.js (error message). Earlier version of the function: 20261221d.

-- 1. Tidy what is there now ------------------------------------------------------------------
update public.find_me_posts set status = 'closed', closed_at = expires_at
 where status = 'open' and expires_at <= now();
update public.find_me_posts p set status = 'closed', closed_at = now()
 where p.status = 'open'
   and exists (select 1 from public.find_me_posts n
                where n.buyer_id = p.buyer_id and n.status = 'open'
                  and (n.created_at, n.id) > (p.created_at, p.id));

-- 2. Hard guard ------------------------------------------------------------------------------
create unique index if not exists find_me_posts_one_open_per_buyer
  on public.find_me_posts (buyer_id) where status = 'open';

-- 3. Posting: same as 20261221d, one open request instead of three ---------------------------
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
          case when p_max_monthly is not null then null else p_max_budget end,  -- one budget, cash OR monthly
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
