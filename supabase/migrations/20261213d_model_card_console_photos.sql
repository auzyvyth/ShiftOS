-- MODEL-PHOTOS (owner, 2026-12-13: "standardize everything, make it all use the console's images").
-- A new-car model card (new_car_model_id set, not a sold unit) ALWAYS shows the console's photos
-- (new_car_model_media). Before this, a seller adding one photo of their own switched the card off
-- stock_photos, so it froze with whatever it had: airymotors' X70 kept a console photo replaced on
-- 8 Dec, and the seller page hero showed it. The 17 drifted cards were reset to the console photos
-- on 2026-12-13 (data only). This makes it hold:
--   * a model card can never leave stock_photos (only the console sync changes its photos);
--   * any other write to a model card's images is put back to what it was;
--   * a model card inserted without new_car_add_cards (an old cached app) gets the console photos.
-- Sold units (new_car_unit) and every used/recon car are untouched: the seller's photos stay theirs.
-- NewCarForm no longer offers an upload (src/components/newcar/NewCarForm.jsx).

begin;

create or replace function public.new_car_stock_photos_guard()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_imgs text[];
  v_sync boolean := coalesce(current_setting('app.stock_sync', true), '') = 'on'
                 or coalesce(current_setting('app.stock_cards', true), '') = 'on';
begin
  if new.new_car_model_id is not null and not coalesce(new.new_car_unit, false) then
    -- A model card: the console's photos, always.
    if tg_op = 'INSERT' then
      if not v_sync then
        select md.images into v_imgs
          from new_car_models m join new_car_model_media md on md.brand = m.brand and md.model = m.model
         where m.id = new.new_car_model_id;
        if coalesce(array_length(v_imgs, 1), 0) > 0 then new.images := v_imgs; end if;
      end if;
    elsif new.images is distinct from old.images and not v_sync then
      new.images := old.images;
    end if;
    new.stock_photos := true;
    return new;
  end if;

  -- Everything else (used / recon cars, sold units): the old rule.
  if new.stock_photos then
    if tg_op = 'INSERT' or not old.stock_photos then
      if not v_sync then new.stock_photos := false; end if;
    elsif new.images is distinct from old.images and not v_sync then
      new.stock_photos := false;
    end if;
  end if;
  return new;
end $function$;

commit;
