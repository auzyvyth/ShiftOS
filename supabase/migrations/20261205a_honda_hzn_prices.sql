-- NEWCAR: Honda prices set to the HZN Cars (Temasya Glenmarie) 2027 price list, owner 2026-12-05.
-- DATA ONLY (no DDL), so no schema reload. It DOES fire trg_new_car_model_to_cards, which re-prices
-- every advisor's Honda card (38 on 2026-12-05): apply after midnight MYT with nobody live
-- (select count(*) from seller_live_state where live_until > now()).
--
-- Basis: the list's "Retail Price W/O Insurance" row = selling price + number plate + road tax +
-- registration + ownership endorsement, Peninsular. Same basis as the old rows (on the road,
-- WITHOUT insurance). Each total re-added by hand; all 20 match the list's own arithmetic.
-- Not on the list, left as they were: Civic 1.5L Turbo E and V, e:N1, Civic Type R.
-- source_url still points at honda.com.my (the model page); these numbers come from the dealer list.
-- Dealer monthly figures on that list are FLAT 2.25% and are not stored anywhere.

do $$
declare n int;
begin
  with v(model, variant, price) as (values
    ('City',           '1.5L E',          90300.00),
    ('City',           '1.5L V',          95300.00),
    ('City',           '1.5L Petrol RS', 100300.00),
    ('City',           '1.5L e:HEV RS',  112300.00),
    ('City Hatchback', '1.5L V',          96300.00),
    ('City Hatchback', '1.5L Petrol RS', 101300.00),
    ('City Hatchback', '1.5L e:HEV RS',  113300.00),
    ('WR-V',           '1.5L E',          95300.00),
    ('WR-V',           '1.5L V',          99300.00),
    ('WR-V',           '1.5L RS',        105300.00),
    ('HR-V',           '1.5L S',         116700.00),
    ('HR-V',           '1.5L Turbo E',   131700.00),
    ('HR-V',           '1.5L Turbo V',   138700.00),
    ('HR-V',           '1.5L e:HEV RS',  144700.00),
    ('Civic',          '1.5L Turbo RS',  150700.00),
    ('Civic',          '2.0L e:HEV RS',  168699.50),
    ('CR-V',           '2.0L e:HEV E',   179000.00),
    ('CR-V',           '1.5L Turbo V',   182700.00),
    ('CR-V',           '2.0L e:HEV RS',  196700.00),
    ('Prelude',        '2.0L e:HEV',     277950.00)
  ), u as (
    update public.new_car_models m
       set price_peninsular = v.price, effective_from = '2026-12-05'
      from v
     where m.brand = 'Honda' and m.model = v.model and m.variant = v.variant
    returning 1
  )
  select count(*) into n from u;
  if n <> 20 then
    raise exception 'expected 20 Honda rows, updated %', n;
  end if;
end $$;
