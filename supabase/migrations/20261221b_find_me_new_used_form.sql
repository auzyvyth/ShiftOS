-- FINDME-3 (owner, 2026-12-20: "Build it"): the Find me form asks new or used, cash or
-- monthly budget, cash or loan, and when. New-car posts go to that brand's new-car
-- advisors, used posts to sellers holding used / recon stock of that brand.
--
-- WRITTEN, NOT APPLIED. Needs 20261221a_find_me_alerts_privacy.sql applied FIRST (same
-- night is fine). 00:00-09:00 MYT, nobody live, on the owner's go.
--
-- Every new argument has a default, so the 20261221a front end (which sends 9 named
-- arguments) keeps working against this function. Old posts have condition null and
-- keep the old rule (any matching seller).
--
-- Read by: src/pages/FindMePage.jsx (form + cards), src/components/findme/FindMeMatchesCard.jsx,
-- src/utils/findMe.js (labels). Alert text is built here, in find_me_alert_sellers().

begin;

-- 1. The new answers ---------------------------------------------------------
alter table public.find_me_posts
  add column if not exists condition   text check (condition in ('new', 'used')),
  add column if not exists variant     text check (length(variant) <= 80),
  add column if not exists max_monthly numeric check (max_monthly between 100 and 20000),
  add column if not exists pay_method  text check (pay_method in ('cash', 'loan')),
  add column if not exists buy_when    text check (buy_when in ('this_month', '3_months', 'looking')),
  add column if not exists trade_in    boolean,
  add column if not exists body_type   text check (body_type in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Coupe', 'Pickup'));

-- 2. The one matching rule, now by condition ------------------------------------
--   new  -> new-car advisor of that brand, or a seller with a NEW car of that brand on sale
--   used -> a seller with a used / recon car of that brand on sale
--   null -> either (posts made before this form)
drop function if exists public._find_me_seller_matches(uuid, text);
create or replace function public._find_me_seller_matches(p_seller uuid, p_brand text, p_condition text)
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
       and coalesce(s.account_status, 'active') = 'active' and s.deleted_at is null
       and (
         (coalesce(p_condition, 'new') = 'new' and s.role = 'salesman'
            and lower(btrim(coalesce(s.new_car_brand, ''))) = lower(btrim(coalesce(p_brand, ''))))
         or exists (select 1 from public.car_listings c
                     where c.dealer_id = s.id and c.status = 'available'
                       and lower(btrim(coalesce(c.brand, ''))) = lower(btrim(coalesce(p_brand, '')))
                       and (p_condition is null
                            or (p_condition = 'new'  and c.condition = 'new')
                            or (p_condition = 'used' and coalesce(c.condition, 'used') <> 'new')))
       )
  );
$function$;
revoke all on function public._find_me_seller_matches(uuid, text, text) from public, anon, authenticated;

create or replace function public._find_me_post_label(p public.find_me_posts)
 returns text
 language sql
 immutable
 set search_path to 'public'
as $function$
  select case p.condition when 'new' then 'new ' when 'used' then 'used ' else '' end
      || coalesce(nullif(concat_ws(' ', p.brand, p.model, p.variant), ''), 'car')
      || case
           when p.condition = 'new' then ''
           when p.min_year is not null and p.max_year is not null and p.min_year <> p.max_year then ' (' || p.min_year || '-' || p.max_year || ')'
           when p.min_year is not null and p.max_year is not null then ' (' || p.min_year || ')'
           when p.min_year is not null then ' (' || p.min_year || ' or newer)'
           when p.max_year is not null then ' (' || p.max_year || ' or older)'
           else '' end
      || case when p.model is null and p.body_type is not null then ' ' || p.body_type else '' end;
$function$;
revoke all on function public._find_me_post_label(public.find_me_posts) from public, anon, authenticated;

-- 3. The alert tells the seller who to call first --------------------------------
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
       and public._find_me_seller_matches(s.id, new.brand, new.condition)
     order by (new.state is not null and lower(coalesce(s.state, '')) = lower(new.state)) desc, s.created_at
     limit 30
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
revoke all on function public.find_me_alert_sellers() from public, anon, authenticated;

-- 4. Dashboard card: "this month" buyers first, then near you, then newest -----------
drop function if exists public.find_me_my_matches();
create function public.find_me_my_matches()
 returns table(id uuid, brand text, model text, variant text, condition text, body_type text,
               min_year integer, max_year integer, max_budget numeric, max_monthly numeric,
               pay_method text, buy_when text, trade_in boolean,
               state text, reply_count integer, created_at timestamptz, same_state boolean, i_replied boolean)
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
     and public._find_me_seller_matches(auth.uid(), p.brand, p.condition)
   order by (p.buy_when = 'this_month') desc nulls last, 17 desc, p.created_at desc
   limit 5;
$function$;
revoke all on function public.find_me_my_matches() from public, anon;
grant execute on function public.find_me_my_matches() to authenticated;

-- 5. Posting -------------------------------------------------------------------
drop function if exists public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean);
create or replace function public.create_find_me_post(p_brand text, p_model text default null::text,
  p_min_year integer default null::integer, p_max_year integer default null::integer,
  p_max_budget numeric default null::numeric, p_state text default null::text, p_note text default null::text,
  p_contact_consent boolean default false, p_show_photo boolean default false,
  p_condition text default null::text, p_variant text default null::text, p_max_monthly numeric default null::numeric,
  p_pay_method text default null::text, p_buy_when text default null::text, p_trade_in boolean default null::boolean,
  p_body_type text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid(); v_anon boolean; v_role text;
  v_brand text := nullif(btrim(coalesce(p_brand, '')), ''); v_model text;
  v_cond text := nullif(btrim(coalesce(p_condition, '')), '');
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
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and status = 'open' and expires_at > now()) >= 3 then raise exception 'too_many_open_posts'; end if;
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and created_at > now() - interval '24 hours') >= 5 then raise exception 'rate_limited'; end if;
  v_model := (public.normalize_car_model_parts(v_brand, nullif(btrim(coalesce(p_model, '')), ''), null)).model;
  insert into public.find_me_posts (buyer_id, brand, model, min_year, max_year, max_budget, state, note, contact_consent_at, show_photo,
                                    condition, variant, max_monthly, pay_method, buy_when, trade_in, body_type)
  values (v_uid, v_brand, v_model,
          case when v_cond = 'new' then null else p_min_year end,   -- a new car has no year range
          case when v_cond = 'new' then null else p_max_year end,
          case when p_max_monthly is not null then null else p_max_budget end,  -- one budget, cash OR monthly
          nullif(btrim(coalesce(p_state, '')), ''),
          nullif(btrim(public.redact_for_ai(btrim(coalesce(p_note, '')))), ''),
          now(), coalesce(p_show_photo, false),
          v_cond, case when v_cond = 'new' then nullif(btrim(coalesce(p_variant, '')), '') end,
          p_max_monthly, p_pay_method, p_buy_when, p_trade_in,
          case when nullif(btrim(coalesce(p_model, '')), '') is null then p_body_type end)
  returning id into v_id;
  return v_id;
end; $function$;
revoke all on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text) from public, anon;
grant execute on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text) to authenticated;

-- 6. Board + post page carry the new answers ---------------------------------------
drop function if exists public.list_find_me_posts(integer, integer);
create function public.list_find_me_posts(p_limit integer default 50, p_offset integer default 0)
 returns table(id uuid, brand text, model text, min_year integer, max_year integer, max_budget numeric, state text, note text,
               status text, reply_count integer, is_full boolean, created_at timestamptz, expires_at timestamptz,
               is_mine boolean, i_replied boolean, buyer_avatar text,
               condition text, variant text, max_monthly numeric, pay_method text, buy_when text, trade_in boolean, body_type text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select p.id, p.brand, p.model, p.min_year, p.max_year, p.max_budget, p.state, p.note, p.status, p.reply_count, p.reply_count >= 5,
         p.created_at, p.expires_at, coalesce(p.buyer_id = auth.uid(), false),
         exists (select 1 from public.chat_threads t where t.find_me_post_id = p.id
                    and (t.salesman_id = auth.uid() or (t.salesman_id is null and t.dealer_id = public.get_my_dealer_id()))),
         case when p.show_photo and (p.buyer_id = auth.uid() or public._find_me_viewer_is_seller())
              then (select nullif(trim(b.avatar_url), '') from public.profiles b where b.id = p.buyer_id) end,
         p.condition, p.variant, p.max_monthly, p.pay_method, p.buy_when, p.trade_in, p.body_type
    from public.find_me_posts p where p.status = 'open' and p.expires_at > now()
   order by p.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
$function$;
revoke all on function public.list_find_me_posts(integer, integer) from public;
grant execute on function public.list_find_me_posts(integer, integer) to anon, authenticated;

drop function if exists public.get_find_me_post(uuid);
create function public.get_find_me_post(p_id uuid)
 returns table(id uuid, brand text, model text, min_year integer, max_year integer, max_budget numeric, state text, note text,
               status text, reply_count integer, is_full boolean, created_at timestamptz, expires_at timestamptz,
               is_mine boolean, i_replied boolean, buyer_avatar text,
               condition text, variant text, max_monthly numeric, pay_method text, buy_when text, trade_in boolean, body_type text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select p.id, p.brand, p.model, p.min_year, p.max_year, p.max_budget, p.state, p.note,
         case when p.status = 'open' and p.expires_at <= now() then 'expired' else p.status end,
         p.reply_count, p.reply_count >= 5, p.created_at, p.expires_at, coalesce(p.buyer_id = auth.uid(), false),
         exists (select 1 from public.chat_threads t where t.find_me_post_id = p.id
                    and (t.salesman_id = auth.uid() or (t.salesman_id is null and t.dealer_id = public.get_my_dealer_id()))),
         case when p.show_photo and (p.buyer_id = auth.uid() or public._find_me_viewer_is_seller())
              then (select nullif(trim(b.avatar_url), '') from public.profiles b where b.id = p.buyer_id) end,
         p.condition, p.variant, p.max_monthly, p.pay_method, p.buy_when, p.trade_in, p.body_type
    from public.find_me_posts p
   where p.id = p_id and ((p.status = 'open' and p.expires_at > now()) or p.buyer_id = auth.uid());
$function$;
revoke all on function public.get_find_me_post(uuid) from public;
grant execute on function public.get_find_me_post(uuid) to anon, authenticated;

commit;

-- After applying, check (read-only):
--   select oid::regprocedure from pg_proc where proname in ('create_find_me_post','_find_me_seller_matches','find_me_my_matches');  -- one row each
--   get_advisors (security): nothing new
