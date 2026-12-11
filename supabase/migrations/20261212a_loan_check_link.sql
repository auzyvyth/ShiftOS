-- LOANCHECK-1 v2 (2026-12-11): the buyer answers the loan check from a link.
-- The salesman sends /semak-loan/<token>; the buyer gives PDPA consent, answers,
-- and the result lands on the lead with a push. Files: src/pages/LoanCheckLinkPage.jsx,
-- api/enquiry.js (kind 'loan_link'), src/utils/loanLinkState.js + loanLinkSubmit.js.
--
-- Rules:
-- * The token is a password: only its sha256 is stored, it is passed as an
--   argument only, and nothing returns it except loan_check_link_create (once).
-- * loan_check_link_get returns the seller's name / photo / area and the car,
--   never anything about the buyer. It is a pure read (a WhatsApp preview
--   fetch must not mark the link opened); the page stamps progress itself.
-- * The result is saved ONLY by loan_check_link_submit, which only the server
--   key can call (api/enquiry.js works the result out on the DB car price).
-- * Link and consent columns can be written only through these functions
--   (trg_loan_checks_link_guard), so a consent record cannot be forged from the app.
-- * A finished link row is deleted 12 months later (purge_expired_loan_checks,
--   run by cron job 18 after sweep_premium_lapses).

begin;

alter table public.loan_checks
  alter column outcome drop not null,
  add column if not exists source text not null default 'in_person',
  add column if not exists link_token_hash text,
  add column if not exists link_car jsonb,
  add column if not exists link_sent_at timestamptz,
  add column if not exists opened_at timestamptz,
  add column if not exists consent_at timestamptz,
  add column if not exists consent_version text,
  add column if not exists marketing_consent boolean,
  add column if not exists started_at timestamptz,
  add column if not exists last_seen_at timestamptz,
  add column if not exists last_step text,
  add column if not exists completed_at timestamptz,
  add column if not exists buyer_lang text,
  add column if not exists monthly integer,
  add column if not exists dsr numeric,
  add column if not exists band text,
  add column if not exists docs text[],
  add column if not exists docs_received text[] not null default '{}',
  add column if not exists delete_after timestamptz;

alter table public.loan_checks
  add constraint loan_checks_source_check check (source in ('in_person', 'link')),
  add constraint loan_checks_outcome_present check (outcome is not null or source = 'link'),
  add constraint loan_checks_last_step_check check (last_step is null or last_step in ('opened', 'consent', 'pay', 'record', 'car', 'result')),
  add constraint loan_checks_buyer_lang_check check (buyer_lang is null or buyer_lang in ('en', 'ms')),
  add constraint loan_checks_band_check check (band is null or band in ('comfortable', 'tight', 'heavy')),
  add constraint loan_checks_dsr_check check (dsr is null or (dsr >= 0 and dsr < 100)),
  add constraint loan_checks_docs_len check (coalesce(array_length(docs, 1), 0) <= 20 and coalesce(array_length(docs_received, 1), 0) <= 20);

create unique index if not exists loan_checks_link_token_hash_key on public.loan_checks (link_token_hash) where link_token_hash is not null;
create index if not exists loan_checks_delete_after_idx on public.loan_checks (delete_after) where delete_after is not null;

-- Link + consent columns: only the functions below (they set app.loan_link).
create or replace function public.loan_checks_link_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(current_setting('app.loan_link', true), '') = '1' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.source := 'in_person';
    new.link_token_hash := null; new.link_car := null; new.link_sent_at := null;
    new.opened_at := null; new.consent_at := null; new.consent_version := null;
    new.marketing_consent := null; new.started_at := null; new.last_seen_at := null;
    new.last_step := null; new.completed_at := null; new.buyer_lang := null;
    new.delete_after := null;
  else
    new.source := old.source;
    new.link_token_hash := old.link_token_hash; new.link_car := old.link_car; new.link_sent_at := old.link_sent_at;
    new.opened_at := old.opened_at; new.consent_at := old.consent_at; new.consent_version := old.consent_version;
    new.marketing_consent := old.marketing_consent; new.started_at := old.started_at; new.last_seen_at := old.last_seen_at;
    new.last_step := old.last_step; new.completed_at := old.completed_at; new.buyer_lang := old.buyer_lang;
    new.delete_after := old.delete_after;
  end if;
  if new.outcome is null and new.source <> 'link' then
    raise exception 'outcome_required';
  end if;
  return new;
end $$;

drop trigger if exists trg_loan_checks_link_guard on public.loan_checks;
create trigger trg_loan_checks_link_guard before insert or update on public.loan_checks
  for each row execute function public.loan_checks_link_guard();

-- 1. The salesman makes (or replaces) the link for one of THEIR leads. Returns
--    the plain token once; a new link replaces the old one.
create or replace function public.loan_check_link_create(p_lead_id uuid, p_car_label text default null, p_price numeric default null)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_lead record;
  v_car record;
  v_label text;
  v_price numeric;
  v_photo text;
  v_token text;
  v_has boolean := false;
begin
  if v_uid is null or not public.is_active_salesman() then raise exception 'not_allowed'; end if;
  select id, salesman_id, buyer_name, car_listing_id into v_lead from public.leads where id = p_lead_id;
  if v_lead.id is null or v_lead.salesman_id is distinct from v_uid then raise exception 'not_allowed'; end if;
  if (select count(*) from public.loan_checks where salesman_id = v_uid and link_sent_at > now() - interval '1 day') >= 50 then
    raise exception 'too_many';
  end if;

  if v_lead.car_listing_id is not null then
    select year, brand, model, variant, selling_price, images into v_car
      from public.car_listings where id = v_lead.car_listing_id and status <> 'archived';
    v_has := found and coalesce(v_car.selling_price, 0) > 0;
  end if;
  if v_has then
    v_label := concat_ws(' ', v_car.year::text, v_car.brand, v_car.model, nullif(v_car.variant, ''));
    v_price := v_car.selling_price;
    v_photo := (select x from unnest(v_car.images) x where coalesce(x, '') <> '' limit 1);
  else
    -- A dealer's car on a broker lead has no car on the lead: the salesman's
    -- screen sends the label and price it already shows.
    v_label := left(nullif(btrim(coalesce(p_car_label, '')), ''), 80);
    v_price := p_price;
  end if;
  if v_label is null or v_price is null or v_price <= 0 or v_price > 5000000 then raise exception 'no_car'; end if;

  v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  perform set_config('app.loan_link', '1', true);
  insert into public.loan_checks (salesman_id, dealer_id, lead_id, listing_id, buyer_name, answers, outcome, source,
    link_token_hash, link_car, link_sent_at)
  values (v_uid, public.get_my_dealer_id(), v_lead.id, v_lead.car_listing_id, v_lead.buyer_name, '{}'::jsonb, null, 'link',
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    jsonb_build_object('label', v_label, 'price', round(v_price), 'photo', v_photo), now())
  on conflict (lead_id) do update set
    source = 'link', link_token_hash = excluded.link_token_hash, link_car = excluded.link_car,
    link_sent_at = now(), opened_at = null, consent_at = null, consent_version = null, marketing_consent = null,
    started_at = null, last_seen_at = null, last_step = null, completed_at = null, delete_after = null,
    listing_id = coalesce(excluded.listing_id, public.loan_checks.listing_id);
  return v_token;
end $$;

-- 2. What the buyer's page shows. Pure read; anyone holding the token.
create or replace function public.loan_check_link_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare r record;
begin
  if p_token is null or length(p_token) not between 20 and 64 then return jsonb_build_object('status', 'invalid'); end if;
  select lc.completed_at, lc.link_sent_at, lc.link_car, lc.buyer_lang,
         coalesce(nullif(p.full_name, ''), nullif(p.site_name, ''), p.dealership) as seller_name,
         p.avatar_url, coalesce(nullif(p.city, ''), nullif(p.state, '')) as area,
         coalesce(p.is_active, true) as active
    into r
    from public.loan_checks lc join public.profiles p on p.id = lc.salesman_id
   where lc.link_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found or not r.active or r.link_sent_at < now() - interval '30 days' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if r.completed_at is not null then
    return jsonb_build_object('status', 'done', 'seller', jsonb_build_object('name', r.seller_name), 'lang', r.buyer_lang);
  end if;
  return jsonb_build_object(
    'status', 'open',
    'seller', jsonb_build_object('name', r.seller_name, 'photo', r.avatar_url, 'area', r.area),
    'car', jsonb_build_object('label', r.link_car->>'label', 'price', (r.link_car->>'price')::numeric, 'photo', r.link_car->>'photo'),
    'lang', r.buyer_lang);
end $$;

-- 3. The page says how far the buyer got (opened, consent, each step).
create or replace function public.loan_check_link_progress(p_token text, p_step text, p_lang text default null, p_marketing boolean default null)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_token is null or length(p_token) not between 20 and 64
     or p_step not in ('opened', 'consent', 'pay', 'record', 'car', 'result') then return; end if;
  perform set_config('app.loan_link', '1', true);
  update public.loan_checks set
    opened_at = coalesce(opened_at, now()),
    last_seen_at = now(),
    consent_at = case when p_step = 'consent' then coalesce(consent_at, now()) else consent_at end,
    consent_version = case when p_step = 'consent' then '2026-12-11' else consent_version end,
    marketing_consent = case when p_step = 'consent' then coalesce(p_marketing, false) else marketing_consent end,
    started_at = case when p_step in ('pay', 'record', 'car', 'result') then coalesce(started_at, now()) else started_at end,
    last_step = case when p_step = 'opened' and last_step is not null then last_step else p_step end,
    buyer_lang = case when p_lang in ('en', 'ms') then p_lang else buyer_lang end
  where link_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and completed_at is null and link_sent_at > now() - interval '30 days';
end $$;

-- 4. The result, from api/enquiry.js only (server key). Tells the salesman.
create or replace function public.loan_check_link_submit(
  p_token text, p_answers jsonb, p_outcome text, p_fix_count integer, p_monthly integer,
  p_dsr numeric, p_band text, p_docs text[], p_lang text, p_marketing boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  perform set_config('app.loan_link', '1', true);
  update public.loan_checks set
    answers = coalesce(p_answers, '{}'::jsonb), outcome = p_outcome, fix_count = greatest(coalesce(p_fix_count, 0), 0),
    monthly = p_monthly, dsr = p_dsr, band = p_band, docs = p_docs, docs_received = '{}',
    buyer_lang = case when p_lang in ('en', 'ms') then p_lang else buyer_lang end,
    marketing_consent = coalesce(p_marketing, marketing_consent, false),
    opened_at = coalesce(opened_at, now()), consent_at = coalesce(consent_at, now()),
    consent_version = coalesce(consent_version, '2026-12-11'),
    started_at = coalesce(started_at, now()), last_seen_at = now(), last_step = 'result',
    completed_at = now(), delete_after = now() + interval '12 months'
  where link_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and completed_at is null and link_sent_at > now() - interval '30 days'
  returning salesman_id, lead_id, buyer_name into r;
  if not found then raise exception 'link_not_open'; end if;

  -- No income figure in the push: the title says who, the body what to do.
  insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
  values (r.salesman_id, 'loan_check_done',
    'Loan check done: ' || coalesce(nullif(btrim(r.buyer_name), ''), 'your buyer'),
    case p_outcome
      when 'ready' then 'Nothing blocking. Ask for the documents and start the bank application.'
      when 'hold' then 'Not ready for a bank yet. Open the lead to see why.'
      else 'Fix ' || greatest(coalesce(p_fix_count, 1), 1) || ' thing' || case when coalesce(p_fix_count, 1) = 1 then '' else 's' end || ' before applying. Open the lead to see what.'
    end,
    r.lead_id);
end $$;

-- 5. Twelve months after a link check is finished, it is deleted.
create or replace function public.purge_expired_loan_checks()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.loan_checks where delete_after is not null and delete_after < now();
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.loan_check_link_create(uuid, text, numeric) from public, anon;
grant execute on function public.loan_check_link_create(uuid, text, numeric) to authenticated;
revoke all on function public.loan_check_link_get(text) from public;
grant execute on function public.loan_check_link_get(text) to anon, authenticated, service_role;
revoke all on function public.loan_check_link_progress(text, text, text, boolean) from public;
grant execute on function public.loan_check_link_progress(text, text, text, boolean) to anon, authenticated;
revoke all on function public.loan_check_link_submit(text, jsonb, text, integer, integer, numeric, text, text[], text, boolean) from public, anon, authenticated;
grant execute on function public.loan_check_link_submit(text, jsonb, text, integer, integer, numeric, text, text[], text, boolean) to service_role;
revoke all on function public.purge_expired_loan_checks() from public, anon, authenticated;
revoke all on function public.loan_checks_link_guard() from public, anon, authenticated;

select cron.alter_job(18, command := 'select public.sweep_premium_lapses(); select public.purge_expired_loan_checks();');

commit;
