-- SELLER-POSTS (owner, 2026-12-29): a Drive seller's photo posts and highlights on their Profile-style page.
-- QUEUED, NOT APPLIED. Apply between 00:00 and 09:00 Malaysia time with nobody live (CLAUDE.md).
-- Adds one new table, one trigger and one read function. Changes nothing that already exists.
-- Photos live in car-images/<uid>/posts/..., which the live bucket policies already let the seller upload to
-- and delete from. No storage policy is added.

-- Every photo must be a file in the seller's own posts folder in our storage (never an outside address).
create or replace function public._seller_post_images_ok(p_images text[], p_seller uuid)
returns boolean
language sql immutable
set search_path to 'pg_catalog'
as $$
  select coalesce(
    array_ndims(p_images) = 1
    and cardinality(p_images) between 1 and 6
    and not exists (
      select 1 from unnest(p_images) u
      where u is null or length(u) > 500
        or u !~ ('^https://lemdkdizdlcirhbzqlos\.supabase\.co/storage/v1/object/public/car-images/'
                 || p_seller::text || '/posts/[A-Za-z0-9._-]+$')),
  false)
$$;

create table if not exists public.seller_posts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('post', 'highlight')),
  title text,
  caption text,
  images text[] not null,
  created_at timestamptz not null default now(),
  constraint seller_posts_images check (public._seller_post_images_ok(images, seller_id)),
  constraint seller_posts_shape check (
    (kind = 'post' and title is null)
    or (kind = 'highlight' and title is not null and length(btrim(title)) between 1 and 18
        and caption is null and cardinality(images) = 1)),
  constraint seller_posts_words check (
    (caption is null or length(caption) <= 200)
    and regexp_replace(coalesce(caption, '') || ' | ' || coalesce(title, ''), '[[:space:]().+-]', '', 'g') !~ '[0-9]{7,}')
);
create index if not exists seller_posts_seller_idx on public.seller_posts (seller_id, created_at desc);

-- Drive (full page) sellers only, 150 rows each at most, and the time is the database's.
create or replace function public.seller_post_stamp()
returns trigger
language plpgsql security definer
set search_path to 'pg_catalog', 'public'
as $$
begin
  new.created_at := clock_timestamp();
  if not exists (select 1 from public.profiles p where p.id = new.seller_id and p.role = 'salesman')
     or not public.salesman_has_full_page(new.seller_id) then
    raise exception 'not_premium' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtext('seller_posts:' || new.seller_id::text));
  if (select count(*) from public.seller_posts s where s.seller_id = new.seller_id) >= 150 then
    raise exception 'post_cap' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.seller_post_stamp() from public, anon, authenticated;

drop trigger if exists trg_seller_post_stamp on public.seller_posts;
create trigger trg_seller_post_stamp
  before insert on public.seller_posts
  for each row execute function public.seller_post_stamp();

alter table public.seller_posts enable row level security;
revoke all on public.seller_posts from public, anon, authenticated;
grant select, insert, delete on public.seller_posts to authenticated;

-- A seller sees, adds and removes their own rows. A superadmin can also see and remove any (bad uploads).
drop policy if exists seller_posts_select on public.seller_posts;
create policy seller_posts_select on public.seller_posts
  for select to authenticated using (seller_id = auth.uid() or public.is_superadmin());
drop policy if exists seller_posts_insert on public.seller_posts;
create policy seller_posts_insert on public.seller_posts
  for insert to authenticated with check (
    seller_id = auth.uid() and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false));
drop policy if exists seller_posts_delete on public.seller_posts;
create policy seller_posts_delete on public.seller_posts
  for delete to authenticated using (seller_id = auth.uid() or public.is_superadmin());

-- Visitors read through this, by slug: active Drive sellers only.
create or replace function public.get_agent_posts(p_slug text)
returns table (id uuid, kind text, title text, caption text, images text[], created_at timestamptz)
language sql stable security definer
set search_path to 'pg_catalog', 'public'
as $$
  select s.id, s.kind, s.title, s.caption, s.images, s.created_at
  from public.profiles p
  join public.seller_posts s on s.seller_id = p.id
  where p.slug = p_slug
    and p.role = 'salesman'
    and (p.is_active = true or p.approval_status = 'pending')
    and p.suspended_at is null
    and coalesce(p.account_status, 'active') <> 'deleted'
    and p.deleted_at is null
    and public.salesman_has_full_page(p.id)
  order by s.created_at desc
  limit 150
$$;
revoke all on function public.get_agent_posts(text) from public;
grant execute on function public.get_agent_posts(text) to anon, authenticated;
revoke all on function public._seller_post_images_ok(text[], uuid) from public, anon;
grant execute on function public._seller_post_images_ok(text[], uuid) to authenticated;
