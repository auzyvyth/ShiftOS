-- NEWCAR: put Honda's base price back to the GREY (no-surcharge) price, owner's colour sheet 2026-12-05.
-- DATA ONLY. 20261205a loaded the HZN dealer list, which turned out to be priced for a WHITE car:
-- each HZN price = base + the white surcharge (City / City Hatchback / WR-V +400, HR-V / Civic / CR-V +800).
-- The base prices below equal the table as it stood on 2026-10-19 (checked against honda.com.my 2026-11-12).
-- Colour extras live in new_car_colours (20261205b), so white / red add on top of these.
-- Fires trg_new_car_model_to_cards (re-prices every advisor's Honda card): after midnight MYT, nobody live.
do $$
declare n int;
begin
  with v(model, variant, price) as (values
    ('City','1.5L E',89900),('City','1.5L V',94900),('City','1.5L Petrol RS',99900),('City','1.5L e:HEV RS',111900),
    ('City Hatchback','1.5L V',95900),('City Hatchback','1.5L Petrol RS',100900),('City Hatchback','1.5L e:HEV RS',112900),
    ('WR-V','1.5L E',94900),('WR-V','1.5L V',98900),('WR-V','1.5L RS',104900),
    ('HR-V','1.5L S',115900),('HR-V','1.5L Turbo E',130900),('HR-V','1.5L Turbo V',137900),('HR-V','1.5L e:HEV RS',143900),
    ('Civic','1.5L Turbo RS',149900),('Civic','2.0L e:HEV RS',167900),
    ('CR-V','2.0L e:HEV E',178200),('CR-V','1.5L Turbo V',181900),('CR-V','2.0L e:HEV RS',195900),
    ('Prelude','2.0L e:HEV',278000)
  ), u as (
    update public.new_car_models m set price_peninsular = v.price, effective_from = '2026-10-19'
      from v where m.brand = 'Honda' and m.model = v.model and m.variant = v.variant
    returning 1
  ) select count(*) into n from u;
  if n <> 20 then raise exception 'expected 20 Honda rows, updated %', n; end if;
end $$;
