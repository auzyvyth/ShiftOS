-- SHOOT-1 (owner, 2026-12-03): the guided photo flow records each tyre next to its photo.
-- One jsonb column on car_listings, not 12 loose columns: four positions x brand/size/age,
-- and a spare later, without another migration. The shape is checked in the database too,
-- so a bad client cannot save junk (the app's own parser lives in src/utils/tyres.js, to be built).
--
--   tyres = { "fl": {"brand":"Michelin","size":"205/55R16","dot":"2424","tread_mm":5.5}, "fr":{...}, "rl":{...}, "rr":{...}, "spare":{...} }
--   fl front-left, fr front-right, rl rear-left, rr rear-right. Every key is optional.
--   dot = the 4 digits stamped after "DOT": week then year (2424 = week 24 of 2024). Stored as typed, age is worked out on read.
--
-- The public view gains `tyres` as its LAST column (owner, 2026-12-03: show tyres on the car page).
-- It is rebuilt from the LIVE definition at apply time (pg_get_viewdef), never from a copy in this
-- file, so nothing another migration changed in the view can be undone here. CREATE OR REPLACE VIEW
-- only appends, so grants (anon + authenticated SELECT) and get_salesman_featured_listings stay.
-- Tyres hold no private data (brand, size, DOT date). Plate is never in the view; VIN stays masked.
-- QUEUED: apply after midnight MYT (00:00-09:00), nobody live. One migration, one API freeze.

begin;

create or replace function public._tyres_ok(p jsonb)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  k text;
  v jsonb;
  d text;
begin
  if p is null then return true; end if;
  if jsonb_typeof(p) <> 'object' then return false; end if;
  if octet_length(p::text) > 1500 then return false; end if;
  for k, v in select * from jsonb_each(p) loop
    if k not in ('fl','fr','rl','rr','spare') then return false; end if;
    if jsonb_typeof(v) <> 'object' then return false; end if;
    -- only these four fields, nothing else rides along
    if exists (select 1 from jsonb_object_keys(v) key where key not in ('brand','size','dot','tread_mm')) then return false; end if;
    if v ? 'brand' and (jsonb_typeof(v->'brand') <> 'string' or length(v->>'brand') > 40) then return false; end if;
    if v ? 'size' and (jsonb_typeof(v->'size') <> 'string'
       or (v->>'size') !~ '^[0-9]{3}/[0-9]{2} ?[A-Z]{0,2}R?[0-9]{2}$') then return false; end if;
    if v ? 'dot' then
      if jsonb_typeof(v->'dot') <> 'string' or (v->>'dot') !~ '^[0-9]{4}$' then return false; end if;
      d := v->>'dot';
      -- week 01-53, year 00-99 (tyres older than 2000 are not sold here)
      if substr(d,1,2)::int not between 1 and 53 then return false; end if;
    end if;
    if v ? 'tread_mm' and (jsonb_typeof(v->'tread_mm') <> 'number'
       or (v->>'tread_mm')::numeric not between 0 and 12) then return false; end if;
  end loop;
  return true;
end;
$$;

alter table public.car_listings
  add column if not exists tyres jsonb;

alter table public.car_listings
  drop constraint if exists car_listings_tyres_ok;
alter table public.car_listings
  add constraint car_listings_tyres_ok check (public._tyres_ok(tyres));

-- A helper that only the check uses: nobody needs to call it from the browser.
revoke all on function public._tyres_ok(jsonb) from public, anon;
grant execute on function public._tyres_ok(jsonb) to authenticated, service_role;

do $$
declare
  d text := pg_get_viewdef('public.public_car_listings'::regclass, false);
  n text;
begin
  if exists (select 1 from pg_attribute where attrelid = 'public.public_car_listings'::regclass
             and attname = 'tyres' and not attisdropped) then
    return; -- already there
  end if;
  d := regexp_replace(d, ';\s*$', '');
  -- the view's select list ends with cl.hide_price, then the FROM clause
  n := regexp_replace(d, '(cl\.hide_price)(\s+FROM\s)', '\1, cl.tyres\2');
  if n = d then
    raise exception 'public_car_listings: select list no longer ends with cl.hide_price, add tyres by hand';
  end if;
  execute 'create or replace view public.public_car_listings as ' || n;
end $$;

commit;

-- Verify after applying (read-only):
--   select column_name, data_type from information_schema.columns where table_name='car_listings' and column_name='tyres';
--   select public._tyres_ok('{"fl":{"brand":"Michelin","size":"205/55R16","dot":"2424"}}'::jsonb);  -- true
--   select public._tyres_ok('{"fl":{"dot":"9924"}}'::jsonb);                                       -- false (week 99)
--   select public._tyres_ok('{"x":{}}'::jsonb);                                                    -- false (unknown position)
--   select has_function_privilege('anon','public._tyres_ok(jsonb)','execute');                     -- false
--   select oid::regprocedure from pg_proc where proname='_tyres_ok';                               -- one row
--   select attname from pg_attribute where attrelid='public.public_car_listings'::regclass order by attnum desc limit 1; -- tyres
--   select has_table_privilege('anon','public.public_car_listings','select');                      -- true
-- Same release: DB_TYRES = true in src/utils/tyres.js (it also adds `tyres` to CAR_PUBLIC_FIELDS).
