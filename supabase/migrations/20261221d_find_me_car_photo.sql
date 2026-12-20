-- FINDME-5 (owner, 2026-12-20): a buyer can add ONE photo of the used car they want to their
-- Find me request, in the form or later on their own request page. New cars keep the
-- catalogue photo, so the photo is for used requests only.
-- Owner's call (20 Dec, "Approved sellers only"): the photo shows to approved sellers and to
-- the buyer, never to visitors. The board is public and nobody checks uploads first.
--
-- APPLIED 2026-12-20 ~15:13 UTC (11:13 PM MYT) on the owner's go ("Good to go"), nobody live,
-- after the chat migrations 20261221c, 20261222a and 20261222c. Checked after: one row per
-- function, bucket public with a 3 MB limit, 3 own-folder policies, anon gets no car_photo.
--
-- What it adds:
--   storage bucket find-me-photos   public URL but random file names; the URL is only ever
--                                   handed out by the two read functions below, to a seller
--                                   or the owner. 3 MB, jpeg / png / webp. Nobody can list it.
--   find_me_posts.car_photo         the file's path in that bucket: '<buyer id>/<uuid>.<ext>'
--   create_find_me_post(... p_car_photo)   +1 argument, default null (old front end still works)
--   set_find_me_photo(post, path)   the buyer adds, swaps or removes (null) the photo later
--   list_find_me_posts / get_find_me_post  +car_photo, only to the owner or an approved seller
--
-- Read by: src/utils/findMePhoto.js (upload, URL), src/pages/findme/FindMeWizard.jsx (form),
-- src/pages/findme/FindMeRequest.jsx (own request), src/pages/findme/shared.jsx (photoFor).

begin;

-- 1. Storage ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('find-me-photos', 'find-me-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- A signed-in buyer writes, reads and deletes only inside their own folder (storage needs the
-- read rule to delete). Nobody can list anyone else's folder; a file opens to others only by
-- its exact (random) public URL, which only the read functions below hand out.
drop policy if exists find_me_photos_insert_own on storage.objects;
create policy find_me_photos_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'find-me-photos' and (storage.foldername(name))[1] = (auth.uid())::text);
drop policy if exists find_me_photos_select_own on storage.objects;
create policy find_me_photos_select_own on storage.objects for select to authenticated
  using (bucket_id = 'find-me-photos' and (storage.foldername(name))[1] = (auth.uid())::text);
drop policy if exists find_me_photos_delete_own on storage.objects;
create policy find_me_photos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'find-me-photos' and (storage.foldername(name))[1] = (auth.uid())::text);

-- 2. The column and the one path rule ------------------------------------------------
alter table public.find_me_posts add column if not exists car_photo text;

-- A path is ok only inside the caller's own folder, as one random file name.
create or replace function public._find_me_photo_ok(p_uid uuid, p_path text)
 returns boolean language sql immutable set search_path to 'public' as $function$
  select p_path is null
      or p_path ~ ('^' || p_uid::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$');
$function$;
revoke all on function public._find_me_photo_ok(uuid, text) from public, anon, authenticated;

-- 3. Posting: same as 20261221b plus p_car_photo ------------------------------------------
drop function if exists public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text);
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
  if (select count(*) from public.find_me_posts where buyer_id = v_uid and status = 'open' and expires_at > now()) >= 3 then raise exception 'too_many_open_posts'; end if;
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
end; $function$;
revoke all on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text, text) from public, anon;
grant execute on function public.create_find_me_post(text, text, integer, integer, numeric, text, text, boolean, boolean, text, text, numeric, text, text, boolean, text, text) to authenticated;

-- 4. Add, swap or remove the photo later (the buyer's own open used request) -----------------
create or replace function public.set_find_me_photo(p_id uuid, p_path text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_uid uuid := auth.uid(); v_path text := nullif(btrim(coalesce(p_path, '')), '');
begin
  if v_uid is null then raise exception 'sign_in_required'; end if;
  if not public._find_me_photo_ok(v_uid, v_path) then raise exception 'invalid_photo'; end if;
  update public.find_me_posts set car_photo = v_path
   where id = p_id and buyer_id = v_uid and status = 'open' and coalesce(condition, 'used') <> 'new';
  if not found then raise exception 'post_closed'; end if;
end; $function$;
revoke all on function public.set_find_me_photo(uuid, text) from public, anon;
grant execute on function public.set_find_me_photo(uuid, text) to authenticated;

-- 5. Board + post page: same as 20261221b plus car_photo, to the owner or an approved seller only --
drop function if exists public.list_find_me_posts(integer, integer);
create function public.list_find_me_posts(p_limit integer default 50, p_offset integer default 0)
 returns table(id uuid, brand text, model text, min_year integer, max_year integer, max_budget numeric, state text, note text,
               status text, reply_count integer, is_full boolean, created_at timestamptz, expires_at timestamptz,
               is_mine boolean, i_replied boolean, buyer_avatar text,
               condition text, variant text, max_monthly numeric, pay_method text, buy_when text, trade_in boolean, body_type text,
               car_photo text)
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
         p.condition, p.variant, p.max_monthly, p.pay_method, p.buy_when, p.trade_in, p.body_type,
         case when p.buyer_id = auth.uid() or public._find_me_viewer_is_seller() then p.car_photo end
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
               condition text, variant text, max_monthly numeric, pay_method text, buy_when text, trade_in boolean, body_type text,
               car_photo text)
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
         p.condition, p.variant, p.max_monthly, p.pay_method, p.buy_when, p.trade_in, p.body_type,
         case when p.buyer_id = auth.uid() or public._find_me_viewer_is_seller() then p.car_photo end
    from public.find_me_posts p
   where p.id = p_id and ((p.status = 'open' and p.expires_at > now()) or p.buyer_id = auth.uid());
$function$;
revoke all on function public.get_find_me_post(uuid) from public;
grant execute on function public.get_find_me_post(uuid) to anon, authenticated;

commit;

-- After applying, check (read-only):
--   select oid::regprocedure from pg_proc where proname in ('create_find_me_post','set_find_me_photo','list_find_me_posts','get_find_me_post');  -- one row each
--   select id, public, file_size_limit from storage.buckets where id = 'find-me-photos';
--   get_advisors (security): nothing new
