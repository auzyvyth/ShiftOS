-- NEWCAR-COLOUR: what each colour costs on top of a model's base (grey) price. DDL (new table): apply after
-- midnight MYT with nobody live, one migration, then probe as anon (read yes, write no) and run get_advisors.
-- surcharge 0 = standard colour (no extra). applies_to NULL = every variant of the model; else the exact
-- new_car_models.variant names. A colour with NO row for a model means "ask", never RM 0.
-- Seeded from the owner's colour sheet 2026-12-05 + a Honda salesman's "white / red +800". Checked against public
-- sources: Platinum White Pearl +800 HR-V (honda.com.my) and Civic (price list PDF), +400 City (Soyacincau).
-- NOT confirmed anywhere: CR-V, red / blue extras, WR-V two-tone RM1,800, every standard-colour list.
create table if not exists public.new_car_colours (
  id          uuid primary key default gen_random_uuid(),
  brand       text not null,
  model       text not null,
  colour      text not null check (length(colour) between 2 and 60),
  surcharge   numeric(10,2) not null default 0 check (surcharge >= 0 and surcharge <= 20000),
  applies_to  text[],
  hex         text check (hex is null or hex ~ '^#[0-9a-fA-F]{6}$'),
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  source      text,
  created_at  timestamptz not null default now(),
  unique (brand, model, colour)
);
alter table public.new_car_colours enable row level security;

-- Public price list: anyone reads active rows. Only the platform admin writes.
create policy new_car_colours_read on public.new_car_colours for select using (is_active);
create policy new_car_colours_admin on public.new_car_colours for all
  using (public.is_superadmin()) with check (public.is_superadmin());
revoke all on public.new_car_colours from public, anon, authenticated;
grant select on public.new_car_colours to anon, authenticated;
grant insert, update, delete on public.new_car_colours to authenticated; -- policy above limits it to superadmin

insert into public.new_car_colours (brand, model, colour, surcharge, applies_to, sort_order, source)
select 'Honda', model, colour, surcharge, applies_to, sort_order, 'owner colour sheet 2026-12-05, unverified except white (HR-V, Civic, City)'
from (values
  ('City','Meteoroid Gray Metallic',0,null::text[],1),
  ('City','Stellar Diamond Pearl',0,array['1.5L E','1.5L V','1.5L Petrol RS'],2),
  ('City','Platinum White Pearl',400,null,3),
  ('City','Blazing Red Pearl',400,null,4),
  ('City Hatchback','Meteoroid Gray Metallic',0,null,1),
  ('City Hatchback','Stellar Diamond Pearl',0,array['1.5L V','1.5L Petrol RS'],2),
  ('City Hatchback','Platinum White Pearl',400,null,3),
  ('City Hatchback','Blazing Red Pearl',400,null,4),
  ('WR-V','Meteoroid Gray Metallic',0,null,1),
  ('WR-V','Stellar Diamond Pearl',0,null,2),
  ('WR-V','Platinum White Pearl',400,null,3),
  ('WR-V','Blazing Red Pearl',400,array['1.5L V','1.5L RS'],4),
  ('WR-V','Two-Tone Blazing Red Pearl (Black Roof)',1800,array['1.5L RS'],5),
  ('HR-V','Crystal Black Pearl',0,null,1),
  ('HR-V','Meteoroid Gray Metallic',0,null,2),
  ('HR-V','Stellar Diamond Pearl',0,null,3),
  ('HR-V','Phoenix Orange Pearl',0,null,4),
  ('HR-V','Platinum White Pearl',800,null,5),
  ('Civic','Crystal Black Pearl',0,null,1),
  ('Civic','Ignite Red Metallic',0,null,2),
  ('Civic','Meteoroid Gray Metallic',0,null,3),
  ('Civic','Platinum White Pearl',800,null,4),
  ('Civic','Blazing Red Pearl',800,null,5),
  ('Civic','Canyon River Blue Metallic',800,null,6),
  ('e:N1','Aqua Topaz Metallic',0,null,1),
  ('e:N1','Platinum White Pearl',0,null,2),
  ('e:N1','Urban Gray Pearl',0,null,3),
  ('CR-V','Meteoroid Gray Metallic',0,null,1),
  ('CR-V','Platinum White Pearl',800,null,2),
  ('CR-V','Blazing Red Pearl',800,null,3),
  ('CR-V','Canyon River Blue Metallic',800,null,4),
  ('Prelude','Winter Frost Pearl',0,null,1),
  ('Prelude','Rallye Red',0,null,2),
  ('Prelude','Crystal Black Pearl',0,null,3),
  ('Civic Type R','Championship White',0,null,1)
) as v(model, colour, surcharge, applies_to, sort_order)
on conflict (brand, model, colour) do nothing;
