-- Drevo Stories (STORIES-1, owner 2026-12-05: dealers only). A won deal becomes a public case-study page on the
-- dealer's own site, only when all four gates pass and the BUYER ticked yes on their own link.
-- Rules mirror src/utils/storyRules.js (npm run test:storyrules). Scope: docs/DREVO_STORIES_SCOPE.md.
-- Every read and write goes through SECURITY DEFINER functions below; the tables have RLS on and no policy,
-- so no client can touch a row directly. The public page reads a FROZEN snapshot taken at publish time,
-- so a later edit to the car, lead or costs never leaks onto a live story.
-- Never public: buyer name, phone, IC, address, price paid, loan details, plate, cost amounts,
-- and the handover steps loan_settlement / puspakom_b7 (they reveal a loan).

begin;

create table if not exists public.dealer_stories (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.profiles(id) on delete cascade,
  lead_id uuid not null unique references public.leads(id) on delete cascade,
  listing_id uuid not null references public.car_listings(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'published', 'unpublished')),
  slug text unique check (slug is null or slug ~ '^[a-z0-9-]{3,120}$'),
  dealer_text text not null default '' check (char_length(dealer_text) <= 2000),
  signed_by text check (signed_by is null or char_length(signed_by) <= 60),
  hidden_cost_ids uuid[] not null default '{}',
  snapshot jsonb,
  published_at timestamptz,
  edited_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists dealer_stories_dealer_idx on public.dealer_stories (dealer_id);

create table if not exists public.dealer_story_consents (
  story_id uuid primary key references public.dealer_stories(id) on delete cascade,
  token_hash text not null unique,
  token_created_at timestamptz not null default now(),
  ok_publish boolean not null default false,
  ok_face boolean not null default false,
  ok_quote boolean not null default false,
  buyer_quote text check (buyer_quote is null or char_length(buyer_quote) <= 300),
  answered_at timestamptz,
  withdrawn_at timestamptz
);

-- No buyer name / phone / IC / plate column, on purpose. Files live in the dealer's delivery folder
-- (deliveries/<dealer>/stories/<story>/...), already guarded by car_images_deliveries_* storage rules.
create table if not exists public.dealer_story_photos (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.dealer_stories(id) on delete cascade,
  dealer_id uuid not null references public.profiles(id) on delete cascade,
  path text not null,
  shows_buyer boolean not null default false,
  sort int not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists dealer_story_photos_story_idx on public.dealer_story_photos (story_id);

alter table public.dealer_stories enable row level security;
alter table public.dealer_story_consents enable row level security;
alter table public.dealer_story_photos enable row level security;
revoke all on public.dealer_stories, public.dealer_story_consents, public.dealer_story_photos from public, anon, authenticated;

-- ── Words rules (mirror storyRules.js wordsProblem / costLabelOk / sentences) ──────────────────────────
create or replace function public._story_words_problem(p text)
returns text language sql immutable set search_path = pg_catalog, public as $$
  select case
    when regexp_replace(coalesce(p, ''), '[\s\-.+()]', '', 'g') ~ '[0-9]{7,}' then 'number'
    when coalesce(p, '') ~* '\mrm\s*[0-9]' then 'money'
    when exists (select 1 from unnest(array[
      'accident free', 'accident-free', 'no accident', 'never accident',
      'flood free', 'flood-free', 'never flooded', 'not flooded',
      'genuine mileage', 'original mileage', 'mileage verified', 'verified mileage',
      'warranty', 'guarantee', 'guaranteed',
      'tiada kemalangan', 'bebas kemalangan', 'bebas banjir', 'tidak pernah banjir', 'mileage asli', 'jaminan'
    ]) c where position(c in lower(coalesce(p, ''))) > 0) then 'claim'
    else '' end
$$;

create or replace function public._story_label_ok(p text)
returns boolean language sql immutable set search_path = pg_catalog, public as $$
  select btrim(coalesce(p, '')) <> '' and public._story_words_problem(p) = '' and coalesce(p, '') !~ '[0-9]{4,}'
$$;

create or replace function public._story_copy_share(p_text text, p_other text)
returns numeric language sql immutable set search_path = pg_catalog, public as $$
  with mine as (
    select btrim(regexp_replace(x, '\s+', ' ', 'g')) s
      from regexp_split_to_table(lower(coalesce(p_text, '')), '[.!?\n]+') x
  ), m as (select s from mine where char_length(s) > 20),
  theirs as (
    select btrim(regexp_replace(x, '\s+', ' ', 'g')) s
      from regexp_split_to_table(lower(coalesce(p_other, '')), '[.!?\n]+') x
  )
  select case when (select count(*) from m) = 0 then 0
    else (select count(*) from m where m.s in (select s from theirs))::numeric / (select count(*) from m) end
$$;

-- ── The record-backed sections (inspection, preparation, handover) ─────────────────────────────────────
create or replace function public._story_sections(p_story uuid)
returns jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  with s as (select * from public.dealer_stories where id = p_story),
  su as (
    select u.* from public.stock_units u join s on u.listing_id = s.listing_id and u.dealer_id = s.dealer_id
     order by u.created_at desc limit 1
  ),
  areas(ord, key, label) as (values
    (1, 'exterior', 'Exterior, body and paint'), (2, 'interior', 'Interior and upholstery'), (3, 'engine', 'Engine'),
    (4, 'transmission', 'Transmission'), (5, 'suspension', 'Suspension and brakes'), (6, 'electrical', 'Electrical and aircon'),
    (7, 'tyres', 'Tyres'), (8, 'documents', 'Documents')),
  insp as (
    select coalesce(jsonb_agg(jsonb_build_object('key', a.key, 'label', a.label, 'grade', su.appraisal -> 'items' -> a.key ->> 'grade') order by a.ord), '[]'::jsonb) j
      from areas a cross join su
     where su.appraisal -> 'items' -> a.key ->> 'grade' in ('good', 'fair', 'poor')
  ),
  prep as (
    select coalesce(jsonb_agg(jsonb_build_object('label', btrim(cc.label), 'month', to_char(coalesce(cc.cost_date, (cc.created_at at time zone 'Asia/Kuala_Lumpur')::date), 'YYYY-MM'))
             order by coalesce(cc.cost_date, (cc.created_at at time zone 'Asia/Kuala_Lumpur')::date)), '[]'::jsonb) j
      from public.car_costs cc join su on cc.stock_unit_id = su.id cross join s
     where cc.kind = 'recon' and cc.state in ('owed', 'paid')
       and not (cc.id = any (s.hidden_cost_ids)) and public._story_label_ok(cc.label)
  ),
  steps(ord, key, label) as (values
    (1, 'insurance', 'Insurance cover note'), (2, 'puspakom_b5', 'Puspakom B5 inspection'), (3, 'jpj_transfer', 'JPJ ownership transfer'),
    (4, 'road_tax', 'Road tax in the buyer''s name'), (5, 'geran_collection', 'New geran collected'), (6, 'handover', 'Vehicle handover')),
  hand as (
    select coalesce(jsonb_agg(jsonb_build_object('key', st.key, 'label', st.label,
             'month', to_char(coalesce(t.completed_at, t.updated_at) at time zone 'Asia/Kuala_Lumpur', 'YYYY-MM')) order by st.ord), '[]'::jsonb) j
      from steps st join public.post_sale_tasks t on t.step_key = st.key join s on t.lead_id = s.lead_id
     where t.status = 'done'
  )
  select jsonb_build_object('inspection', (select j from insp), 'preparation', (select j from prep), 'handover', (select j from hand))
$$;

-- ── What the page shows. p_preview = every photo (for the buyer's consent screen); else only the photos the
--    buyer allowed, and their sentence only when they allowed it.
create or replace function public._story_build(p_story uuid, p_preview boolean default false)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  s public.dealer_stories; l public.leads; c public.car_listings; d public.profiles; k public.dealer_story_consents;
  v_sec jsonb; v_delivered timestamptz; v_photos jsonb; v_face boolean; v_quote boolean;
begin
  select * into s from public.dealer_stories where id = p_story;
  if not found then return null; end if;
  select * into l from public.leads where id = s.lead_id;
  select * into c from public.car_listings where id = s.listing_id;
  select * into d from public.profiles where id = s.dealer_id;
  select * into k from public.dealer_story_consents where story_id = s.id;
  v_face := coalesce(k.ok_face, false) and k.withdrawn_at is null;
  v_quote := coalesce(k.ok_quote, false) and k.withdrawn_at is null;
  v_sec := public._story_sections(s.id);
  select max(coalesce(t.completed_at, t.updated_at)) into v_delivered
    from public.post_sale_tasks t where t.lead_id = s.lead_id and t.step_key = 'handover' and t.status = 'done';
  v_delivered := coalesce(v_delivered, c.sold_at);
  select coalesce(jsonb_agg(jsonb_build_object('path', p.path, 'shows_buyer', p.shows_buyer) order by p.sort, p.created_at), '[]'::jsonb)
    into v_photos
    from public.dealer_story_photos p where p.story_id = s.id and (p_preview or v_face or not p.shows_buyer);
  return jsonb_build_object(
    'car', jsonb_build_object('year', c.year, 'brand', c.brand, 'model', c.model, 'variant', c.variant,
                              'condition', c.condition, 'transmission', c.transmission),
    'enquiry', jsonb_build_object('source', l.lead_source, 'month', to_char(l.created_at at time zone 'Asia/Kuala_Lumpur', 'YYYY-MM')),
    'delivered_month', to_char(v_delivered at time zone 'Asia/Kuala_Lumpur', 'YYYY-MM'),
    'days_to_delivery', case when v_delivered is not null and l.created_at is not null and v_delivered >= l.created_at
      then (v_delivered at time zone 'Asia/Kuala_Lumpur')::date - (l.created_at at time zone 'Asia/Kuala_Lumpur')::date end,
    'inspection', v_sec -> 'inspection', 'preparation', v_sec -> 'preparation', 'handover', v_sec -> 'handover',
    'photos', v_photos,
    'text', s.dealer_text, 'signed_by', s.signed_by,
    'quote', case when p_preview or v_quote then nullif(k.buyer_quote, '') end,
    'place', coalesce(nullif(d.city, ''), nullif(d.state, '')),
    'dealer', jsonb_build_object('name', coalesce(nullif(d.site_name, ''), d.dealership), 'subdomain', d.subdomain)
  );
end $$;

-- ── The four gates (mirror storyRules.js storyGates). ──────────────────────────────────────────────────
create or replace function public.dealer_story_gate(p_story uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  s public.dealer_stories; l public.leads; c public.car_listings; k public.dealer_story_consents;
  v_sec jsonb; v_face boolean; v_usable int; v_total int; v_text text; v_words text; v_copy numeric; v_backed int;
  g_rec boolean; g_pw boolean; g_work boolean; g_con boolean;
begin
  select * into s from public.dealer_stories where id = p_story;
  if not found then return null; end if;
  select * into l from public.leads where id = s.lead_id;
  select * into c from public.car_listings where id = s.listing_id;
  select * into k from public.dealer_story_consents where story_id = s.id;
  v_face := coalesce(k.ok_face, false) and k.withdrawn_at is null;
  select count(*) filter (where v_face or not p.shows_buyer), count(*) into v_usable, v_total
    from public.dealer_story_photos p where p.story_id = s.id;
  v_text := btrim(coalesce(s.dealer_text, ''));
  v_words := coalesce(nullif(public._story_words_problem(v_text), ''), nullif(public._story_words_problem(s.signed_by), ''), '');
  select coalesce(max(public._story_copy_share(v_text, o.dealer_text)), 0) into v_copy
    from public.dealer_stories o where o.dealer_id = s.dealer_id and o.id <> s.id;
  v_sec := public._story_sections(s.id);
  v_backed := (jsonb_array_length(v_sec -> 'inspection') > 0)::int + (jsonb_array_length(v_sec -> 'preparation') > 0)::int
            + (jsonb_array_length(v_sec -> 'handover') > 0)::int;
  g_rec := l.stage in ('won', 'closed_won') and l.dealer_id = s.dealer_id and c.status = 'sold' and c.dealer_id = s.dealer_id;
  g_pw := v_usable >= 3 and char_length(v_text) >= 200 and v_words = '' and v_copy <= 0.5;
  g_work := v_backed >= 2;
  g_con := coalesce(k.ok_publish, false) and k.withdrawn_at is null;
  return jsonb_build_object(
    'ok', coalesce(g_rec and g_pw and g_work and g_con, false),
    'won', coalesce(l.stage in ('won', 'closed_won'), false), 'car_sold', coalesce(c.status = 'sold', false),
    'photos_usable', v_usable, 'photos_total', v_total, 'text_len', char_length(v_text), 'words', v_words,
    'copied', v_copy > 0.5, 'sections', v_backed,
    'gates', jsonb_build_object('records', coalesce(g_rec, false), 'photos_words', g_pw, 'work', g_work, 'consent', g_con));
end $$;

create or replace function public._story_slug(p_story uuid)
returns text language sql stable security definer set search_path = pg_catalog, public as $$
  select left(btrim(regexp_replace(lower(concat_ws('-', c.year::text, c.brand, c.model, c.variant)), '[^a-z0-9]+', '-', 'g'), '-'), 100)
         || '-' || left(replace(s.id::text, '-', ''), 6)
    from public.dealer_stories s join public.car_listings c on c.id = s.listing_id where s.id = p_story
$$;

-- A story the public may see: published, buyer said yes, the deal still won, the car still sold,
-- and the dealer's site public (same rule as get_dealer_recent_sales).
create or replace function public._story_public(p_story uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from public.dealer_stories s
      join public.dealer_story_consents k on k.story_id = s.id
      join public.leads l on l.id = s.lead_id
      join public.car_listings c on c.id = s.listing_id
      join public.profiles p on p.id = s.dealer_id
     where s.id = p_story and s.status = 'published' and s.snapshot is not null
       and k.ok_publish and k.withdrawn_at is null
       and l.stage in ('won', 'closed_won') and c.status = 'sold'
       and p.role in ('dealer', 'owner', 'superadmin') and p.payment_status is distinct from 'pending'
       and p.is_active = true and p.account_status is distinct from 'deleted')
$$;

-- ── Dealer side (owner, or a manager/admin with the Storefront switch: _storefront_editor) ────────────
create or replace function public._story_mine(p_story uuid)
returns public.dealer_stories language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories;
begin
  select * into s from public.dealer_stories where id = p_story;
  if not found or not public._storefront_editor(s.dealer_id) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return s;
end $$;

create or replace function public.dealer_story_deals()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare v_dealer uuid := public.get_my_dealer_id();
begin
  if not public._storefront_editor(v_dealer) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'lead_id', l.id, 'buyer_name', l.buyer_name, 'listing_id', c.id,
      'car', concat_ws(' ', c.year::text, c.brand, c.model, c.variant), 'photo', c.images[1], 'sold_at', c.sold_at,
      'story_id', s.id, 'status', s.status, 'slug', s.slug, 'published_at', s.published_at, 'edited_at', s.edited_at,
      'asked', k.story_id is not null, 'answered_at', k.answered_at, 'ok_publish', coalesce(k.ok_publish, false),
      'withdrawn_at', k.withdrawn_at) order by c.sold_at desc nulls last)
    from public.leads l
    join public.car_listings c on c.id = l.car_listing_id and c.dealer_id = v_dealer and c.status = 'sold'
    left join public.dealer_stories s on s.lead_id = l.id
    left join public.dealer_story_consents k on k.story_id = s.id
   where l.dealer_id = v_dealer and l.stage in ('won', 'closed_won')
     and (c.sold_at is null or c.sold_at > now() - interval '18 months')
  ), '[]'::jsonb);
end $$;

create or replace function public.dealer_story_start(p_lead uuid)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare l public.leads; c public.car_listings; v_id uuid;
begin
  select * into l from public.leads where id = p_lead;
  if not found or not public._storefront_editor(l.dealer_id) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select id into v_id from public.dealer_stories where lead_id = p_lead;
  if v_id is not null then return v_id; end if;
  select * into c from public.car_listings where id = l.car_listing_id;
  if l.stage not in ('won', 'closed_won') or c.id is null or c.status <> 'sold' or c.dealer_id <> l.dealer_id then
    raise exception 'story_not_won';
  end if;
  insert into public.dealer_stories (dealer_id, lead_id, listing_id) values (l.dealer_id, l.id, c.id)
  on conflict (lead_id) do nothing returning id into v_id;
  if v_id is null then select id into v_id from public.dealer_stories where lead_id = p_lead; end if;
  return v_id;
end $$;

create or replace function public.dealer_story_get(p_story uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories; k public.dealer_story_consents; l public.leads; d public.profiles; v_su uuid;
begin
  s := public._story_mine(p_story);
  select * into k from public.dealer_story_consents where story_id = s.id;
  select * into l from public.leads where id = s.lead_id;
  select * into d from public.profiles where id = s.dealer_id;
  select u.id into v_su from public.stock_units u where u.listing_id = s.listing_id and u.dealer_id = s.dealer_id order by u.created_at desc limit 1;
  return jsonb_build_object(
    'story', jsonb_build_object('id', s.id, 'status', s.status, 'slug', s.slug, 'text', s.dealer_text, 'signed_by', s.signed_by,
      'published_at', s.published_at, 'edited_at', s.edited_at, 'dealer_id', s.dealer_id, 'lead_id', s.lead_id),
    'buyer', jsonb_build_object('name', l.buyer_name, 'phone', l.phone),
    'subdomain', d.subdomain,
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'path', p.path, 'shows_buyer', p.shows_buyer) order by p.sort, p.created_at)
                          from public.dealer_story_photos p where p.story_id = s.id), '[]'::jsonb),
    'costs', coalesce((select jsonb_agg(jsonb_build_object('id', cc.id, 'label', cc.label,
                          'month', to_char(coalesce(cc.cost_date, (cc.created_at at time zone 'Asia/Kuala_Lumpur')::date), 'YYYY-MM'),
                          'ok', public._story_label_ok(cc.label), 'hidden', cc.id = any (s.hidden_cost_ids)) order by cc.cost_date nulls last, cc.created_at)
                         from public.car_costs cc where cc.stock_unit_id = v_su and cc.kind = 'recon' and cc.state in ('owed', 'paid')), '[]'::jsonb),
    'consent', case when k.story_id is null then null else jsonb_build_object('answered_at', k.answered_at, 'ok_publish', k.ok_publish,
      'ok_face', k.ok_face, 'ok_quote', k.ok_quote, 'quote', k.buyer_quote, 'withdrawn_at', k.withdrawn_at, 'link_made_at', k.token_created_at) end,
    'other_texts', coalesce((select jsonb_agg(o.dealer_text) from public.dealer_stories o
                              where o.dealer_id = s.dealer_id and o.id <> s.id and o.dealer_text <> ''), '[]'::jsonb),
    'gate', public.dealer_story_gate(s.id),
    'preview', public._story_build(s.id, false));
end $$;

create or replace function public.dealer_story_save(p_story uuid, p_text text, p_signed_by text, p_hidden_costs uuid[])
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories; v_text text; v_sign text;
begin
  s := public._story_mine(p_story);
  v_text := left(btrim(regexp_replace(regexp_replace(coalesce(p_text, ''), '[ \t]+', ' ', 'g'), '\n{3,}', E'\n\n', 'g')), 2000);
  v_sign := nullif(left(btrim(regexp_replace(coalesce(p_signed_by, ''), '\s+', ' ', 'g')), 60), '');
  if public._story_words_problem(v_text) <> '' or public._story_words_problem(v_sign) <> '' then
    raise exception 'story_words:%', coalesce(nullif(public._story_words_problem(v_text), ''), public._story_words_problem(v_sign));
  end if;
  update public.dealer_stories set dealer_text = v_text, signed_by = v_sign,
         hidden_cost_ids = coalesce(p_hidden_costs, '{}'), edited_at = now()
   where id = s.id;
end $$;

create or replace function public.dealer_story_add_photo(p_story uuid, p_path text, p_shows_buyer boolean)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories; v_id uuid;
begin
  s := public._story_mine(p_story);
  if coalesce(p_path, '') !~ ('^deliveries/' || s.dealer_id::text || '/stories/' || s.id::text || '/[A-Za-z0-9._-]{1,80}$') then
    raise exception 'story_path';
  end if;
  if (select count(*) from public.dealer_story_photos where story_id = s.id) >= 12 then raise exception 'story_photo_cap'; end if;
  insert into public.dealer_story_photos (story_id, dealer_id, path, shows_buyer, sort)
  values (s.id, s.dealer_id, p_path, coalesce(p_shows_buyer, false),
          coalesce((select max(sort) + 1 from public.dealer_story_photos where story_id = s.id), 0))
  returning id into v_id;
  update public.dealer_stories set edited_at = now() where id = s.id;
  return v_id;
end $$;

create or replace function public.dealer_story_photo_update(p_photo uuid, p_shows_buyer boolean, p_sort int)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_story uuid;
begin
  select story_id into v_story from public.dealer_story_photos where id = p_photo;
  perform public._story_mine(v_story);
  update public.dealer_story_photos set shows_buyer = coalesce(p_shows_buyer, shows_buyer), sort = coalesce(p_sort, sort) where id = p_photo;
  update public.dealer_stories set edited_at = now() where id = v_story;
end $$;

-- Deleting a photo of a LIVE story takes it off the page at once (the buyer may have asked), then the
-- dealer republishes if the story still passes.
create or replace function public.dealer_story_remove_photo(p_photo uuid)
returns text language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_story uuid; v_path text;
begin
  select story_id, path into v_story, v_path from public.dealer_story_photos where id = p_photo;
  perform public._story_mine(v_story);
  delete from public.dealer_story_photos where id = p_photo;
  update public.dealer_stories set edited_at = now(),
         status = case when status = 'published' then 'unpublished' else status end
   where id = v_story;
  return v_path;
end $$;

-- A new buyer link. The token is returned ONCE and only its hash is kept; making a new link kills the old one.
create or replace function public.dealer_story_link(p_story uuid)
returns text language plpgsql security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories; v_token text;
begin
  s := public._story_mine(p_story);
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.dealer_story_consents (story_id, token_hash) values (s.id, encode(extensions.digest(v_token, 'sha256'), 'hex'))
  on conflict (story_id) do update set token_hash = excluded.token_hash, token_created_at = now();
  return v_token;
end $$;

create or replace function public.dealer_story_publish(p_story uuid)
returns text language plpgsql security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories; v_slug text;
begin
  s := public._story_mine(p_story);
  if not coalesce((public.dealer_story_gate(s.id) ->> 'ok')::boolean, false) then raise exception 'story_gate'; end if;
  v_slug := coalesce(s.slug, public._story_slug(s.id));
  update public.dealer_stories set status = 'published', slug = v_slug, snapshot = public._story_build(s.id, false),
         published_at = now(), edited_at = null
   where id = s.id;
  return v_slug;
end $$;

create or replace function public.dealer_story_unpublish(p_story uuid)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories;
begin
  s := public._story_mine(p_story);
  update public.dealer_stories set status = 'unpublished' where id = s.id and status = 'published';
end $$;

-- Delete the story and its rows; returns the photo paths so the browser removes the files too.
create or replace function public.dealer_story_delete(p_story uuid)
returns text[] language plpgsql security definer set search_path = pg_catalog, public as $$
declare s public.dealer_stories; v_paths text[];
begin
  s := public._story_mine(p_story);
  select coalesce(array_agg(path), '{}') into v_paths from public.dealer_story_photos where story_id = s.id;
  delete from public.dealer_stories where id = s.id;
  return v_paths;
end $$;

-- ── Buyer side: the token is the only key, passed as an ARGUMENT, compared by its hash ─────────────────
create or replace function public.story_consent_view(p_token text)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare k public.dealer_story_consents; s public.dealer_stories;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then return null; end if;
  select * into k from public.dealer_story_consents where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then return null; end if;
  select * into s from public.dealer_stories where id = k.story_id;
  return jsonb_build_object(
    'story', public._story_build(s.id, true),
    'published', s.status = 'published',
    'answers', jsonb_build_object('ok_publish', k.ok_publish, 'ok_face', k.ok_face, 'ok_quote', k.ok_quote,
      'quote', k.buyer_quote, 'answered_at', k.answered_at, 'withdrawn_at', k.withdrawn_at));
end $$;

create or replace function public.story_consent_answer(p_token text, p_publish boolean, p_face boolean, p_quote boolean, p_quote_text text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare k public.dealer_story_consents; s public.dealer_stories; c public.car_listings; v_q text; v_pub boolean := coalesce(p_publish, false);
begin
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then raise exception 'story_link'; end if;
  select * into k from public.dealer_story_consents where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if not found then raise exception 'story_link'; end if;
  select * into s from public.dealer_stories where id = k.story_id for update;
  v_q := left(btrim(regexp_replace(coalesce(p_quote_text, ''), '\s+', ' ', 'g')), 300);
  if v_pub and coalesce(p_quote, false) then
    if v_q = '' then raise exception 'story_quote_empty'; end if;
    if public._story_words_problem(v_q) <> '' then raise exception 'story_quote_words'; end if;
  end if;
  update public.dealer_story_consents
     set ok_publish = v_pub, ok_face = v_pub and coalesce(p_face, false), ok_quote = v_pub and coalesce(p_quote, false),
         buyer_quote = case when v_pub and coalesce(p_quote, false) then v_q end,
         answered_at = now(), withdrawn_at = case when v_pub then null else now() end
   where story_id = k.story_id;
  if not v_pub then
    update public.dealer_stories set status = 'unpublished' where id = s.id and status = 'published';
  elsif s.status = 'published' then
    -- Buyer changed what may show on a live story: rebuild it, or take it down if it no longer passes.
    if coalesce((public.dealer_story_gate(s.id) ->> 'ok')::boolean, false) then
      update public.dealer_stories set snapshot = public._story_build(s.id, false) where id = s.id;
    else
      update public.dealer_stories set status = 'unpublished' where id = s.id;
    end if;
  end if;
  select * into c from public.car_listings where id = s.listing_id;
  -- The row IS the push (trg_push_on_dealer_notification). No buyer name or number in it.
  insert into public.dealer_notifications (dealer_id, type, title, body, link_to, ref_id)
  values (s.dealer_id, 'story_consent',
          case when v_pub then 'A buyer said yes to their story' else 'A buyer said no to their story' end,
          concat_ws(' ', c.year::text, c.brand, c.model, c.variant),
          '/dashboard/crm?sub=stories', s.id);
  return jsonb_build_object('ok', true, 'publish', v_pub);
end $$;

-- ── Public reads (the dealer's own site) ───────────────────────────────────────────────────────────────
create or replace function public.get_dealer_story(p_subdomain text, p_slug text)
returns jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select s.snapshot || jsonb_build_object('slug', s.slug, 'published_at', s.published_at)
    from public.dealer_stories s join public.profiles p on p.id = s.dealer_id
   where p.subdomain = p_subdomain and s.slug = p_slug and public._story_public(s.id)
   limit 1
$$;

create or replace function public.get_dealer_stories(p_subdomain text)
returns jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce(jsonb_agg(x.j order by x.at desc), '[]'::jsonb) from (
    select jsonb_build_object('slug', s.slug, 'car', s.snapshot -> 'car', 'delivered_month', s.snapshot ->> 'delivered_month',
             'days_to_delivery', s.snapshot -> 'days_to_delivery', 'photo', s.snapshot -> 'photos' -> 0 ->> 'path') j, s.published_at at
      from public.dealer_stories s join public.profiles p on p.id = s.dealer_id
     where p.subdomain = p_subdomain and public._story_public(s.id)
     order by s.published_at desc limit 48) x
$$;

-- ── Grants: helpers are for the definer functions only; editors need a login; the buyer + public reads are anon.
revoke execute on function public._story_words_problem(text), public._story_label_ok(text), public._story_copy_share(text, text),
  public._story_sections(uuid), public._story_build(uuid, boolean), public.dealer_story_gate(uuid), public._story_slug(uuid),
  public._story_public(uuid), public._story_mine(uuid)
  from public, anon, authenticated;
revoke execute on function public.dealer_story_deals(), public.dealer_story_start(uuid), public.dealer_story_get(uuid),
  public.dealer_story_save(uuid, text, text, uuid[]), public.dealer_story_add_photo(uuid, text, boolean),
  public.dealer_story_photo_update(uuid, boolean, int), public.dealer_story_remove_photo(uuid), public.dealer_story_link(uuid),
  public.dealer_story_publish(uuid), public.dealer_story_unpublish(uuid), public.dealer_story_delete(uuid)
  from public, anon;
grant execute on function public.dealer_story_deals(), public.dealer_story_start(uuid), public.dealer_story_get(uuid),
  public.dealer_story_save(uuid, text, text, uuid[]), public.dealer_story_add_photo(uuid, text, boolean),
  public.dealer_story_photo_update(uuid, boolean, int), public.dealer_story_remove_photo(uuid), public.dealer_story_link(uuid),
  public.dealer_story_publish(uuid), public.dealer_story_unpublish(uuid), public.dealer_story_delete(uuid)
  to authenticated;
revoke execute on function public.story_consent_view(text), public.story_consent_answer(text, boolean, boolean, boolean, text),
  public.get_dealer_story(text, text), public.get_dealer_stories(text) from public;
grant execute on function public.story_consent_view(text), public.story_consent_answer(text, boolean, boolean, boolean, text),
  public.get_dealer_story(text, text), public.get_dealer_stories(text) to anon, authenticated;

commit;
