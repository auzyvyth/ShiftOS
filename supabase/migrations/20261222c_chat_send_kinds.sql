-- CHAT-SEND (Build 3 of the chat sales tools, owner 2026-12-20 "Start builds"): what each side can send from the
-- + sheet in chat, as cards.
--
-- STATUS: WRITTEN, NOT APPLIED. Staging and drevo.my share this database. Apply only between 00:00 and 09:00 MYT
-- (or when the owner says otherwise). The app works before it is applied: src/hooks/useChat.js checks whether the
-- columns exist and, until they do, the + sheet shows only "Kereta daripada stok saya".
--
-- What it adds
--   chat_messages.kind     'text' (every message today) or one of the card kinds below.
--   chat_messages.payload  the card's figures as a small JSON object (null for 'text').
--   chat_message_kind_ok() the rule for who may send which card and what a card may hold.
--   chat_card_to_crm()     trigger: every card also lands on the CRM lead (timeline, trade-in, viewing booking).
--   chat_link_lead()       links or creates the CRM lead for an older thread, so a loan check sent in chat lands on it.
--   chat_messages_kind_check, a RESTRICTIVE insert policy that applies that rule ON TOP of the existing
--     chat_messages_participant_insert (sender, role, rate limit, open thread, car rule). Restrictive policies are
--     ANDed with the permissive one, so this file never rewrites chat_messages_participant_insert. Build 2 (photos)
--     changes that policy for image_paths; keeping ours separate means neither build can undo the other.
--
-- Why `body` is still filled in
--   Every card is sent with a short plain Malay line in `body` (for example "Semakan loan" or
--   "Kereta trade-in: 2017 Proton Persona"). chat_after_message, the inbox preview, the push, the unread email and
--   the lead note all read `body` / `body_ai`, so none of them needs a change. The card itself is drawn from payload.
--
-- Card kinds (sender side in brackets). Files: src/components/chat/send/*.
--   loan_check      (seller) {path:'/semak-loan/<token>', car}            from loan_check_link_create
--   quote           (seller) {path:'/q/<token>', qid, car, price, rebate, deposit, years, rate, basis, monthly}
--   brand_deal      (seller) {model, brand, rebate, gifts[], text, until}  from the seller's page_site.promos
--   trade_in        (buyer)  {model, year, mileage, gearbox, condition}
--   quote_request   (buyer)  {note}
--   request_update  (buyer)  {budget, monthly, pay, when}
--   viewing         (both)   {at, place}                                  a proposed viewing time
--   viewing_reply   (both)   {to, answer}                                 'accept' (or 'other') to a viewing card
--
-- Safety
--   * payload is never in the chat_messages_ai view (the AI reads body_ai only), so nothing new reaches the AI.
--   * A card can carry no link to another site: the two link kinds must hold a path on drevo.my of a fixed shape.
--     The loan check and quote tokens are passwords (CLAUDE.md); in a card they reach only the two sides of this
--     thread (chat_messages_participant_select), the same people who would get the WhatsApp message today.
--   * Free text in a card cannot carry a phone or IC number (no run of 10 or more digits, spaces or dashes), because
--     the redaction trigger only masks `body`.
--   * A card is at most 3000 bytes and never carries listing_id (cars stay on the existing car rule).

begin;

alter table public.chat_messages
  add column if not exists kind text not null default 'text',
  add column if not exists payload jsonb;

alter table public.chat_messages drop constraint if exists chat_messages_kind_values;
alter table public.chat_messages add constraint chat_messages_kind_values check (kind in (
  'text', 'loan_check', 'quote', 'brand_deal', 'trade_in', 'quote_request', 'request_update', 'viewing', 'viewing_reply'));

create or replace function public.chat_message_kind_ok(
  p_thread_id uuid, p_role text, p_kind text, p_payload jsonb, p_listing_id uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_free text;
  v_at timestamptz;
begin
  if coalesce(p_kind, 'text') = 'text' then
    return p_payload is null;
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text) > 3000
     or p_listing_id is not null then
    return false;
  end if;
  -- Who may send which card.
  if p_kind in ('loan_check', 'quote', 'brand_deal') and p_role <> 'seller' then return false; end if;
  if p_kind in ('trade_in', 'quote_request', 'request_update') and p_role <> 'buyer' then return false; end if;
  if p_role not in ('buyer', 'seller') then return false; end if;

  -- No phone or IC number in any free text (the keys checked on their own below are left out).
  v_free := (p_payload - 'path' - 'to' - 'at' - 'until' - 'qid')::text;
  if v_free ~ '[0-9][0-9 -]{8,}[0-9]' then return false; end if;

  if p_kind = 'loan_check' then
    return coalesce(p_payload->>'path', '') ~ '^/semak-loan/[A-Za-z0-9_-]{16,64}$';
  elsif p_kind = 'quote' then
    return coalesce(p_payload->>'path', '') ~ '^/q/[A-Za-z0-9_-]{16,64}$';
  elsif p_kind = 'brand_deal' then
    return coalesce(p_payload->>'until', '') ~ '^\d{4}-\d{2}-\d{2}$' and length(coalesce(p_payload->>'model', '')) between 1 and 60;
  elsif p_kind = 'viewing' then
    begin
      v_at := (p_payload->>'at')::timestamptz;
    exception when others then
      return false;
    end;
    return v_at is not null and v_at > now() - interval '1 day' and v_at < now() + interval '120 days';
  elsif p_kind = 'viewing_reply' then
    -- Answers a viewing card in THIS thread that the OTHER side sent.
    if coalesce(p_payload->>'answer', '') not in ('accept', 'other') then return false; end if;
    if coalesce(p_payload->>'to', '') !~ '^[0-9a-f-]{36}$' then return false; end if;
    -- One answer per viewing card, so a second tap cannot book the same viewing twice.
    return exists (select 1 from public.chat_messages m
                    where m.id = (p_payload->>'to')::uuid and m.thread_id = p_thread_id
                      and m.kind = 'viewing' and m.sender_role <> p_role)
       and not exists (select 1 from public.chat_messages r
                        where r.thread_id = p_thread_id and r.kind = 'viewing_reply' and r.payload->>'to' = p_payload->>'to');
  end if;
  return true; -- trade_in, quote_request, request_update: shape and size checked above
exception when others then
  return false;
end $$;

revoke all on function public.chat_message_kind_ok(uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function public.chat_message_kind_ok(uuid, text, text, jsonb, uuid) to authenticated;

drop policy if exists chat_messages_kind_check on public.chat_messages;
create policy chat_messages_kind_check on public.chat_messages as restrictive for insert to authenticated
  with check (public.chat_message_kind_ok(thread_id, sender_role, kind, payload, listing_id));

-- The loan check in chat must land on the CRM lead (owner, 2026-12-20: "is the DSR loan check that is sendable in
-- the chat connected to the CRM?"). The card is made with loan_check_link_create(thread.lead_id), and the buyer's
-- result is saved on that lead's loan_checks row, which the lead panel shows. A thread gets its lead from
-- chat_after_message on the buyer's FIRST message. Threads from before that existed (Aug to Sep 2026) never got one,
-- so this links or creates the lead when the seller sends a loan check. Same matching as chat_after_message (same
-- dealer, same phone, else same email, else a new 'chat' / 'find_me' lead).
--   * Only a seller of the thread may call it.
--   * Only once the buyer has written in this thread (the buyer's reply is what hands their phone and email to the
--     seller; PDPA, see 20261221a). Before that it raises buyer_not_written and nothing is copied.
--   * Only for a real buyer account (profiles.role 'buyer'), as chat_after_message.
--   * The lead's salesman is the thread's salesman, else the caller.
-- Returns the lead id (the existing one if the thread already has a lead).
create or replace function public.chat_link_lead(p_thread_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_t public.chat_threads;
  v_role text;
  v_phone text; v_email text;
  v_lead uuid; v_owner uuid; v_card uuid; v_car text;
begin
  if v_uid is null or public.chat_thread_role(p_thread_id) is distinct from 'seller' then raise exception 'not_allowed'; end if;
  select * into v_t from public.chat_threads where id = p_thread_id;
  if v_t.lead_id is not null then return v_t.lead_id; end if;
  if not exists (select 1 from public.chat_messages m where m.thread_id = p_thread_id and m.sender_role = 'buyer') then
    raise exception 'buyer_not_written';
  end if;
  select coalesce(p.role, 'buyer'), public.normalize_my_phone(coalesce(p.phone, p.whatsapp_number)), nullif(btrim(coalesce(p.email, '')), '')
    into v_role, v_phone, v_email from public.profiles p where p.id = v_t.buyer_id;
  if coalesce(v_role, 'buyer') <> 'buyer' then raise exception 'not_a_buyer'; end if;

  v_card := v_t.listing_id;
  if v_card is null then
    select m.listing_id into v_card from public.chat_messages m
      join public.car_listings c on c.id = m.listing_id and c.dealer_id = v_t.dealer_id
     where m.thread_id = v_t.id and m.listing_id is not null order by m.created_at desc limit 1;
  end if;
  if v_phone is not null then
    select id into v_lead from public.leads where dealer_id = v_t.dealer_id
       and public.normalize_my_phone(phone) = v_phone and coalesce(is_deleted, false) = false order by created_at desc limit 1;
  end if;
  if v_lead is null and v_email is not null then
    select id into v_lead from public.leads where dealer_id = v_t.dealer_id
       and lower(btrim(coalesce(buyer_email, ''))) = lower(v_email) and coalesce(is_deleted, false) = false order by created_at desc limit 1;
  end if;
  if v_lead is not null then
    update public.leads set car_listing_id = coalesce(car_listing_id, v_card),
           salesman_id = coalesce(salesman_id, v_t.salesman_id, v_uid),
           buyer_email = coalesce(nullif(btrim(coalesce(buyer_email, '')), ''), v_email), updated_at = now()
     where id = v_lead returning salesman_id into v_owner;
  else
    if v_t.find_me_post_id is not null then
      select coalesce(nullif(trim(concat_ws(' ', p.brand, p.model)), ''), 'a car') into v_car from public.find_me_posts p where p.id = v_t.find_me_post_id;
    end if;
    insert into public.leads (dealer_id, salesman_id, buyer_name, phone, buyer_email, car_listing_id, stage, lead_source, notes, is_deleted)
    values (v_t.dealer_id, coalesce(v_t.salesman_id, v_uid), v_t.buyer_label, v_phone, v_email, v_card, 'new',
       case when v_t.find_me_post_id is not null then 'find_me' else 'chat' end,
       case when v_t.find_me_post_id is not null then 'Find me chat (' || coalesce(v_car, 'a car') || '), linked when a loan check was sent'
            else 'In-app chat, linked when a loan check was sent' end, false)
    returning id, salesman_id into v_lead, v_owner;
  end if;
  update public.chat_threads set lead_id = v_lead, salesman_id = coalesce(salesman_id, v_owner) where id = v_t.id;
  return v_lead;
end $$;

revoke all on function public.chat_link_lead(uuid) from public, anon;
grant execute on function public.chat_link_lead(uuid) to authenticated;

-- Every card lands in the CRM (owner, 2026-12-20: "fully functional, and connected to the CRM and the dashboard").
-- Runs after chat_after_message (trigger names sort that way), so a buyer's first message has its lead already.
-- Server side on purpose: it does not depend on which screen sent the card, and it cannot be skipped.
--   every card        a line on the lead's timeline (lead_activities, shown in the lead drawer and the panels)
--   trade_in          the lead's trade-in (trade_ins, one per lead): filled from the card; the seller's valuation,
--                     agreed price, plate and notes are never overwritten
--   viewing_reply     'accept': a confirmed viewing in appointments (the dashboard's bookings and reminders), and
--                     the lead moves to viewing_booked if it was still new / contacted (forward only)
--   loan_check        the result already lands on the lead (loan_checks, by lead_id); this adds the timeline line
-- Never fatal: a CRM write that fails leaves the chat message in place (warning in the logs).
create or replace function public.chat_card_to_crm()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_t public.chat_threads;
  v_lead public.leads;
  v_p jsonb := new.payload;
  v_note text;
  v_who text := case when new.sender_role = 'buyer' then 'Pembeli' else 'Penjual' end;
  v_view public.chat_messages;
  v_at timestamptz;
  v_cond text;
  v_ti uuid;
begin
  if new.kind = 'text' or v_p is null then return null; end if;
  select * into v_t from public.chat_threads where id = new.thread_id;
  if v_t.lead_id is null then return null; end if;
  select * into v_lead from public.leads where id = v_t.lead_id;
  if v_lead.id is null then return null; end if;

  v_note := case new.kind
    when 'loan_check' then 'Semakan loan dihantar dalam chat Drevo. Keputusan akan dipaparkan pada lead ini.'
    when 'quote' then 'Sebut harga dihantar dalam chat Drevo: ' || coalesce(v_p->>'car', 'kereta') || ', anggaran RM'
                      || coalesce(v_p->>'monthly', '0') || ' sebulan, ' || coalesce(v_p->>'years', '?') || ' tahun.'
    when 'brand_deal' then 'Tawaran jenama dihantar dalam chat Drevo: ' || concat_ws(' ', v_p->>'brand', v_p->>'model') || '.'
    when 'trade_in' then 'Pembeli menghantar kereta trade-in dalam chat Drevo: ' || concat_ws(' ', v_p->>'year', v_p->>'model')
                      || coalesce(', ' || (v_p->>'mileage') || ' km', '') || '.'
    when 'quote_request' then 'Pembeli meminta sebut harga dalam chat Drevo' || coalesce(': ' || (v_p->>'note'), '') || '.'
    when 'request_update' then 'Pembeli mengemas kini permintaan dalam chat Drevo: ' || concat_ws(', ',
                      'bajet RM' || (v_p->>'budget'), 'sebulan RM' || (v_p->>'monthly'),
                      case v_p->>'pay' when 'loan' then 'loan' when 'cash' then 'tunai' end,
                      case v_p->>'when' when 'this_month' then 'membeli bulan ini' when '3_months' then 'dalam 3 bulan' when 'looking' then 'sedang meninjau' end) || '.'
    when 'viewing' then v_who || ' mencadangkan masa melihat kereta dalam chat Drevo: '
                      || to_char((v_p->>'at')::timestamptz at time zone 'Asia/Kuala_Lumpur', 'DD/MM/YYYY HH24:MI') || '.'
    when 'viewing_reply' then case when v_p->>'answer' = 'accept' then v_who || ' menerima masa melihat kereta dalam chat Drevo.'
                      else v_who || ' meminta masa lain untuk melihat kereta.' end
    else null end;
  if v_note is not null then
    begin
      insert into public.lead_activities (lead_id, dealer_id, activity_type, note, created_by)
      values (v_lead.id, v_lead.dealer_id, case when new.kind = 'viewing_reply' and v_p->>'answer' = 'accept' then 'meeting_scheduled' else 'note_added' end,
              left(v_note, 500), new.sender_id);
    exception when others then raise warning 'chat_card_to_crm activity (non-fatal): %', sqlerrm;
    end;
  end if;

  if new.kind = 'trade_in' then
    begin
      v_cond := case v_p->>'condition' when 'excellent' then 'excellent' when 'good' then 'good' when 'fair' then 'fair' when 'needs_work' then 'poor' end;
      select id into v_ti from public.trade_ins where lead_id = v_lead.id order by created_at desc limit 1;
      if v_ti is null then
        insert into public.trade_ins (dealer_id, lead_id, model, year, mileage, condition, notes)
        values (v_lead.dealer_id, v_lead.id, left(v_p->>'model', 60), nullif(v_p->>'year', '')::int, nullif(v_p->>'mileage', '')::int,
                v_cond, case when v_p->>'gearbox' is not null then 'Gear: ' || (v_p->>'gearbox') || '. ' else '' end || 'Daripada chat Drevo.');
      else
        update public.trade_ins set model = left(v_p->>'model', 60), year = nullif(v_p->>'year', '')::int,
               mileage = coalesce(nullif(v_p->>'mileage', '')::int, mileage), condition = coalesce(v_cond, condition)
         where id = v_ti;
      end if;
    exception when others then raise warning 'chat_card_to_crm trade-in (non-fatal): %', sqlerrm;
    end;
  end if;

  if new.kind = 'viewing_reply' and v_p->>'answer' = 'accept' then
    begin
      select * into v_view from public.chat_messages where id = (v_p->>'to')::uuid and thread_id = new.thread_id and kind = 'viewing';
      v_at := (v_view.payload->>'at')::timestamptz;
      if v_at is not null and not exists (select 1 from public.appointments a where a.lead_id = v_lead.id
                                            and a.booking_type = 'viewing' and a.appointment_date = v_at) then
        insert into public.appointments (dealer_id, salesman_id, buyer_name, buyer_phone, car_listing_id, appointment_date,
                                         notes, status, booking_type, lead_id)
        values (v_lead.dealer_id, coalesce(v_lead.salesman_id, v_t.salesman_id), left(coalesce(v_lead.buyer_name, v_t.buyer_label), 120),
                v_lead.phone, coalesce(v_lead.car_listing_id, v_t.listing_id), v_at,
                case when v_view.payload->>'place' = 'other' then 'Dipersetujui dalam chat Drevo. Lokasi lain, lihat chat.'
                     else 'Dipersetujui dalam chat Drevo. Di bilik pameran.' end,
                'confirmed', 'viewing', v_lead.id);
      end if;
      if v_lead.stage in ('enquiry', 'new', 'contacted') then
        update public.leads set stage = 'viewing_booked', updated_at = now() where id = v_lead.id;
        insert into public.lead_activities (lead_id, dealer_id, activity_type, from_stage, to_stage, note, created_by)
        values (v_lead.id, v_lead.dealer_id, 'stage_changed', v_lead.stage, 'viewing_booked', 'Masa melihat kereta dipersetujui dalam chat Drevo.', new.sender_id);
      end if;
    exception when others then raise warning 'chat_card_to_crm viewing (non-fatal): %', sqlerrm;
    end;
  end if;
  return null;
exception when others then
  raise warning 'chat_card_to_crm (non-fatal): %', sqlerrm;
  return null;
end $$;

revoke all on function public.chat_card_to_crm() from public, anon, authenticated;

drop trigger if exists trg_chat_card_crm on public.chat_messages;
create trigger trg_chat_card_crm after insert on public.chat_messages
  for each row when (new.kind <> 'text') execute function public.chat_card_to_crm();

commit;

-- Undo (if ever needed):
--   drop trigger if exists trg_chat_card_crm on public.chat_messages;
--   drop function if exists public.chat_card_to_crm();
--   drop function if exists public.chat_link_lead(uuid);
--   drop policy if exists chat_messages_kind_check on public.chat_messages;
--   drop function if exists public.chat_message_kind_ok(uuid, text, text, jsonb, uuid);
--   alter table public.chat_messages drop constraint if exists chat_messages_kind_values;
--   alter table public.chat_messages drop column if exists payload, drop column if exists kind;
