-- FINDME-2 (owner, 2026-12-20): Find me posts reach the right sellers, buyers agree to
-- what a seller sees, and both sides see a face.
--
-- WRITTEN, NOT APPLIED. Run in the 00:00-09:00 MYT window, nobody live, on the owner's go.
-- One migration = one API freeze.
--
-- Why: the only real Find me post (10 Dec) waited 10 days with no reply, because nothing
-- told a seller it existed. And the post form said "your name reaches a seller only when
-- you reply", while chat_after_message also copies the buyer's phone + email into that
-- seller's Leads on the reply. Both are fixed here.
--
-- What it adds (all read by src/pages/FindMePage.jsx and src/components/findme/FindMeMatchesCard.jsx):
--   find_me_posts.contact_consent_at   when the buyer ticked "share my number and email with a
--                                      seller I reply to" (required to post)
--   find_me_posts.show_photo           buyer opted in to showing their profile photo to sellers
--                                      (off by default; never shown to the public / anon)
--   _find_me_seller_matches(seller, brand)  THE ONE matching rule (alerts + dashboard card)
--   find_me_alert_sellers() trigger    AFTER INSERT: one bell row per matching seller (up to 30,
--                                      same state first). The bell row's existing push trigger
--                                      sends the phone alert; nothing calls send-push directly.
--   find_me_my_matches()               open posts a signed-in seller matches (dashboard card)
--   get_find_me_replies(post)          the buyer's own post: who answered, photo, name, rating
--   create_find_me_post(...)           +p_contact_consent (required) +p_show_photo; old 7-arg
--                                      version DROPPED in this file (no overload left behind)
--   list_find_me_posts / get_find_me_post  +buyer_avatar, only to an approved seller and only
--                                      when the buyer opted in (DROP + CREATE: return type grew)

begin;

-- 1. Columns ---------------------------------------------------------------
alter table public.find_me_posts
  add column if not exists contact_consent_at timestamptz,
  add column if not exists show_photo boolean not null default false;

-- 2. The one matching rule ---------------------------------------------------
-- A seller matches a post's brand when they are an approved, active seller and either
--   (a) they are a new-car advisor of that brand (profiles.new_car_brand), or
--   (b) they hold an available car of that brand (car_listings.dealer_id = their account).
-- Linked salesmen under a dealer are reached through the dealer account (b).
create or replace function public._find_me_seller_matches(p_seller uuid, p_brand text)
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
         (s.role = 'salesman' and lower(btrim(coalesce(s.new_car_brand, ''))) = lower(btrim(coalesce(p_brand, ''))))
         or exists (select 1 from public.car_listings c
                     where c.dealer_id = s.id and c.status = 'available'
                       and lower(btrim(coalesce(c.brand, ''))) = lower(btrim(coalesce(p_brand, ''))))
       )
  );
$function$;
revoke all on function public._find_me_seller_matches(uuid, text) from public, anon, authenticated;

-- Short, English like every other bell row title (salesman_notifications are English today).
create or replace function public._find_me_post_label(p public.find_me_posts)
 returns text
 language sql
 immutable
 set search_path to 'public'
as $function$
  select concat_ws(' ', p.brand, p.model)
      || case
           when p.min_year is not null and p.max_year is not null and p.min_year <> p.max_year then ' (' || p.min_year || '-' || p.max_year || ')'
           when p.min_year is not null and p.max_year is not null then ' (' || p.min_year || ')'
           when p.min_year is not null then ' (' || p.min_year || ' or newer)'
           when p.max_year is not null then ' (' || p.max_year || ' or older)'
           else '' end;
$function$;
revoke all on function public._find_me_post_label(public.find_me_posts) from public, anon, authenticated;

-- 3. Alert matching sellers when a post goes up -------------------------------
-- Inserting a salesman_notifications / dealer_notifications row is the whole alert:
-- trg_push_on_salesman_notification / trg_push_on_dealer_notification already push it
-- (CLAUDE.md "Web push"). The push opens the seller's home, where FindMeMatchesCard sits
-- on top of the dashboard; the bell row opens /find-me/<id> (openNotif, type find_me_post).
-- Never blocks the post: any failure is a warning.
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
  v_body := coalesce(new.state, 'Anywhere in Malaysia')
         || case when new.max_budget is not null
                 then ' · up to RM' || to_char(new.max_budget, 'FM999,999,999') else '' end
         || ' · first 5 sellers can answer';
  for r in
    select s.id, s.role
      from public.profiles s
     where s.id <> new.buyer_id
       and public._find_me_seller_matches(s.id, new.brand)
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

drop trigger if exists trg_find_me_alert_sellers on public.find_me_posts;
create trigger trg_find_me_alert_sellers after insert on public.find_me_posts
  for each row execute function public.find_me_alert_sellers();

-- 4. Dashboard card: open posts this seller matches ------------------------------
create or replace function public.find_me_my_matches()
 returns table(id uuid, brand text, model text, min_year integer, max_year integer, max_budget numeric,
               state text, reply_count integer, created_at timestamptz, same_state boolean, i_replied boolean)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select p.id, p.brand, p.model, p.min_year, p.max_year, p.max_budget, p.state, p.reply_count, p.created_at,
         (p.state is not null and lower(coalesce(me.state, '')) = lower(p.state)),
         exists (select 1 from public.chat_threads t where t.find_me_post_id = p.id
                    and (t.salesman_id = auth.uid() or (t.salesman_id is null and t.dealer_id = public.get_my_dealer_id())))
    from public.find_me_posts p
    join public.profiles me on me.id = auth.uid()
   where auth.uid() is not null
     and p.status = 'open' and p.expires_at > now() and p.reply_count < 5
     and p.buyer_id <> auth.uid()
     and public._find_me_seller_matches(auth.uid(), p.brand)
   order by 10 desc, p.created_at desc
   limit 5;
$function$;
revoke all on function public.find_me_my_matches() from public, anon;
grant execute on function public.find_me_my_matches() to authenticated;

-- 5. The buyer's own post: who answered ------------------------------------------------
-- Seller photo, name and rating always show to the buyer (they are public on /s/:slug anyway).
-- Rating = visible reviews of that seller, the same rows the agent page counts.
create or replace function public.get_find_me_replies(p_post_id uuid)
 returns table(thread_id uuid, seller_name text, seller_avatar text, seller_slug text,
               review_count integer, review_avg numeric, created_at timestamptz,
               last_message_at timestamptz, buyer_unread integer)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select t.id,
         coalesce(nullif(trim(s.full_name), ''), nullif(trim(s.dealership), ''), nullif(trim(s.site_name), ''), 'Seller'),
         coalesce(nullif(trim(s.avatar_url), ''), nullif(trim(s.logo_url), ''), nullif(trim(s.site_logo_url), '')),
         s.slug,
         coalesce(rv.n, 0)::int, rv.avg_rating,
         t.created_at, t.last_message_at, coalesce(t.buyer_unread, 0)
    from public.chat_threads t
    join public.find_me_posts p on p.id = t.find_me_post_id
    left join public.profiles s on s.id = coalesce(t.salesman_id, t.dealer_id)
    left join lateral (
      select count(*) n, round(avg(r.rating)::numeric, 1) avg_rating
        from public.reviews r where r.dealer_id = s.id and r.status = 'visible'
    ) rv on true
   where auth.uid() is not null and p.id = p_post_id and p.buyer_id = auth.uid() and t.buyer_id = auth.uid()
   order by t.created_at;
$function$;
revoke all on function public.get_find_me_replies(uuid) from public, anon;
grant execute on function public.get_find_me_replies(uuid) to authenticated;

-- 6. Posting needs the buyer's agreement --------------------------------------------
drop function if exists public.create_find_me_post(text, text, integer, integer, numeric, text, text);
create or replace function public.create_find_me_post(p_brand text, p_model text default null::text,
  p_min_year integer default null::integer, p_max_year integer default null::integer,
  p_max_budget numeric default null::numeric, p_state text default null::text, p_note text default null::text,
  p_contact_consent boolean default false, p_show_photo boolean default false)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid(); v_anon boolean; v_role text;
  v_brand text := nullif(btrim(coalesce(p_brand, '')), ''); v_model text;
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
  if length(coalesce(p_model, '')) > 60 then raise exception 'invalid_model'; end if;
  if (p_min_year is not null and (p_min_year < 1980 or p_min_year > v_year))
     or (p_max_year is not null and (p_max_year < 1980 or p_max_year > v_year)) then raise exception 'invalid_year'; end if;
  if p_max_budget is not null and (p_max_budget < 1000 or p_max_budget > 10000000) then raise exception 'invalid_budget'; end if;
  if length(coalesce(p_note, '')) > 280 then raise exception 'note_too_long'; end if;
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and status = 'open' and expires_at > now()) >= 3 then raise exception 'too_many_open_posts'; end if;
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and created_at > now() - interval '24 hours') >= 5 then raise exception 'rate_limited'; end if;
  v_model := (public.normalize_car_model_parts(v_brand, nullif(btrim(coalesce(p_model, '')), ''), null)).model;
  insert into public.find_me_posts (buyer_id, brand, model, min_year, max_year, max_budget, state, note, contact_consent_at, show_photo)
  values (v_uid, v_brand, v_model, p_min_year, p_max_year, p_max_budget,
          nullif(btrim(coalesce(p_state, '')), ''),
          nullif(btrim(public.redact_for_ai(btrim(coalesce(p_note, '')))), ''),
          now(), coalesce(p_show_photo, false))
  returning id into v_id;
  return v_id;
end; $function$;
revoke all on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean) from public, anon;
grant execute on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean) to authenticated;

-- 7. Board + post page: the buyer's photo, to approved sellers only, when opted in ---------
-- The board is public (anon can call both), so the photo is gated on WHO asks, not on the page.
create or replace function public._find_me_viewer_is_seller()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (select 1 from public.profiles s
                  where s.id = auth.uid() and s.role in ('salesman', 'dealer', 'owner')
                    and s.approval_status = 'approved' and s.is_active is true
                    and coalesce(s.account_status, 'active') = 'active');
$function$;
revoke all on function public._find_me_viewer_is_seller() from public, anon, authenticated;

drop function if exists public.list_find_me_posts(integer, integer);
create function public.list_find_me_posts(p_limit integer default 50, p_offset integer default 0)
 returns table(id uuid, brand text, model text, min_year integer, max_year integer, max_budget numeric, state text, note text,
               status text, reply_count integer, is_full boolean, created_at timestamptz, expires_at timestamptz,
               is_mine boolean, i_replied boolean, buyer_avatar text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select p.id, p.brand, p.model, p.min_year, p.max_year, p.max_budget, p.state, p.note, p.status, p.reply_count, p.reply_count >= 5,
         p.created_at, p.expires_at, coalesce(p.buyer_id = auth.uid(), false),
         exists (select 1 from public.chat_threads t where t.find_me_post_id = p.id
                    and (t.salesman_id = auth.uid() or (t.salesman_id is null and t.dealer_id = public.get_my_dealer_id()))),
         case when p.show_photo and (p.buyer_id = auth.uid() or public._find_me_viewer_is_seller())
              then (select nullif(trim(b.avatar_url), '') from public.profiles b where b.id = p.buyer_id) end
    from public.find_me_posts p where p.status = 'open' and p.expires_at > now()
   order by p.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
$function$;
revoke all on function public.list_find_me_posts(integer, integer) from public;
grant execute on function public.list_find_me_posts(integer, integer) to anon, authenticated;

drop function if exists public.get_find_me_post(uuid);
create function public.get_find_me_post(p_id uuid)
 returns table(id uuid, brand text, model text, min_year integer, max_year integer, max_budget numeric, state text, note text,
               status text, reply_count integer, is_full boolean, created_at timestamptz, expires_at timestamptz,
               is_mine boolean, i_replied boolean, buyer_avatar text)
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
              then (select nullif(trim(b.avatar_url), '') from public.profiles b where b.id = p.buyer_id) end
    from public.find_me_posts p
   where p.id = p_id and ((p.status = 'open' and p.expires_at > now()) or p.buyer_id = auth.uid());
$function$;
revoke all on function public.get_find_me_post(uuid) from public;
grant execute on function public.get_find_me_post(uuid) to anon, authenticated;

commit;

-- After applying, check (read-only):
--   select oid::regprocedure from pg_proc where proname in ('create_find_me_post','list_find_me_posts','get_find_me_post');  -- one row each
--   select has_function_privilege('anon', 'public.find_me_my_matches()', 'execute');        -- false
--   select has_function_privilege('anon', 'public._find_me_seller_matches(uuid,text)', 'execute');  -- false
--   get_advisors (security): nothing new
