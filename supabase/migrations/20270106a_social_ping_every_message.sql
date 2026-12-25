-- SEEN-TICKS (2026-12-25, owner: "make sure every notification comes in and actually pops up").
-- QUEUED: not applied. Apply only on the owner's yes, 00:00-09:00 MYT, nobody live.
--
-- Before: a Facebook / Instagram buyer writing again pinged the seller only if the seller had
-- answered since, or after 12 quiet hours (social_lead_followup), and a buying-word message within
-- 12 hours of the last one never pinged (social_lead_ingest). So most follow-up messages were silent.
-- After: every message pings, like WhatsApp. The only hold: no second ping while an UNREAD ping for
-- the same lead is under 2 minutes old (a buyer sending five lines in a row rings once, not five).
-- The ping text now says "Buka chat" because the alert opens the chat itself (SalesmanPremium openNotif).
-- Everything else in both functions is copied unchanged from the live database (pg_get_functiondef, 25 Dec 2026).
-- Callers: supabase/functions/zernio-webhook/index.ts. Rights: unchanged (CREATE OR REPLACE keeps grants).

create or replace function public.social_ping_held(p_seller uuid, p_lead uuid)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public'
as $$
  select exists (select 1 from public.salesman_notifications
                  where salesman_id = p_seller and type = 'social_lead' and ref_id = p_lead
                    and is_read = false and created_at > now() - interval '2 minutes');
$$;
revoke all on function public.social_ping_held(uuid, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.social_lead_followup(p_seller uuid, p_platform text, p_person text, p_conversation text, p_account text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_row       public.social_leads;
  v_net       text;
begin
  if not exists (select 1 from public.profiles pr
                   join public.seller_autopost_settings s on s.seller_id = pr.id
                  where pr.id = p_seller and pr.dealer_id is null and s.social_inbox) then
    return 'none';
  end if;
  select s.* into v_row from public.social_leads s
    join public.leads l on l.id = s.lead_id and coalesce(l.is_deleted, false) = false
   where s.seller_id = p_seller and s.platform = p_platform and s.person_key = p_person;
  if v_row.id is null then return 'none'; end if;

  update public.social_leads set
    conversation_id = coalesce(left(nullif(p_conversation, ''), 200), conversation_id),
    account_id = coalesce(account_id, left(nullif(p_account, ''), 64)),
    last_at = now()
  where id = v_row.id;

  -- Every message pings, except a burst: one unread ping under 2 minutes old already covers it.
  if public.social_ping_held(p_seller, v_row.lead_id) then return 'seen'; end if;
  v_net := case p_platform when 'instagram' then 'Instagram' else 'Facebook' end;
  insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
  values (p_seller, 'social_lead', 'Mesej baharu di ' || v_net, 'Pembeli menghantar mesej. Buka chat untuk membalas.', v_row.lead_id);
  return 'ping';
end $function$;

CREATE OR REPLACE FUNCTION public.social_lead_ingest(p_seller uuid, p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_platform text := p->>'platform';
  v_person   text := left(btrim(coalesce(p->>'person', '')), 120);
  v_name     text := nullif(left(btrim(coalesce(p->>'name', '')), 120), '');
  v_car      uuid;
  v_car_name text;
  v_row      public.social_leads;
  v_lead     uuid;
  v_alive    boolean := false;
  v_net      text;
begin
  if v_platform not in ('facebook','instagram') or v_person = '' or coalesce(p->>'kind','') not in ('comment','dm') then
    return 'off';
  end if;
  if not exists (select 1 from public.profiles pr
                   join public.seller_autopost_settings s on s.seller_id = pr.id
                  where pr.id = p_seller and pr.dealer_id is null and s.social_inbox) then
    return 'off';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_seller::text || v_platform || v_person, 0));

  -- The car only if it is this seller's own.
  select c.id, nullif(btrim(concat_ws(' ', c.brand, c.model)), '') into v_car, v_car_name
    from public.car_listings c
   where c.id = nullif(p->>'car_id', '')::uuid and c.dealer_id = p_seller;
  v_net := case v_platform when 'instagram' then 'Instagram' else 'Facebook' end;

  select * into v_row from public.social_leads
   where seller_id = p_seller and platform = v_platform and person_key = v_person;
  if v_row.id is not null then
    select true into v_alive from public.leads where id = v_row.lead_id and coalesce(is_deleted, false) = false;
  end if;

  if not coalesce(v_alive, false) then
    -- Spam guard: at most 30 new social leads per seller per day.
    if (select count(*) from public.social_leads where seller_id = p_seller and created_at > now() - interval '24 hours') >= 30 then
      return 'cap';
    end if;
    insert into public.leads (dealer_id, salesman_id, buyer_name, car_listing_id, stage, lead_source, is_deleted)
    values (p_seller, p_seller, coalesce(v_name, left('@' || nullif(p->>'handle', ''), 120), v_net), v_car, 'new', v_platform, false)
    returning id into v_lead;
    delete from public.social_leads where id = v_row.id;
    insert into public.social_leads (seller_id, lead_id, platform, person_key, handle, kind, message, link,
                                     account_id, conversation_id, comment_id, post_id)
    values (p_seller, v_lead, v_platform, v_person, left(p->>'handle', 120), p->>'kind', left(p->>'message', 500), left(p->>'link', 500),
            left(p->>'account_id', 64), left(p->>'conversation_id', 200), left(p->>'comment_id', 200), left(p->>'post_id', 200));
  else
    v_lead := v_row.lead_id;
    update public.social_leads set
      kind = p->>'kind',
      message = left(p->>'message', 500),
      link = coalesce(left(p->>'link', 500), link),
      handle = coalesce(left(p->>'handle', 120), handle),
      account_id = coalesce(left(p->>'account_id', 64), account_id),
      conversation_id = coalesce(left(p->>'conversation_id', 200), conversation_id),
      comment_id = coalesce(left(p->>'comment_id', 200), comment_id),
      post_id = coalesce(left(p->>'post_id', 200), post_id),
      last_at = now()
    where id = v_row.id;
    update public.leads set car_listing_id = coalesce(car_listing_id, v_car), updated_at = now() where id = v_lead;
    -- A burst (an unread ping for this buyer under 2 minutes old) rings once, not again.
    if public.social_ping_held(p_seller, v_lead) then return 'seen'; end if;
  end if;

  insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
  values (p_seller, 'social_lead', 'Pertanyaan dari ' || v_net,
          case when v_car_name is not null then 'Seseorang bertanya tentang ' || v_car_name || '. Buka chat untuk membalas.'
               else 'Seseorang bertanya tentang kereta anda. Buka chat untuk membalas.' end,
          v_lead);
  return case when coalesce(v_alive, false) then 'seen' else 'new' end;
end $function$;
