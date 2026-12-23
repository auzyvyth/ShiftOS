-- SOCIAL-INBOX (2026-12-23): comments and DMs on a seller's own Facebook Page / Instagram show up
-- in Leads ("Inbox to Leads", Seller Pro). Owner picks: only messages with buying words are saved,
-- the seller replies in Instagram / Facebook, TikTok later, unanswered ones deleted after 90 days.
--
-- NOT APPLIED. Waits for the owner's word and the 00:00-09:00 MYT window. Needs 20261228a.
-- Safe either way round with the edge function: without this, zernio-webhook ignores the events
-- and the app hides the switch.
--
-- What it adds:
--   1. leads.lead_source also allows 'facebook' and 'instagram' (only the functions below write them).
--   2. seller_autopost_settings.social_inbox   the seller's switch, DEFAULT OFF (it reads messages).
--   3. set_seller_social_inbox(p_on)           the one write path for the switch. Caller = auth.uid().
--   4. social_leads                            one row per person per network per seller: what they
--                                              wrote, the car, and the ids needed to reply later.
--                                              Read: the seller's own rows (RLS). Write: service role.
--   5. social_lead_ingest() / social_lead_replied()   called only by zernio-webhook (service role).
--   6. social_leads_purge() + daily cron 'social-leads-purge' (3:15 AM MYT): 90-day delete.
--
-- How it connects:
--   Zernio webhook -> supabase/functions/zernio-webhook (rules in _shared/socialInbox.js)
--     -> social_lead_ingest() -> leads + social_leads + salesman_notifications ('social_lead',
--        whose existing trigger sends the push)
--   src/components/autopost/SocialInboxCard.jsx -> reads social_inbox, calls set_seller_social_inbox()
--   src/components/chat/ChatSheet.jsx + social/useSocialThread.js -> read social_leads for a lead's chat
-- Safe to run twice. Rollback at the bottom.
begin;

alter table public.leads drop constraint if exists leads_lead_source_check;
alter table public.leads add constraint leads_lead_source_check check (lead_source = any (array[
  'walk_in','whatsapp','referral','drevo_enquiry','enquiry','manual','chat','find_me','facebook','instagram']::text[]));

alter table public.seller_autopost_settings
  add column if not exists social_inbox boolean not null default false;

create or replace function public.set_seller_social_inbox(p_on boolean)
returns public.seller_autopost_settings
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  me uuid := auth.uid();
  r  public.seller_autopost_settings;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  -- Same rule as set_seller_autopost: a solo seller's own account.
  if not exists (select 1 from public.profiles where id = me and dealer_id is null) then
    raise exception 'not_allowed';
  end if;
  insert into public.seller_autopost_settings as s (seller_id, social_inbox, updated_at)
  values (me, coalesce(p_on, false), now())
  on conflict (seller_id) do update set social_inbox = excluded.social_inbox, updated_at = now()
  returning * into r;
  return r;
end $$;
revoke all on function public.set_seller_social_inbox(boolean) from public, anon;
grant execute on function public.set_seller_social_inbox(boolean) to authenticated;

create table if not exists public.social_leads (
  id              uuid primary key default gen_random_uuid(),
  seller_id       uuid not null references public.profiles(id) on delete cascade,
  lead_id         uuid not null references public.leads(id) on delete cascade,
  platform        text not null check (platform in ('facebook','instagram')),
  person_key      text not null check (length(person_key) between 1 and 120),
  handle          text check (length(handle) <= 120),
  kind            text not null check (kind in ('comment','dm')),
  message         text check (length(message) <= 500),
  link            text check (length(link) <= 500 and link like 'https://%'),
  -- Zernio's ids, kept so a reply from inside Drevo can be built later without a new table.
  account_id      text check (length(account_id) <= 64),
  conversation_id text check (length(conversation_id) <= 200),
  comment_id      text check (length(comment_id) <= 200),
  post_id         text check (length(post_id) <= 200),
  created_at      timestamptz not null default now(),
  last_at         timestamptz not null default now(),
  constraint social_leads_person unique (seller_id, platform, person_key)
);
create index if not exists social_leads_lead on public.social_leads (lead_id);
alter table public.social_leads enable row level security;
drop policy if exists social_leads_own on public.social_leads;
create policy social_leads_own on public.social_leads
  for select to authenticated using (seller_id = auth.uid());
revoke all on public.social_leads from anon;
revoke insert, update, delete on public.social_leads from authenticated;

-- One incoming comment or DM. p = {platform, person, name, handle, kind, message, link, car_id,
-- account_id, conversation_id, comment_id, post_id}. Returns 'new' | 'seen' | 'off' | 'cap'.
-- The same event delivered twice changes nothing the second time, apart from last_at.
create or replace function public.social_lead_ingest(p_seller uuid, p jsonb)
returns text
language plpgsql security definer set search_path = pg_catalog, public as $$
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
    -- A buyer writing again within 12 hours does not ping the seller again.
    if v_row.last_at > now() - interval '12 hours' then return 'seen'; end if;
  end if;

  insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
  values (p_seller, 'social_lead', 'Pertanyaan dari ' || v_net,
          case when v_car_name is not null then 'Seseorang bertanya tentang ' || v_car_name || '. Buka Lead untuk membalas.'
               else 'Seseorang bertanya tentang kereta anda. Buka Lead untuk membalas.' end,
          v_lead);
  return case when coalesce(v_alive, false) then 'seen' else 'new' end;
end $$;
revoke all on function public.social_lead_ingest(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.social_lead_ingest(uuid, jsonb) to service_role;

-- The seller answered in Instagram / Facebook: note the contact, so the 90-day delete leaves the
-- lead alone. Matched by person, conversation, or the comment they replied to.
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
  return n;
end $$;
revoke all on function public.social_lead_replied(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.social_lead_replied(uuid, text, text, text, text) to service_role;

-- Daily clean-up.
--   A lead the seller deleted: the buyer's words and name go.
--   A lead nobody answered or worked on, silent for 90 days: the whole lead goes.
create or replace function public.social_leads_purge()
returns int
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  gone uuid[];
  old  uuid[];
begin
  select coalesce(array_agg(distinct s.lead_id), '{}') into gone
    from public.social_leads s join public.leads l on l.id = s.lead_id
   where l.is_deleted;
  update public.leads set buyer_name = null where id = any(gone);
  delete from public.social_leads where lead_id = any(gone);

  select coalesce(array_agg(l.id), '{}') into old
    from public.leads l join public.social_leads s on s.lead_id = l.id
   where s.last_at < now() - interval '90 days'
     and l.lead_source in ('facebook','instagram')
     and l.stage = 'new'
     and l.last_contacted_at is null and l.follow_up_at is null
     and coalesce(l.phone, '') = '' and coalesce(l.buyer_email, '') = '' and coalesce(l.notes, '') = ''
     and not exists (select 1 from public.lead_activities x where x.lead_id = l.id)
     and not exists (select 1 from public.appointments x where x.lead_id = l.id)
     and not exists (select 1 from public.chat_threads x where x.lead_id = l.id)
     and not exists (select 1 from public.loan_checks x where x.lead_id = l.id)
     and not exists (select 1 from public.loan_applications x where x.lead_id = l.id)
     and not exists (select 1 from public.loan_submissions x where x.lead_id = l.id)
     and not exists (select 1 from public.trade_ins x where x.lead_id = l.id)
     and not exists (select 1 from public.deal_financing x where x.lead_id = l.id)
     and not exists (select 1 from public.service_packages x where x.lead_id = l.id)
     and not exists (select 1 from public.ai_followup_suggestions x where x.lead_id = l.id)
     and not exists (select 1 from public.ai_wa_reply_logs x where x.lead_id = l.id);

  delete from public.salesman_notifications where type = 'social_lead' and ref_id = any(gone || old);
  delete from public.leads where id = any(old);  -- social_leads rows go with them (cascade)
  return cardinality(gone) + cardinality(old);
end $$;
revoke all on function public.social_leads_purge() from public, anon, authenticated;
grant execute on function public.social_leads_purge() to service_role;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'social-leads-purge') then perform cron.unschedule('social-leads-purge'); end if;
end $$;
select cron.schedule('social-leads-purge', '15 19 * * *', $cron$ select public.social_leads_purge(); $cron$);

commit;

-- Rollback:
--   select cron.unschedule('social-leads-purge');
--   drop function if exists public.social_leads_purge();
--   drop function if exists public.social_lead_replied(uuid, text, text, text, text);
--   drop function if exists public.social_lead_ingest(uuid, jsonb);
--   drop function if exists public.set_seller_social_inbox(boolean);
--   drop table if exists public.social_leads;
--   alter table public.seller_autopost_settings drop column if exists social_inbox;
--   (leave the two new lead_source values: rows may already use them)
