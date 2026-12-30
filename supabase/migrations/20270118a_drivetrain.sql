-- DRIVE (owner, 2026-12-29): the advanced search filters by driven wheels, which listings did not
-- record. One optional column, chosen on the listing form. NOT APPLIED: waits for the owner's
-- "apply it now". Until then the filter shows as not available and the form does not ask
-- (src/utils/driveColumn.js looks for the column in the public view).
--
-- The public view gains `drivetrain` as its LAST column, rebuilt from the LIVE definition at apply
-- time (pg_get_viewdef), the same way 20261203d added tyres.

begin;

alter table public.car_listings
  add column if not exists drivetrain text;

alter table public.car_listings
  drop constraint if exists car_listings_drivetrain_ok;
alter table public.car_listings
  add constraint car_listings_drivetrain_ok check (drivetrain is null or drivetrain in ('FWD','RWD','AWD','4WD'));

do $$
declare
  d text := pg_get_viewdef('public.public_car_listings'::regclass, false);
  n text;
begin
  if exists (select 1 from pg_attribute where attrelid = 'public.public_car_listings'::regclass
             and attname = 'drivetrain' and not attisdropped) then
    return; -- already there
  end if;
  d := regexp_replace(d, ';\s*$', '');
  -- add it just before the view's own FROM clause (the one on car_listings)
  n := regexp_replace(d, '(\s+FROM\s+\(*car_listings cl\M)', ', cl.drivetrain\1');
  if n = d then
    raise exception 'public_car_listings: could not find the FROM car_listings clause, add drivetrain by hand';
  end if;
  execute 'create or replace view public.public_car_listings as ' || n;
end $$;

commit;

-- Verify after applying (read-only):
--   select attname from pg_attribute where attrelid='public.public_car_listings'::regclass order by attnum desc limit 1; -- drivetrain
--   select has_table_privilege('anon','public.public_car_listings','select');  -- true
