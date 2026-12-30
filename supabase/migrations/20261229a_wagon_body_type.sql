-- Wagon as a body type (owner, 2026-12-29: "body type we're missing. Missing wagons").
-- NOT APPLIED. Apply only 00:00-09:00 MYT with nobody live, or on the owner's "apply it now".
-- AFTER applying, add "Wagon" to BODY_TYPES in src/utils/carFormOptions.js (seller forms);
-- before that, a seller picking Wagon would fail to save. Buyer filters already list it.

alter table public.car_listings drop constraint car_listings_body_known;
alter table public.car_listings add constraint car_listings_body_known
  check (body_type is null or body_type in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Wagon', 'Coupe', 'Pickup')) not valid;
alter table public.car_listings validate constraint car_listings_body_known;

alter table public.car_variants drop constraint car_variants_body_type_check;
alter table public.car_variants add constraint car_variants_body_type_check
  check (body_type is null or body_type in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Wagon', 'Coupe', 'Pickup'));

alter table public.car_specs drop constraint car_specs_body_type_check;
alter table public.car_specs add constraint car_specs_body_type_check
  check (body_type in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Wagon', 'Coupe', 'Pickup'));

alter table public.find_me_posts drop constraint find_me_posts_body_type_check;
alter table public.find_me_posts add constraint find_me_posts_body_type_check
  check (body_type in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Wagon', 'Coupe', 'Pickup'));

-- "wagon" / "station wagon" / "estate" now keep their meaning instead of becoming blank.
create or replace function public.listing_norm_body(p text)
 returns text
 language sql
 immutable
 set search_path to 'pg_catalog'
as $function$
  select case
    when p is null or btrim(p) = '' then null
    when lower(btrim(p)) = 'sedan' then 'Sedan'
    when lower(btrim(p)) = 'suv' then 'SUV'
    when lower(btrim(p)) = 'mpv' then 'MPV'
    when lower(btrim(p)) = 'hatchback' then 'Hatchback'
    when lower(btrim(p)) = 'coupe' then 'Coupe'
    when lower(btrim(p)) = 'pickup' then 'Pickup'
    when lower(p) ~ '(wagon|estate)' then 'Wagon'
    when lower(p) ~ '(convertible|cabrio|roadster|sports)' then 'Coupe'
    when lower(p) ~ '(pick-?up|truck)' then 'Pickup'
    when lower(p) ~ '(minivan|van|people)' then 'MPV'
    when lower(p) ~ 'hatch' then 'Hatchback'
    when lower(p) ~ '(suv|crossover)' then 'SUV'
    else null end
$function$;

-- create_find_me_post has its own list; swap just that list in the live definition.
do $do$
declare
  d text := pg_get_functiondef('public.create_find_me_post(text,text,integer,integer,numeric,text,text,boolean,boolean,text,text,numeric,text,text,boolean,text,text,text)'::regprocedure);
  old_list constant text := $s$p_body_type not in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Coupe', 'Pickup')$s$;
begin
  if position(old_list in d) = 0 then
    raise exception 'create_find_me_post body list not found';
  end if;
  execute replace(d, old_list, $s$p_body_type not in ('Sedan', 'SUV', 'MPV', 'Hatchback', 'Wagon', 'Coupe', 'Pickup')$s$);
end
$do$;
