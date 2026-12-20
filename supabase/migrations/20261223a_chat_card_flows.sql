-- CHAT-FLOWS (owner, 2026-12-21: "make each widget ... like a flow"; then "Build with changes"): every card in chat
-- now has a next step on the other side, and each step lands on the CRM lead.
--
-- STATUS: WRITTEN, NOT APPLIED. Apply when nobody is live (seller_live_state), with the owner's yes. Needs 20261222c.
-- Until it runs, the app hides the new buttons (src/hooks/useChat.js finds no 'card_reply' and ChatCards draw as before).
--
-- What it adds
--   kind 'card_reply'    one side answers a card the other side sent: payload {to, act, ...}. The acts:
--     buyer:  quote_accept, quote_counter {price}, book (only after quote_accept on that quote), deal_interest {model},
--             want_loan {car} (on a car from stock), trade_ok (on the seller's trade_range)
--     seller: deposit_ok (on the buyer's book), trade_range {min, max} (on a trade_in), docs {items[]} (on a loan_check)
--   chat_message_kind_ok  the rules above (same function as 20261222c, one new branch).
--   chat_card_to_crm      a timeline line for every act; quote_accept / quote_counter move the lead to negotiating,
--                         deposit_ok to deposit_taken (forward only); trade_range fills the trade-in valuation if empty.
--   chat_loan_status()    lets BOTH sides of a thread see whether its loan check was opened and finished (never the
--                         answers or the DSR: those stay with the seller, as before).
-- No money moves in the app: "book" only says the buyer wants to book; the seller confirms a deposit taken outside.
-- Files: src/components/chat/send/ChatCards.jsx (buttons), flowForms.jsx (trade range, documents), docs/CHAT_SEND.md.

begin;

alter table public.chat_messages drop constraint if exists chat_messages_kind_values;
alter table public.chat_messages add constraint chat_messages_kind_values check (kind in (
  'text', 'loan_check', 'quote', 'brand_deal', 'trade_in', 'quote_request', 'request_update', 'viewing', 'viewing_reply',
  'card_reply'));

create or replace function public.chat_message_kind_ok(
  p_thread_id uuid, p_role text, p_kind text, p_payload jsonb, p_listing_id uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_free text;
  v_at timestamptz;
  v_to public.chat_messages;
  v_act text;
  v_n numeric;
  v_m numeric;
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
  v_free := (p_payload - 'path' - 'to' - 'at' - 'until' - 'qid' - 'act' - 'price' - 'min' - 'max' - 'items')::text;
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
  elsif p_kind = 'card_reply' then
    -- CHAT-FLOWS: one side answers a card (or a car) that the OTHER side sent in THIS thread. Which side may use which
    -- act, and on which kind of message, is fixed here. One answer per card and act, so a second tap does nothing.
    v_act := coalesce(p_payload->>'act', '');
    if coalesce(p_payload->>'to', '') !~ '^[0-9a-f-]{36}$' then return false; end if;
    select * into v_to from public.chat_messages m where m.id = (p_payload->>'to')::uuid and m.thread_id = p_thread_id;
    if v_to.id is null or v_to.sender_role = p_role then return false; end if;
    if exists (select 1 from public.chat_messages r where r.thread_id = p_thread_id and r.kind = 'card_reply'
                 and r.payload->>'to' = p_payload->>'to' and r.payload->>'act' = v_act) then return false; end if;
    if v_act = 'quote_accept' then
      return p_role = 'buyer' and v_to.kind = 'quote';
    elsif v_act = 'quote_counter' then
      v_n := (p_payload->>'price')::numeric;
      return p_role = 'buyer' and v_to.kind = 'quote' and v_n between 1000 and 5000000;
    elsif v_act = 'book' then
      -- Only after the buyer accepted that same quote.
      return p_role = 'buyer' and v_to.kind = 'quote'
         and exists (select 1 from public.chat_messages a where a.thread_id = p_thread_id and a.kind = 'card_reply'
                       and a.payload->>'to' = p_payload->>'to' and a.payload->>'act' = 'quote_accept' and a.sender_role = 'buyer');
    elsif v_act = 'deposit_ok' then
      return p_role = 'seller' and v_to.kind = 'card_reply' and v_to.payload->>'act' = 'book';
    elsif v_act = 'deal_interest' then
      return p_role = 'buyer' and v_to.kind = 'brand_deal';
    elsif v_act = 'want_loan' then
      return p_role = 'buyer' and v_to.listing_id is not null;
    elsif v_act = 'trade_range' then
      v_n := (p_payload->>'min')::numeric; v_m := (p_payload->>'max')::numeric;
      return p_role = 'seller' and v_to.kind = 'trade_in' and v_n between 500 and 5000000 and v_m between v_n and 5000000;
    elsif v_act = 'trade_ok' then
      return p_role = 'buyer' and v_to.kind = 'card_reply' and v_to.payload->>'act' = 'trade_range';
    elsif v_act = 'docs' then
      return p_role = 'seller' and v_to.kind = 'loan_check'
         and jsonb_typeof(p_payload->'items') = 'array' and jsonb_array_length(p_payload->'items') between 1 and 6
         and not exists (select 1 from jsonb_array_elements_text(p_payload->'items') x
                          where x not in ('ic', 'licence', 'payslip', 'bank_statement', 'epf', 'business'));
    end if;
    return false;
  end if;
  return true; -- trade_in, quote_request, request_update: shape and size checked above
exception when others then
  return false;
end $$;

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
  v_act text := new.payload->>'act';
  v_to public.chat_messages;
  v_stage text;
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
    when 'card_reply' then case v_act
      when 'quote_accept' then 'Pembeli menerima sebut harga dalam chat Drevo.'
      when 'quote_counter' then 'Pembeli membuat tawaran RM' || coalesce(v_p->>'price', '?') || ' dalam chat Drevo.'
      when 'book' then 'Pembeli mahu menempah kereta dalam chat Drevo. Sahkan deposit apabila diterima.'
      when 'deposit_ok' then 'Penjual mengesahkan deposit telah diterima (chat Drevo).'
      when 'deal_interest' then 'Pembeli berminat dengan tawaran jenama dalam chat Drevo' || coalesce(': ' || (v_p->>'model'), '') || '.'
      when 'want_loan' then 'Pembeli meminta semakan loan dalam chat Drevo' || coalesce(' untuk ' || (v_p->>'car'), '') || '.'
      when 'trade_range' then 'Penjual memberi anggaran harga trade-in RM' || coalesce(v_p->>'min', '?') || ' hingga RM'
                        || coalesce(v_p->>'max', '?') || ', tertakluk kepada pemeriksaan.'
      when 'trade_ok' then 'Pembeli bersetuju dengan anggaran trade-in dan mahu kereta diperiksa.'
      when 'docs' then 'Penjual meminta dokumen loan dalam chat Drevo.'
      end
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

  -- CHAT-FLOWS: an accepted quote or a counter offer moves the lead to negotiating, a confirmed deposit to
  -- deposit_taken. Forward only: a lead already further on (or won / lost) is never moved back.
  if new.kind = 'card_reply' then
    begin
      v_stage := case
        when v_act in ('quote_accept', 'quote_counter')
             and v_lead.stage in ('enquiry', 'new', 'contacted', 'viewing_booked', 'test_drive') then 'negotiating'
        when v_act = 'deposit_ok'
             and v_lead.stage in ('enquiry', 'new', 'contacted', 'viewing_booked', 'test_drive', 'negotiating') then 'deposit_taken'
        end;
      if v_stage is not null then
        update public.leads set stage = v_stage, updated_at = now() where id = v_lead.id;
        insert into public.lead_activities (lead_id, dealer_id, activity_type, from_stage, to_stage, note, created_by)
        values (v_lead.id, v_lead.dealer_id, 'stage_changed', v_lead.stage, v_stage,
                case v_stage when 'negotiating' then 'Rundingan harga bermula dalam chat Drevo.' else 'Deposit disahkan dalam chat Drevo.' end,
                new.sender_id);
      end if;
      -- The seller's trade-in range: the low figure becomes the valuation, only when none was set by hand.
      if v_act = 'trade_range' then
        select id into v_ti from public.trade_ins where lead_id = v_lead.id order by created_at desc limit 1;
        if v_ti is not null then
          update public.trade_ins set valuation = coalesce(valuation, (v_p->>'min')::numeric),
                 notes = left(concat_ws(' ', notes, 'Anggaran dalam chat: RM' || (v_p->>'min') || ' hingga RM' || (v_p->>'max') || '.'), 1000)
           where id = v_ti;
        end if;
      end if;
    exception when others then raise warning 'chat_card_to_crm flow (non-fatal): %', sqlerrm;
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

-- Loan check progress for the two sides of a thread. Returns {sent, opened, done}; nothing about the answers.
create or replace function public.chat_loan_status(p_thread_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_lead uuid; r record;
begin
  if auth.uid() is null or public.chat_thread_role(p_thread_id) is null then return null; end if;
  select lead_id into v_lead from public.chat_threads where id = p_thread_id;
  if v_lead is null then return jsonb_build_object('sent', false, 'opened', false, 'done', false); end if;
  select link_sent_at, opened_at, completed_at into r from public.loan_checks where lead_id = v_lead;
  return jsonb_build_object('sent', r.link_sent_at is not null, 'opened', r.opened_at is not null, 'done', r.completed_at is not null);
end $$;
revoke all on function public.chat_loan_status(uuid) from public, anon;
grant execute on function public.chat_loan_status(uuid) to authenticated;

commit;

-- Undo: put back chat_message_kind_ok and chat_card_to_crm from 20261222c, drop function chat_loan_status(uuid),
-- and restore the kind list without 'card_reply' (after deleting card_reply rows).
