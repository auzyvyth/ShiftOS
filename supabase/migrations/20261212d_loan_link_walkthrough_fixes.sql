-- Loan check walkthrough fixes (owner, 2026-12-12: "fix it").
-- 1. A new link on a lead that already has a result used to clear the consent
--    date, finished date and delete date but KEEP the answers (income): data
--    with no consent record that would never be purged. A new link now clears
--    the old answers and result too (the seller's screen asks first).
-- 2. The buyer page gets the seller's public page name (slug) + whether they
--    have WhatsApp, for a "WhatsApp <seller>" button that goes through /api/wa
--    (the number itself never reaches the page, CDP-3).
-- 3. An in-person check (the seller types the answers) had no delete date, so
--    it was never purged. It now gets 12 months from the last time its answers
--    changed, like a link check. Existing rows get 12 months from today.
-- 4. The "loan check done" push follows the seller's own BM/EN switch
--    (auth user_metadata.lang, set by useLanguageAccountSync); none = Malay,
--    the app's default. Display only, never trusted for access.

begin;

create or replace function public.loan_check_link_create(p_lead_id uuid, p_car_label text default null, p_price numeric default null)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_lead record;
  v_car jsonb;
  v_label text;
  v_price numeric;
  v_token text;
begin
  if v_uid is null or not public.is_active_salesman() then raise exception 'not_allowed'; end if;
  select id, salesman_id, buyer_name, car_listing_id into v_lead from public.leads where id = p_lead_id;
  if v_lead.id is null or v_lead.salesman_id is distinct from v_uid then raise exception 'not_allowed'; end if;
  if (select count(*) from public.loan_checks where salesman_id = v_uid and link_sent_at > now() - interval '1 day') >= 50 then
    raise exception 'too_many';
  end if;

  v_car := public._loan_link_car(v_lead.id);
  if v_car ? 'pick_variant' then raise exception 'pick_variant'; end if;
  if v_car is null then
    -- A dealer's car on a broker lead has no car on the lead: the salesman's
    -- screen sends the label and price it already shows.
    v_label := left(nullif(btrim(coalesce(p_car_label, '')), ''), 80);
    v_price := p_price;
    if v_label is null or v_price is null or v_price <= 0 or v_price > 5000000 then raise exception 'no_car'; end if;
    v_car := jsonb_build_object('label', v_label, 'price', round(v_price), 'photo', null);
  elsif (v_car->>'price')::numeric > 5000000 then
    raise exception 'no_car';
  end if;

  v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  perform set_config('app.loan_link', '1', true);
  insert into public.loan_checks (salesman_id, dealer_id, lead_id, listing_id, buyer_name, answers, outcome, source,
    link_token_hash, link_car, link_sent_at)
  values (v_uid, public.get_my_dealer_id(), v_lead.id, v_lead.car_listing_id, v_lead.buyer_name, '{}'::jsonb, null, 'link',
    encode(extensions.digest(v_token, 'sha256'), 'hex'), v_car, now())
  on conflict (lead_id) do update set
    source = 'link', link_token_hash = excluded.link_token_hash, link_car = excluded.link_car,
    link_sent_at = now(), opened_at = null, consent_at = null, consent_version = null, marketing_consent = null,
    started_at = null, last_seen_at = null, last_step = null, completed_at = null, delete_after = null,
    -- A new link is a new check: the old answers and result go too, so income
    -- never sits on a row with no consent record and no delete date.
    answers = '{}'::jsonb, outcome = null, fix_count = 0, monthly = null, dsr = null, band = null,
    docs = null, docs_received = '{}', buyer_lang = null,
    listing_id = coalesce(excluded.listing_id, public.loan_checks.listing_id);
  return v_token;
end $$;

create or replace function public.loan_check_link_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare r record; v_car jsonb;
begin
  if p_token is null or length(p_token) not between 20 and 64 then return jsonb_build_object('status', 'invalid'); end if;
  select lc.lead_id, lc.completed_at, lc.link_sent_at, lc.link_car, lc.buyer_lang,
         coalesce(nullif(p.full_name, ''), nullif(p.site_name, ''), p.dealership) as seller_name,
         p.avatar_url, coalesce(nullif(p.city, ''), nullif(p.state, '')) as area,
         case when p.role = 'salesman' then p.slug end as seller_slug,
         coalesce(nullif(btrim(p.whatsapp_number), ''), nullif(btrim(p.phone), '')) is not null as has_wa,
         coalesce(p.is_active, true) as active
    into r
    from public.loan_checks lc join public.profiles p on p.id = lc.salesman_id
   where lc.link_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found or not r.active or r.link_sent_at < now() - interval '30 days' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if r.completed_at is not null then
    return jsonb_build_object('status', 'done', 'lang', r.buyer_lang,
      'seller', jsonb_build_object('name', r.seller_name, 'slug', r.seller_slug, 'has_whatsapp', r.has_wa));
  end if;
  -- The lead's car as it is NOW (a variant picked after the link went out).
  v_car := public._loan_link_car(r.lead_id);
  if v_car is null or v_car ? 'pick_variant' then v_car := r.link_car; end if;
  return jsonb_build_object(
    'status', 'open',
    'seller', jsonb_build_object('name', r.seller_name, 'photo', r.avatar_url, 'area', r.area,
      'slug', r.seller_slug, 'has_whatsapp', r.has_wa),
    'car', jsonb_build_object('label', v_car->>'label', 'price', (v_car->>'price')::numeric,
      'photo', coalesce(v_car->>'photo', r.link_car->>'photo')),
    'lang', r.buyer_lang);
end $$;

revoke all on function public.loan_check_link_create(uuid, text, numeric) from public, anon;
grant execute on function public.loan_check_link_create(uuid, text, numeric) to authenticated;
revoke all on function public.loan_check_link_get(text) from public;
grant execute on function public.loan_check_link_get(text) to anon, authenticated, service_role;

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
    new.delete_after := now() + interval '12 months';
  else
    new.source := old.source;
    new.link_token_hash := old.link_token_hash; new.link_car := old.link_car; new.link_sent_at := old.link_sent_at;
    new.opened_at := old.opened_at; new.consent_at := old.consent_at; new.consent_version := old.consent_version;
    new.marketing_consent := old.marketing_consent; new.started_at := old.started_at; new.last_seen_at := old.last_seen_at;
    new.last_step := old.last_step; new.completed_at := old.completed_at; new.buyer_lang := old.buyer_lang;
    new.delete_after := case
      when old.source = 'in_person' and new.answers is distinct from old.answers then now() + interval '12 months'
      when old.source = 'in_person' then coalesce(old.delete_after, now() + interval '12 months')
      else old.delete_after end;
  end if;
  if new.outcome is null and new.source <> 'link' then
    raise exception 'outcome_required';
  end if;
  return new;
end $$;

-- Existing in-person checks: 12 months from today (the guard is bypassed for this one write).
select set_config('app.loan_link', '1', true);
update public.loan_checks set delete_after = now() + interval '12 months'
  where source = 'in_person' and delete_after is null;
select set_config('app.loan_link', '', true);

create or replace function public.loan_check_link_submit(
  p_token text, p_answers jsonb, p_outcome text, p_fix_count integer, p_monthly integer,
  p_dsr numeric, p_band text, p_docs text[], p_lang text, p_marketing boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare r record; v_en boolean; v_name text; v_n integer;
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

  -- The seller's own language switch; nothing set = Malay (the app default).
  select coalesce(u.raw_user_meta_data->>'lang', '') = 'en' into v_en from auth.users u where u.id = r.salesman_id;
  v_en := coalesce(v_en, false);
  v_name := nullif(btrim(r.buyer_name), '');
  v_n := greatest(coalesce(p_fix_count, 1), 1);

  -- No income figure in the push: the title says who, the body what to do.
  insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
  values (r.salesman_id, 'loan_check_done',
    case when v_en then 'Loan check done: ' || coalesce(v_name, 'your buyer')
         else 'Semakan loan siap: ' || coalesce(v_name, 'pembeli') end,
    case when v_en then
      case p_outcome
        when 'ready' then 'Nothing blocking. Ask for the documents and start the bank application.'
        when 'hold' then 'Not ready for a bank yet. Open the lead to see why.'
        else 'Fix ' || v_n || ' thing' || case when v_n = 1 then '' else 's' end || ' before applying. Open the lead to see what.'
      end
    else
      case p_outcome
        when 'ready' then 'Tiada halangan. Minta dokumen dan mula permohonan bank.'
        when 'hold' then 'Belum sedia untuk bank lagi. Buka lead untuk tengok sebab.'
        else v_n || ' perkara perlu dibetulkan dulu sebelum mohon. Buka lead untuk tengok.'
      end
    end,
    r.lead_id);
end $$;

revoke all on function public.loan_check_link_submit(text, jsonb, text, integer, integer, numeric, text, text[], text, boolean) from public, anon, authenticated;
grant execute on function public.loan_check_link_submit(text, jsonb, text, integer, integer, numeric, text, text[], text, boolean) to service_role;
revoke all on function public.loan_checks_link_guard() from public, anon, authenticated;

commit;
