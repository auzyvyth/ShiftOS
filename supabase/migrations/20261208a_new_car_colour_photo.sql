-- COLOUR-PHOTO (owner, 2026-12-08): one photo per colour of a new-car model.
-- The console uploads it (superadmin only, the table's existing policy) and the Live presenter
-- (Premium, Classic + Drevo Live) shows it when the seller taps that colour.
-- Only a file in our own car-images bucket is accepted: the URL is shown on public stages.
-- QUEUED: apply after midnight MYT with nobody live (DDL freezes the API for up to 45s).
begin;
alter table public.new_car_colours add column if not exists image_url text;
alter table public.new_car_colours drop constraint if exists new_car_colours_image_url_check;
alter table public.new_car_colours add constraint new_car_colours_image_url_check check (
  image_url is null
  or image_url ~ '^https://lemdkdizdlcirhbzqlos\.supabase\.co/storage/v1/object/public/car-images/[^?#]+$'
);
commit;
