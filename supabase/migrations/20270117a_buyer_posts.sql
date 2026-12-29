-- BUYER-POSTS (owner, 2026-12-29): a buyer's photo posts and highlights, shown on a public page (/u/<handle>).
-- QUEUED, NOT APPLIED. Apply between 00:00 and 09:00 Malaysia time with nobody live (CLAUDE.md).
-- Adds three tables, their functions and one storage read policy. Changes nothing that already exists.
-- Photos live in car-images/<uid>/posts/..., which the live bucket policies already let the user upload to and
-- delete from. A buyer's page is public only while it has at least one post.

create or replace function public._buyer_post_images_ok(p_images text[], p_user uuid)
returns boolean language sql immutable set search_path to 'pg_catalog'
as $$
  select coalesce(
    array_ndims(p_images) = 1
    and cardinality(p_images) between 1 and 6
    and not exists (
      select 1 from unnest(p_images) u
      where u is null or length(u) > 500
        or u !~ ('^https://lemdkdizdlcirhbzqlos\.supabase\.co/storage/v1/object/public/car-images/'
                 || p_user::text || '/posts/[A-Za-z0-9._-]+$')),
  false)
$$;

create table if not exists public.buyer_pages (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  handle text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  display_name text not null,
  created_at timestamptz not null default now(),
  constraint buyer_pages_handle check (handle ~ '^[a-z0-9]{12}$'),
  constraint buyer_pages_name check (
    length(btrim(display_name)) between 1 and 30
    and regexp_replace(display_name, '[[:space:]().+-]', '', 'g') !~ '[0-9]{7,}')
);

create table if not exists public.buyer_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.buyer_pages(user_id) on delete cascade,
  kind text not null check (kind in ('post', 'highlight')),
  title text,
  caption text,
  images text[] not null,
  created_at timestamptz not null default now(),
  constraint buyer_posts_images check (public._buyer_post_images_ok(images, user_id)),
  constraint buyer_posts_shape check (
    (kind = 'post' and title is null)
    or (kind = 'highlight' and title is not null and length(btrim(title)) between 1 and 18
        and caption is null and cardinality(images) = 1)),
  constraint buyer_posts_words check (
    (caption is null or length(caption) <= 200)
    and regexp_replace(coalesce(caption, '') || ' | ' || coalesce(title, ''), '[[:space:]().+-]', '', 'g') !~ '[0-9]{7,}')
);
create index if not exists buyer_posts_user_idx on public.buyer_posts (user_id, created_at desc);

create table if not exists public.buyer_post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.buyer_posts(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('offensive', 'scam_suspicious', 'my_photo', 'other')),
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (post_id, reporter_id)
);

-- Only an active buyer account may have a page or post. 60 rows each at most, 30 a day.
create or replace function public._buyer_can_post(p_user uuid)
returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and p.role = 'buyer' and p.suspended_at is null
      and p.deleted_at is null and coalesce(p.account_status, 'active') <> 'deleted')
$$;
revoke all on function public._buyer_can_post(uuid) from public, anon, authenticated;

create or replace function public.buyer_page_stamp()
returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
begin
  if not public._buyer_can_post(new.user_id) then
    raise exception 'not_buyer' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.buyer_page_stamp() from public, anon, authenticated;
drop trigger if exists trg_buyer_page_stamp on public.buyer_pages;
create trigger trg_buyer_page_stamp before insert on public.buyer_pages
  for each row execute function public.buyer_page_stamp();

create or replace function public.buyer_post_stamp()
returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
begin
  new.created_at := clock_timestamp();
  if not public._buyer_can_post(new.user_id) then
    raise exception 'not_buyer' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtext('buyer_posts:' || new.user_id::text));
  if (select count(*) from public.buyer_posts b where b.user_id = new.user_id) >= 60 then
    raise exception 'post_cap' using errcode = '23514';
  end if;
  if (select count(*) from public.buyer_posts b
      where b.user_id = new.user_id and b.created_at > now() - interval '24 hours') >= 30 then
    raise exception 'day_cap' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.buyer_post_stamp() from public, anon, authenticated;
drop trigger if exists trg_buyer_post_stamp on public.buyer_posts;
create trigger trg_buyer_post_stamp before insert on public.buyer_posts
  for each row execute function public.buyer_post_stamp();

alter table public.buyer_pages enable row level security;
alter table public.buyer_posts enable row level security;
alter table public.buyer_post_reports enable row level security;
revoke all on public.buyer_pages from public, anon, authenticated;
revoke all on public.buyer_posts from public, anon, authenticated;
revoke all on public.buyer_post_reports from public, anon, authenticated; -- functions only
grant select on public.buyer_pages to authenticated;
grant insert (user_id, display_name), update (display_name) on public.buyer_pages to authenticated;
grant select, delete on public.buyer_posts to authenticated;
grant insert (user_id, kind, title, caption, images) on public.buyer_posts to authenticated;

drop policy if exists buyer_pages_select on public.buyer_pages;
create policy buyer_pages_select on public.buyer_pages
  for select to authenticated using (user_id = auth.uid() or public.is_superadmin());
drop policy if exists buyer_pages_insert on public.buyer_pages;
create policy buyer_pages_insert on public.buyer_pages
  for insert to authenticated with check (
    user_id = auth.uid() and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false));
drop policy if exists buyer_pages_update on public.buyer_pages;
create policy buyer_pages_update on public.buyer_pages
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists buyer_posts_select on public.buyer_posts;
create policy buyer_posts_select on public.buyer_posts
  for select to authenticated using (user_id = auth.uid() or public.is_superadmin());
drop policy if exists buyer_posts_insert on public.buyer_posts;
create policy buyer_posts_insert on public.buyer_posts
  for insert to authenticated with check (
    user_id = auth.uid() and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false));
drop policy if exists buyer_posts_delete on public.buyer_posts;
create policy buyer_posts_delete on public.buyer_posts
  for delete to authenticated using (user_id = auth.uid() or public.is_superadmin());

-- The console can remove a bad upload's file too (storage needs read + delete to remove).
drop policy if exists car_images_superadmin_read_posts on storage.objects;
create policy car_images_superadmin_read_posts on storage.objects
  for select to authenticated using (
    bucket_id = 'car-images' and public.is_superadmin() and (storage.foldername(name))[2] = 'posts');

-- The public page: chosen name, profile photo and posts. Never email or phone. Null when there is nothing to show.
create or replace function public.get_buyer_page(p_handle text)
returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select jsonb_build_object(
    'handle', b.handle, 'name', b.display_name, 'avatar', p.avatar_url,
    'posts', (select jsonb_agg(jsonb_build_object(
                'id', s.id, 'kind', s.kind, 'title', s.title, 'caption', s.caption,
                'images', s.images, 'created_at', s.created_at) order by s.created_at desc)
              from public.buyer_posts s where s.user_id = b.user_id))
  from public.buyer_pages b
  join public.profiles p on p.id = b.user_id
  where b.handle = p_handle
    and p.role = 'buyer' and p.suspended_at is null and p.deleted_at is null
    and coalesce(p.account_status, 'active') <> 'deleted'
    and exists (select 1 from public.buyer_posts s where s.user_id = b.user_id)
$$;
revoke all on function public.get_buyer_page(text) from public;
grant execute on function public.get_buyer_page(text) to anon, authenticated;

-- Report a post: signed in, 3 a day, once per post. Nothing is hidden automatically; the owner decides.
create or replace function public.report_buyer_post(p_post_id uuid, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
begin
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not_signed_in';
  end if;
  select s.user_id into v_owner from public.buyer_posts s where s.id = p_post_id;
  if v_owner is null then raise exception 'post_not_found'; end if;
  if v_owner = v_uid then raise exception 'own_post'; end if;
  perform pg_advisory_xact_lock(hashtext('buyer_report:' || v_uid::text));
  if (select count(*) from public.buyer_post_reports r
      where r.reporter_id = v_uid and r.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'rate_limited';
  end if;
  begin
    insert into public.buyer_post_reports (post_id, reporter_id, reason, note)
    values (p_post_id, v_uid, p_reason, nullif(btrim(p_note), ''));
  exception when unique_violation then raise exception 'already_reported';
  end;
  begin
    perform public.notify_ops('buyer_post_report:' || p_post_id::text,
      'A buyer post was reported (' || p_reason || '). Open Console > Reports.');
  exception when others then null; -- the report is saved either way
  end;
end $$;
revoke all on function public.report_buyer_post(uuid, text, text) from public, anon;
grant execute on function public.report_buyer_post(uuid, text, text) to authenticated;

create or replace function public.admin_list_buyer_post_reports()
returns table (post_id uuid, reason text, note text, reported_at timestamptz, handle text, display_name text,
               caption text, title text, images text[], owner_id uuid)
language plpgsql stable security definer set search_path to 'pg_catalog', 'public'
as $$
begin
  if not public.is_superadmin() then raise exception 'not_allowed'; end if;
  return query
    select s.id, r.reason, r.note, r.created_at, b.handle, b.display_name, s.caption, s.title, s.images, s.user_id
    from public.buyer_post_reports r
    join public.buyer_posts s on s.id = r.post_id
    join public.buyer_pages b on b.user_id = s.user_id
    order by r.created_at desc
    limit 200;
end $$;
revoke all on function public.admin_list_buyer_post_reports() from public, anon;
grant execute on function public.admin_list_buyer_post_reports() to authenticated;

-- "Keep the post": clears its reports.
create or replace function public.admin_dismiss_buyer_post_reports(p_post_id uuid)
returns void language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
begin
  if not public.is_superadmin() then raise exception 'not_allowed'; end if;
  delete from public.buyer_post_reports where post_id = p_post_id;
end $$;
revoke all on function public.admin_dismiss_buyer_post_reports(uuid) from public, anon;
grant execute on function public.admin_dismiss_buyer_post_reports(uuid) to authenticated;

revoke all on function public._buyer_post_images_ok(text[], uuid) from public, anon;
grant execute on function public._buyer_post_images_ok(text[], uuid) to authenticated;
