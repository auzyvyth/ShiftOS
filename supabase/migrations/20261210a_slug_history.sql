-- A seller's old page link keeps working after the page name is changed (owner, 2026-12-10).
--
-- Why: the console's "Public slug" box overwrites profiles.slug with no memory of the old value.
-- Anyone who saved /s/<old> (bookmark, WhatsApp, bio link) got "not found" the moment the owner
-- renamed a seller (2026-12-09: protonhznseremban -> ProtonBaginda). Old ?ref=<old> links also
-- stopped crediting the seller with the lead.
--
-- What it does:
--   * profile_slug_history: one row per OLD slug (lowercase) -> the seller it belonged to. RLS on,
--     no policy, no grant: only the definer functions below read or write it.
--   * trg_record_slug_change (on profiles): records the old slug when a SELLER's slug changes, and
--     forgets a history row when that slug is taken again.
--   * resolve_seller_slug(p_slug): the CURRENT slug for a typed one (live slug first, case-blind,
--     then history). Returns only a public page name, so anon may call it. The page and api/og.js
--     use it to redirect.
--   * resolve_lead_salesman: same signature, one new step: a ref that is an old slug (or differs
--     only by case) still finds the seller. Everything else in it is unchanged.
--   * trg_a0_lowercase_seller_slug: a seller's slug is lowercased on every write, from any client.
--   * Seeds the one rename already made (found in analytics_events, the visits it logged).
--
-- APPLIED 2026-12-10 08:33 UTC (16:33 MYT) on the owner's "apply it now", nobody live. Probed: old link, case-only
-- and unknown names resolve as below; anon cannot read or write the table. Probe again with:
--   select resolve_seller_slug('protonhznseremban');   -- ProtonBaginda
--   select resolve_seller_slug('protonbaginda');       -- ProtonBaginda (case only)
--   select resolve_seller_slug('nobody-here');         -- null
-- and has_function_privilege('anon', 'resolve_seller_slug(text)', 'execute') = true,
--     has_table_privilege('anon', 'profile_slug_history', 'select') = false.

create table if not exists public.profile_slug_history (
  old_slug   text primary key check (old_slug = lower(old_slug) and btrim(old_slug) <> ''),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  changed_at timestamptz not null default now()
);
create index if not exists profile_slug_history_profile_idx on public.profile_slug_history (profile_id);

alter table public.profile_slug_history enable row level security;
revoke all on public.profile_slug_history from public, anon, authenticated;

create or replace function public.record_slug_change()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  -- Sellers only: a dealer's address is its subdomain, and the slug is the seller's invite code,
  -- ?ref= key and shared link.
  if old.role = 'salesman'
     and old.slug is not null and btrim(old.slug) <> ''
     and lower(old.slug) is distinct from lower(coalesce(new.slug, '')) then
    insert into public.profile_slug_history (old_slug, profile_id)
    values (lower(old.slug), old.id)
    on conflict (old_slug) do update set profile_id = excluded.profile_id, changed_at = now();
  end if;
  -- Taking a name back (or any name) removes it from the "old names" list.
  if new.slug is not null and btrim(new.slug) <> '' then
    delete from public.profile_slug_history where old_slug = lower(new.slug);
  end if;
  return null;
end;
$$;
revoke all on function public.record_slug_change() from public, anon, authenticated;

-- Every seller page name is lowercase, whatever wrote it (owner, 2026-12-10: "make sure every input is
-- lower letters"). The console box had saved "ProtonBaginda"; the lookup is exact, so /s/protonbaginda
-- was not found. Existing mixed-case rows are left as they are until their slug is written again.
create or replace function public.lowercase_seller_slug()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.role = 'salesman' and new.slug is not null then
    new.slug := lower(btrim(new.slug));
  end if;
  return new;
end;
$$;
revoke all on function public.lowercase_seller_slug() from public, anon, authenticated;

create or replace trigger trg_a0_lowercase_seller_slug
  before insert or update of slug on public.profiles
  for each row
  execute function public.lowercase_seller_slug();

create or replace trigger trg_record_slug_change
  after update of slug on public.profiles
  for each row
  when (old.slug is distinct from new.slug)
  execute function public.record_slug_change();

create or replace function public.resolve_seller_slug(p_slug text)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(
    -- A live page wins, matched ignoring case (exact case first).
    (select p.slug from profiles p
      where lower(p.slug) = lower(btrim(p_slug))
        and p.role = 'salesman'
        and (p.is_active = true or p.approval_status = 'pending')
        and p.suspended_at is null
        and coalesce(p.account_status, 'active') <> 'deleted'
        and p.deleted_at is null
      order by (p.slug = btrim(p_slug)) desc
      limit 1),
    -- Else an old name of a seller whose page is still live.
    (select p.slug from profile_slug_history h
      join profiles p on p.id = h.profile_id
      where h.old_slug = lower(btrim(p_slug))
        and p.role = 'salesman'
        and (p.is_active = true or p.approval_status = 'pending')
        and p.suspended_at is null
        and coalesce(p.account_status, 'active') <> 'deleted'
        and p.deleted_at is null
      limit 1)
  );
$$;
revoke all on function public.resolve_seller_slug(text) from public;
grant execute on function public.resolve_seller_slug(text) to anon, authenticated;

-- The one lead resolver: only the ref_slug step gains a fallback.
create or replace function public.resolve_lead_salesman(
  p_dealer_id uuid, p_car_id uuid default null, p_ref_slug text default null, p_explicit uuid default null)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v uuid;
begin
  if p_dealer_id is null then
    return p_explicit;
  end if;

  if p_explicit is not null then
    return p_explicit;
  end if;

  if p_ref_slug is not null and btrim(p_ref_slug) <> '' then
    select id into v from profiles
    where slug = p_ref_slug and role = 'salesman'
      and (id = p_dealer_id or dealer_id = p_dealer_id)
    limit 1;
    -- Same name in another case.
    if v is null then
      select id into v from profiles
      where lower(slug) = lower(btrim(p_ref_slug)) and role = 'salesman'
        and (id = p_dealer_id or dealer_id = p_dealer_id)
      limit 1;
    end if;
    -- An old name of that seller (renamed since the link was shared).
    if v is null then
      select p.id into v from profile_slug_history h
      join profiles p on p.id = h.profile_id
      where h.old_slug = lower(btrim(p_ref_slug)) and p.role = 'salesman'
        and (p.id = p_dealer_id or p.dealer_id = p_dealer_id)
      limit 1;
    end if;
    if v is not null then return v; end if;
  end if;

  if p_car_id is not null then
    select assigned_to into v from car_listings where id = p_car_id;
    if v is not null then return v; end if;
  end if;

  select id into v from profiles
  where id = p_dealer_id and role = 'salesman' and dealer_id is null;
  return v;
end;
$$;

-- The rename already made: Shafril's page, protonhznseremban -> ProtonBaginda.
insert into public.profile_slug_history (old_slug, profile_id)
select 'protonhznseremban', p.id from public.profiles p
where p.id = 'eda7749e-8fe5-44bd-8398-dbe341bd56c4' and p.role = 'salesman'
  and lower(p.slug) <> 'protonhznseremban'
on conflict (old_slug) do nothing;

-- After applying: select oid::regprocedure from pg_proc where proname = 'resolve_lead_salesman';  -- exactly one row
