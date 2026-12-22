-- POST-DESIGN (2026-12-23): each seller's saved post design, used for every post
-- (by hand and automatic) until they change it. Owner: "edit once, then post a lot more".
--
-- What it adds:
--   1. Two columns on seller_autopost_settings (20261228a):
--        feed_design   the look of a normal post   (asal | galeri | spesifikasi | harga | pameran | pandu | showroom)
--        story_design  the look of a Story         (asal | galeri | spesifikasi | harga | pameran | pandu | story | card)
--      'asal' = the original look (api/_cards/post.js), so nothing changes for anyone until they pick.
--   2. set_seller_post_design(p_feed, p_story): the one write path. Caller = auth.uid().
-- Who reads it: supabase/functions/zernio-seller (publish.ts slidesFor), src/components/autopost/PostDesignCard.jsx.
-- Safe to run twice. Rollback at the bottom.
begin;

alter table public.seller_autopost_settings
  add column if not exists feed_design  text not null default 'asal',
  add column if not exists story_design text not null default 'asal';

alter table public.seller_autopost_settings drop constraint if exists seller_autopost_feed_design_ok;
alter table public.seller_autopost_settings add constraint seller_autopost_feed_design_ok
  check (feed_design in ('asal','galeri','spesifikasi','harga','pameran','pandu','showroom'));
alter table public.seller_autopost_settings drop constraint if exists seller_autopost_story_design_ok;
alter table public.seller_autopost_settings add constraint seller_autopost_story_design_ok
  check (story_design in ('asal','galeri','spesifikasi','harga','pameran','pandu','story','card'));

create or replace function public.set_seller_post_design(p_feed text, p_story text)
returns public.seller_autopost_settings
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  me uuid := auth.uid();
  r  public.seller_autopost_settings;
  f  text := coalesce(nullif(p_feed, ''), 'asal');
  s  text := coalesce(nullif(p_story, ''), 'asal');
begin
  if me is null then raise exception 'not_signed_in'; end if;
  -- Same rule as set_seller_autopost: a solo seller's own account.
  if not exists (select 1 from public.profiles where id = me and dealer_id is null) then
    raise exception 'not_allowed';
  end if;
  if f not in ('asal','galeri','spesifikasi','harga','pameran','pandu','showroom') then raise exception 'bad_feed_design'; end if;
  if s not in ('asal','galeri','spesifikasi','harga','pameran','pandu','story','card') then raise exception 'bad_story_design'; end if;
  -- A seller who never switched auto-posting on still gets a row (off), so the design is kept.
  insert into public.seller_autopost_settings as t (seller_id, feed_design, story_design, updated_at)
  values (me, f, s, now())
  on conflict (seller_id) do update set feed_design = excluded.feed_design, story_design = excluded.story_design, updated_at = now()
  returning * into r;
  return r;
end $$;
revoke all on function public.set_seller_post_design(text, text) from public, anon;
grant execute on function public.set_seller_post_design(text, text) to authenticated;

commit;

-- Rollback:
--   drop function if exists public.set_seller_post_design(text, text);
--   alter table public.seller_autopost_settings drop constraint if exists seller_autopost_feed_design_ok,
--     drop constraint if exists seller_autopost_story_design_ok,
--     drop column if exists feed_design, drop column if exists story_design;
