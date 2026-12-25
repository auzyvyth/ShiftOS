-- FINDME-ALERTS (2026-12-25, owner: a buyer who cannot be notified when a seller texts them must not
-- post a request card, "it would just be a waste of space").
-- QUEUED: not applied. Apply only on the owner's yes, 00:00-09:00 MYT, nobody live.
--
-- The front end (src/components/findme/BuyerAlertsGate.jsx, opened from FindMeWizard submit) now asks
-- for notifications before posting. A buyer who cannot turn them on (iPhone outside the Home Screen
-- app, a blocked browser, an app's own browser) can post instead with a WhatsApp number. This file is
-- the database half of that fallback:
--   find_me_posts.alert_whatsapp      the buyer's WhatsApp number, '601xxxxxxxx', or null.
--                                     Named for what it is FOR (reaching the buyer), not who uses it:
--                                     today the sellers who answered see it; later a Drevo alert number
--                                     can send "a seller replied" to the same column with no new data.
--   create_find_me_post(... p_alert_whatsapp)   +1 argument, default null (old front end still works).
--                                     Anything that is not a Malaysian mobile raises 'invalid_whatsapp'.
--   get_find_me_post                  +alert_whatsapp, only to the buyer and to a seller who already
--                                     has a chat on this post (i_replied). Never on the public board.
--   chat_thread_pin                   +alert_whatsapp on the find_me row, so the seller sees it in the chat.
-- PDPA s.8: the number reaches a seller only because the buyer typed it under a line that says
-- "sellers who answer can WhatsApp you on this number" (the buyer's own consent, per request).
-- Every other body below is copied unchanged from the live database (pg_get_functiondef, 25 Dec 2026).
-- Front end before this is applied: the WhatsApp choice says it is not ready yet; notifications work.

-- 1. The column ---------------------------------------------------------------------------------
alter table public.find_me_posts add column if not exists alert_whatsapp text;
alter table public.find_me_posts drop constraint if exists find_me_posts_alert_whatsapp_fmt;
alter table public.find_me_posts add constraint find_me_posts_alert_whatsapp_fmt
  check (alert_whatsapp is null or alert_whatsapp ~ '^601[0-9]{7,9}$');

-- 2. Number clean-up: '012-345 6789', '+60123456789', '123456789' -> '60123456789'; bad -> raise --
create or replace function public._find_me_wa_norm(p_number text)
returns text
language plpgsql
immutable
set search_path to 'pg_catalog', 'public'
as $$
declare v text := regexp_replace(coalesce(p_number, ''), '[^0-9]', '', 'g');
begin
  if v = '' then return null; end if;
  if v like '0%' then v := '6' || v; elsif v like '1%' then v := '60' || v; end if;
  if v !~ '^601[0-9]{7,9}$' then raise exception 'invalid_whatsapp'; end if;
  return v;
end; $$;
revoke all on function public._find_me_wa_norm(text) from public, anon, authenticated;

-- 3. Posting: same as live plus p_alert_whatsapp -------------------------------------------------
drop function if exists public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text, text);
create or replace function public.create_find_me_post(p_brand text, p_model text default null::text, p_min_year integer default null::integer,
  p_max_year integer default null::integer, p_max_budget numeric default null::numeric, p_state text default null::text,
  p_note text default null::text, p_contact_consent boolean default false, p_show_photo boolean default false,
  p_condition text default null::text, p_variant text default null::text, p_max_monthly numeric default null::numeric,
  p_pay_method text default null::text, p_buy_when text default null::text, p_trade_in boolean default null::boolean,
  p_body_type text default null::text, p_car_photo text default null::text, p_alert_whatsapp text default null::text)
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
  v_wa text;
  v_year int := extract(year from now())::int + 1; v_id uuid;
begin
  if v_uid is null then raise exception 'sign_in_required'; end if;
  select coalesce(u.is_anonymous, false) into v_anon from auth.users u where u.id = v_uid;
  if v_anon then raise exception 'sign_in_required'; end if;
  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'buyer' then raise exception 'buyers_only'; end if;
  if p_contact_consent is not true then raise exception 'consent_required'; end if;
  v_wa := public._find_me_wa_norm(p_alert_whatsapp);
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
  update public.find_me_posts set status = 'closed', closed_at = expires_at
   where buyer_id = v_uid and status = 'open' and expires_at <= now();
  if exists (select 1 from public.find_me_posts where buyer_id = v_uid and status = 'open') then
    raise exception 'too_many_open_posts';
  end if;
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and created_at > now() - interval '24 hours') >= 5 then raise exception 'rate_limited'; end if;
  v_model := (public.normalize_car_model_parts(v_brand, nullif(btrim(coalesce(p_model, '')), ''), null)).model;
  insert into public.find_me_posts (buyer_id, brand, model, min_year, max_year, max_budget, state, note, contact_consent_at, show_photo,
                                    condition, variant, max_monthly, pay_method, buy_when, trade_in, body_type, car_photo, alert_whatsapp)
  values (v_uid, v_brand, v_model,
          case when v_cond = 'new' then null else p_min_year end,
          case when v_cond = 'new' then null else p_max_year end,
          p_max_budget,
          nullif(btrim(coalesce(p_state, '')), ''),
          nullif(btrim(public.redact_for_ai(btrim(coalesce(p_note, '')))), ''),
          now(), coalesce(p_show_photo, false),
          v_cond, case when v_cond = 'new' then nullif(btrim(coalesce(p_variant, '')), '') end,
          p_max_monthly, p_pay_method, p_buy_when, p_trade_in,
          case when nullif(btrim(coalesce(p_model, '')), '') is null then p_body_type end,
          case when v_cond = 'new' then null else v_photo end,
          v_wa)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'too_many_open_posts';
end; $function$;
revoke all on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text, text, text) from public, anon;
grant execute on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text, text, text) to authenticated;

-- 4. Post page: same as live plus alert_whatsapp (buyer, or a seller with a chat on this post) ----
drop function if exists public.get_find_me_post(uuid);
create or replace function public.get_find_me_post(p_id uuid)
 returns table(id uuid, brand text, model text, min_year integer, max_year integer, max_budget numeric, state text, note text,
               status text, reply_count integer, is_full boolean, created_at timestamp with time zone,
               expires_at timestamp with time zone, is_mine boolean, i_replied boolean, buyer_avatar text,
               condition text, variant text, max_monthly numeric, pay_method text, buy_when text, trade_in boolean,
               body_type text, car_photo text, alert_whatsapp text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with r as (
    select p.*,
           exists (select 1 from public.chat_threads t where t.find_me_post_id = p.id
                      and (t.salesman_id = auth.uid() or (t.salesman_id is null and t.dealer_id = public.get_my_dealer_id()))) as replied
      from public.find_me_posts p
     where p.id = p_id and ((p.status = 'open' and p.expires_at > now()) or p.buyer_id = auth.uid())
  )
  select r.id, r.brand, r.model, r.min_year, r.max_year, r.max_budget, r.state, r.note,
         case when r.status = 'open' and r.expires_at <= now() then 'expired' else r.status end,
         r.reply_count, r.reply_count >= 5, r.created_at, r.expires_at, coalesce(r.buyer_id = auth.uid(), false),
         r.replied,
         case when r.show_photo and (r.buyer_id = auth.uid() or public._find_me_viewer_is_seller())
              then (select nullif(trim(b.avatar_url), '') from public.profiles b where b.id = r.buyer_id) end,
         r.condition, r.variant, r.max_monthly, r.pay_method, r.buy_when, r.trade_in, r.body_type,
         case when r.buyer_id = auth.uid() or public._find_me_viewer_is_seller() then r.car_photo end,
         case when r.buyer_id = auth.uid() or r.replied then r.alert_whatsapp end
    from r;
$function$;
revoke all on function public.get_find_me_post(uuid) from public;
grant execute on function public.get_find_me_post(uuid) to anon, authenticated;

-- 5. Chat pin: same as live plus alert_whatsapp on the find_me row ---------------------------------
-- Everyone this row reaches is in the thread (chat_thread_role is not null): the buyer, or the
-- seller who answered. Both may see the number.
drop function if exists public.chat_thread_pin(uuid);
create or replace function public.chat_thread_pin(p_thread_id uuid)
 returns table(kind text, brand text, model text, variant text, condition text, body_type text, min_year integer,
               max_year integer, max_budget numeric, max_monthly numeric, pay_method text, buy_when text, trade_in boolean,
               state text, note text, post_status text, listing_id uuid, slug text, year integer, selling_price numeric,
               mileage integer, image text, listing_status text, alert_whatsapp text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select 'find_me', p.brand, p.model, p.variant, p.condition, p.body_type,
         p.min_year, p.max_year,
         p.max_budget, p.max_monthly, p.pay_method, p.buy_when, p.trade_in,
         p.state, p.note,
         case when p.status = 'open' and p.expires_at <= now() then 'expired' else p.status end,
         null::uuid, null::text, null::integer, null::numeric, null::integer, null::text, null::text,
         p.alert_whatsapp
    from public.chat_threads t
    join public.find_me_posts p on p.id = t.find_me_post_id
   where t.id = p_thread_id
     and public.chat_thread_role(t.id) is not null
  union all
  select 'listing', c.brand, c.model, c.variant, null, null,
         null, null,
         null, null, null, null, null,
         null, null, null,
         c.id, c.slug, c.year,
         case when c.hide_price and public.chat_thread_role(t.id) = 'buyer' then null else c.selling_price end,
         c.mileage,
         case when c.images is null then null else c.images[1] end,
         c.status,
         null::text
    from public.chat_threads t
    join public.car_listings c on c.id = t.listing_id
   where t.id = p_thread_id
     and t.find_me_post_id is null
     and public.chat_thread_role(t.id) is not null
   limit 1;
$function$;
revoke all on function public.chat_thread_pin(uuid) from public, anon;
grant execute on function public.chat_thread_pin(uuid) to authenticated;

-- Check after applying:
--   select oid::regprocedure from pg_proc where proname in ('create_find_me_post','get_find_me_post','chat_thread_pin'); -- one row each
--   select public._find_me_wa_norm('012-345 6789');  -- as postgres: 60123456789
--   get_advisors (security) shows nothing new.
