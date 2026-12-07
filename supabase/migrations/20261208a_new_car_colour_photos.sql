-- IDEA-55 (owner 2026-12-07): one photo per colour of a new-car model.
-- { "<colour name as the brand lists it>": "<photo url>" }, same angle for every colour.
-- Additive only: the existing policies on new_car_model_media already give public read + superadmin write,
-- and trg_new_car_media_sync only copies `images`, so a colour-only change touches no card.
begin;

alter table public.new_car_model_media
  add column if not exists colour_images jsonb not null default '{}'::jsonb;

alter table public.new_car_model_media
  drop constraint if exists new_car_model_media_colour_images_object;
alter table public.new_car_model_media
  add constraint new_car_model_media_colour_images_object
  check (jsonb_typeof(colour_images) = 'object');

commit;
