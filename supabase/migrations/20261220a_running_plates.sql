-- Running plate numbers (RUNNING-PLATES, owner 2026-12-16).
-- QUEUED, NOT APPLIED. Apply in the 00:00-09:00 MYT window, then set DB_RUNNING_PLATES = true
-- (src/utils/runningPlates.js) in the same release. Until then the Console tab says it is waiting
-- and no page asks for the table.
--
-- One shared list: JPJ's latest running number per area, shown on Premium new-car pages. The owner
-- updates it in Console by pasting a copied page; the browser picks out area + plate and shows what is
-- kept, changed, added and removed before saving. Nothing here fetches anything from JPJ or any site.
--
-- Safety:
-- * Public facts only (an area and a plate series): anon may read, nobody writes the table directly.
-- * save_running_plates is the one writer, superadmin only (caller from auth.uid() via is_superadmin()).
--   It replaces the whole list in one go: areas not in the new list are deleted, the rest upserted,
--   and every row is stamped checked_at = now(), which is the time the page shows.
-- * Shape rules live in the table checks, so a bad row fails the whole save.

begin;

create table if not exists public.running_plates (
  area text primary key check (area ~ '^[a-z_]{3,30}$'),
  region text not null check (region in ('peninsular', 'sarawak', 'sabah')),
  plate text not null check (plate ~ '^[A-Z]{1,3}[1-9][0-9]{0,3}[A-Z]?$'),
  first_seen_at timestamptz not null default now(),
  checked_at timestamptz not null default now(),
  checked_by uuid references public.profiles(id) on delete set null
);

alter table public.running_plates enable row level security;

drop policy if exists running_plates_read on public.running_plates;
create policy running_plates_read on public.running_plates for select to anon, authenticated
  using (true);

revoke all on table public.running_plates from public, anon, authenticated;
grant select (area, region, plate, first_seen_at, checked_at) on table public.running_plates to anon, authenticated;

create or replace function public.save_running_plates(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_n integer;
begin
  if v_uid is null or not public.is_superadmin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array'
     or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 60 then
    raise exception 'running plates: 1 to 60 rows' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r
             where jsonb_typeof(r) <> 'object' or coalesce(r->>'area', '') = '' or coalesce(r->>'plate', '') = '') then
    raise exception 'running plates: every row needs an area and a plate' using errcode = '22023';
  end if;

  delete from public.running_plates
   where area not in (select r->>'area' from jsonb_array_elements(p_rows) r);

  insert into public.running_plates as t (area, region, plate, first_seen_at, checked_at, checked_by)
  select distinct on (r->>'area') r->>'area', r->>'region', upper(r->>'plate'), now(), now(), v_uid
    from jsonb_array_elements(p_rows) r
   order by r->>'area'
  on conflict (area) do update
     set region = excluded.region,
         plate = excluded.plate,
         first_seen_at = case when t.plate = excluded.plate then t.first_seen_at else now() end,
         checked_at = now(),
         checked_by = v_uid;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.save_running_plates(jsonb) from public, anon;
grant execute on function public.save_running_plates(jsonb) to authenticated;

commit;
