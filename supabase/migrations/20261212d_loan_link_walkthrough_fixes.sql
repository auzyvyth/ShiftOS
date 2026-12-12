-- Loan check walkthrough fixes (owner, 2026-12-12: "fix it").
-- 1. A new link on a lead that already has a result used to clear the consent
--    date, finished date and delete date but KEEP the answers (income): data
--    with no consent record that would never be purged. A new link now clears
--    the old answers and result too (the seller's screen asks first).
-- 2. The buyer page gets the seller's public page name (slug) + whether they
--    have WhatsApp, for a "WhatsApp <seller>" button that goes through /api/wa
--    (the number itself never reaches the page, CDP-3).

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

commit;
