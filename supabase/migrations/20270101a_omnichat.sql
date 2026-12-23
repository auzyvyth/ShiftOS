-- OMNICHAT (2026-12-23): a seller reads and answers a Facebook / Instagram lead inside Drevo.
--
-- NOT APPLIED. Waits for the owner's word and the 00:00-09:00 MYT window. Needs 20261231a first.
-- No message text is added to the database: a conversation is read from Zernio each time it is
-- opened (supabase/functions/zernio-seller/inbox.ts).
--
-- What it changes:
--   1. social_leads.private_replied_at   the one DM a comment allows was sent from Drevo.
--   2. social_lead_replied()             also remembers the conversation id of the person answered.
--   3. social_lead_followup()            a person who is ALREADY a lead writes again without a
--                                        buying word: note the conversation and the time (not the
--                                        words) and tell the seller. Anyone else: nothing happens.
--
-- How it connects:
--   zernio-webhook -> social_lead_followup() / social_lead_replied()
--   zernio-seller (inbox.ts, service role) -> reads social_leads, sets private_replied_at
--   src/components/chat/social/*.js -> reads social_leads (the seller's own rows, RLS of 20261231a)
-- Safe to run twice. Rollback at the bottom.
begin;

alter table public.social_leads add column if not exists private_replied_at timestamptz;

create or replace function public.social_lead_replied(p_seller uuid, p_platform text, p_person text, p_conversation text, p_comment text)
returns int
language plpgsql security definer set search_path = pg_catalog, public as $$
declare n int;
begin
  update public.leads l
     set last_contacted_at = now(), first_response_at = coalesce(l.first_response_at, now()), updated_at = now()
   where coalesce(l.is_deleted, false) = false
     and l.id in (select s.lead_id from public.social_leads s
                   where s.seller_id = p_seller and s.platform = p_platform
                     and (s.person_key = p_person or s.conversation_id = p_conversation or s.comment_id = p_comment));
  get diagnostics n = row_count;
  -- Only by person: the person key is what ties a conversation to this buyer.
  if coalesce(p_person, '') <> '' and coalesce(p_conversation, '') <> '' then
    update public.social_leads set conversation_id = left(p_conversation, 200)
     where seller_id = p_seller and platform = p_platform and person_key = p_person and conversation_id is null;
  end if;
  return n;
end $$;
revoke all on function public.social_lead_replied(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.social_lead_replied(uuid, text, text, text, text) to service_role;

-- Returns 'none' (not a lead: nothing stored) | 'seen' | 'ping'.
create or replace function public.social_lead_followup(p_seller uuid, p_platform text, p_person text, p_conversation text, p_account text)
returns text
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_row       public.social_leads;
  v_contacted timestamptz;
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
  select last_contacted_at into v_contacted from public.leads where id = v_row.lead_id;

  update public.social_leads set
    conversation_id = coalesce(left(nullif(p_conversation, ''), 200), conversation_id),
    account_id = coalesce(account_id, left(nullif(p_account, ''), 64)),
    last_at = now()
  where id = v_row.id;

  -- Ping when this is the first message since the seller answered, or after 12 quiet hours.
  if not (coalesce(v_contacted >= v_row.last_at, false) or v_row.last_at < now() - interval '12 hours') then
    return 'seen';
  end if;
  v_net := case p_platform when 'instagram' then 'Instagram' else 'Facebook' end;
  insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
  values (p_seller, 'social_lead', 'Mesej baharu di ' || v_net, 'Pembeli menghantar mesej. Buka lead untuk membalas.', v_row.lead_id);
  return 'ping';
end $$;
revoke all on function public.social_lead_followup(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.social_lead_followup(uuid, text, text, text, text) to service_role;

commit;

-- Rollback:
--   drop function if exists public.social_lead_followup(uuid, text, text, text, text);
--   alter table public.social_leads drop column if exists private_replied_at;
--   then run the social_lead_replied() block of 20261231a again.
