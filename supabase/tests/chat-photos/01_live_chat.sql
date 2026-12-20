CREATE OR REPLACE FUNCTION public.chat_thread_role(p_thread_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  select case when t.buyer_id = auth.uid() then 'buyer' when t.salesman_id = auth.uid() then 'seller'
           when t.dealer_id is not null and t.dealer_id = public.get_my_dealer_id() then 'seller' else null end
    from public.chat_threads t where t.id = p_thread_id; $function$;
CREATE OR REPLACE FUNCTION public.chat_rate_ok() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  select count(*) < 20 from public.chat_messages where sender_id = auth.uid() and created_at > now() - interval '1 minute'; $function$;
CREATE OR REPLACE FUNCTION public.chat_can_send_car(p_thread_id uuid, p_listing_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  select coalesce(public.chat_thread_role(p_thread_id) = 'seller', false) and exists (select 1 from public.chat_threads t join public.car_listings c on c.id = p_listing_id
   where t.id = p_thread_id and t.status = 'open' and c.status in ('available','reserved') and c.dealer_id = t.dealer_id and c.dealer_id = public.get_my_dealer_id()
     and (c.assigned_to is null or c.assigned_to = (select auth.uid()) or c.dealer_id = (select auth.uid()))); $function$;
CREATE OR REPLACE FUNCTION public.chat_redact_message() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
begin new.body_ai := public.redact_for_ai(new.body); new.has_sensitive := (new.body_ai is distinct from new.body); return new; end; $function$;

CREATE OR REPLACE FUNCTION public.chat_after_message()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  v_thread public.chat_threads; v_first_unread boolean; v_car text; v_buyer_phone text; v_buyer_email text;
  v_buyer_role text; v_existing uuid; v_owner uuid; v_lead_id uuid; v_recent int; v_label text;
  v_card uuid;
begin
  update public.chat_threads t
     set last_message_at = new.created_at, last_sender_role = new.sender_role,
         buyer_unread  = case when new.sender_role = 'seller' then t.buyer_unread  + 1 else t.buyer_unread  end,
         seller_unread = case when new.sender_role = 'buyer'  then t.seller_unread + 1 else t.seller_unread end,
         buyer_email_notified_at = case when new.sender_role = 'seller' then null else t.buyer_email_notified_at end
   where t.id = new.thread_id returning * into v_thread;
  if new.listing_id is not null and v_thread.lead_id is not null then
    begin
      update public.leads set car_listing_id = new.listing_id, updated_at = now() where id = v_thread.lead_id and car_listing_id is null;
    exception when others then raise warning 'chat_after_message card link failed (non-fatal): %', sqlerrm; end;
  end if;
  if v_thread.listing_id is not null then
    select coalesce(nullif(trim(concat_ws(' ', c.brand, c.model)), ''), 'a car') into v_car from public.car_listings c where c.id = v_thread.listing_id;
  elsif v_thread.find_me_post_id is not null then
    select coalesce(nullif(trim(concat_ws(' ', p.brand, p.model)), ''), 'a car') || ' (Find me post)' into v_car from public.find_me_posts p where p.id = v_thread.find_me_post_id;
  end if;
  v_car := coalesce(v_car, 'a car');
  if new.sender_role = 'buyer' and not v_thread.buyer_revealed then
    select coalesce(nullif(trim(p.full_name), ''), nullif(split_part(coalesce(p.email, ''), '@', 1), ''), 'Buyer') into v_label from public.profiles p where p.id = v_thread.buyer_id;
    v_label := coalesce(v_label, 'Buyer');
    update public.chat_threads set buyer_label = v_label, buyer_revealed = true where id = v_thread.id;
    v_thread.buyer_label := v_label; v_thread.buyer_revealed := true;
  end if;
  select coalesce(p.role, 'buyer') into v_buyer_role from public.profiles p where p.id = v_thread.buyer_id;
  v_buyer_role := coalesce(v_buyer_role, 'buyer');
  if new.sender_role = 'buyer' and v_thread.lead_id is null and v_buyer_role = 'buyer' then
    begin
      v_card := v_thread.listing_id;
      if v_card is null then
        select m.listing_id into v_card from public.chat_messages m join public.car_listings c on c.id = m.listing_id and c.dealer_id = v_thread.dealer_id
         where m.thread_id = v_thread.id and m.listing_id is not null order by m.created_at desc limit 1;
      end if;
      select public.normalize_my_phone(coalesce(p.phone, p.whatsapp_number)), nullif(btrim(coalesce(p.email, '')), '') into v_buyer_phone, v_buyer_email from public.profiles p where p.id = v_thread.buyer_id;
      if v_buyer_phone is not null then
        select id into v_existing from public.leads where dealer_id = v_thread.dealer_id and public.normalize_my_phone(phone) = v_buyer_phone and coalesce(is_deleted, false) = false order by created_at desc limit 1;
      end if;
      if v_existing is null and v_buyer_email is not null then
        select id into v_existing from public.leads where dealer_id = v_thread.dealer_id and lower(btrim(coalesce(buyer_email, ''))) = lower(v_buyer_email) and coalesce(is_deleted, false) = false order by created_at desc limit 1;
      end if;
      if v_existing is not null then
        update public.leads set car_listing_id = coalesce(v_thread.listing_id, car_listing_id, v_card), salesman_id = coalesce(salesman_id, v_thread.salesman_id),
               buyer_email = coalesce(nullif(btrim(coalesce(buyer_email, '')), ''), v_buyer_email), updated_at = now() where id = v_existing returning salesman_id into v_owner;
        v_lead_id := v_existing;
        if v_owner is not null and v_thread.salesman_id is null then
          update public.chat_threads set salesman_id = v_owner where id = v_thread.id; v_thread.salesman_id := v_owner;
        end if;
      else
        select count(*) into v_recent from public.leads where dealer_id = v_thread.dealer_id and lead_source in ('chat', 'find_me') and created_at > now() - interval '1 hour';
        if v_recent < 40 then
          insert into public.leads (dealer_id, salesman_id, buyer_name, phone, buyer_email, car_listing_id, stage, lead_source, notes, is_deleted)
          values (v_thread.dealer_id, v_thread.salesman_id, v_thread.buyer_label, v_buyer_phone, v_buyer_email, v_card, 'new',
             case when v_thread.find_me_post_id is not null then 'find_me' else 'chat' end,
             case when v_thread.find_me_post_id is not null then 'Replied to your answer on their Find me post (' || v_car || '): ' else 'Started an in-app chat: ' end || left(coalesce(new.body_ai, ''), 200), false)
          returning id into v_lead_id;
        end if;
      end if;
      if v_lead_id is not null then update public.chat_threads set lead_id = v_lead_id where id = v_thread.id; end if;
    exception when others then raise warning 'chat_after_message lead creation failed (non-fatal): %', sqlerrm; end;
  end if;
  v_first_unread := (new.sender_role = 'buyer' and v_thread.seller_unread = 1) or (new.sender_role = 'seller' and v_thread.buyer_unread = 1);
  if not v_first_unread then return new; end if;
  if new.sender_role = 'buyer' then
    if v_thread.salesman_id is not null then
      insert into public.salesman_notifications (salesman_id, type, title, body, ref_id) values (v_thread.salesman_id, 'chat_message', v_thread.buyer_label || ' · ' || v_car, left(new.body_ai, 140), v_thread.id);
    elsif v_thread.dealer_id is not null then
      insert into public.dealer_notifications (dealer_id, type, title, body, ref_id) values (v_thread.dealer_id, 'chat_message', v_thread.buyer_label || ' · ' || v_car, left(new.body_ai, 140), v_thread.id);
    end if;
  elsif new.sender_role = 'seller' then
    perform public.push_to_users(array[v_thread.buyer_id], v_car, left(new.body_ai, 140), '/account/messages', 'chat-' || v_thread.id);
  end if;
  return new;
exception when others then raise warning 'chat_after_message notify failed (non-fatal): %', sqlerrm; return new;
end; $function$;

create trigger trg_chat_redact before insert on public.chat_messages for each row execute function chat_redact_message();
create trigger trg_chat_after_message after insert on public.chat_messages for each row execute function chat_after_message();
create policy chat_messages_participant_select on public.chat_messages for select using (chat_thread_role(thread_id) is not null);
create policy chat_threads_participant_select on public.chat_threads for select using (chat_thread_role(id) is not null);
create policy chat_messages_participant_insert on public.chat_messages for insert with check ((sender_id = (select auth.uid())) and (sender_role = chat_thread_role(thread_id)) and chat_rate_ok() and exists (select 1 from chat_threads t where t.id = chat_messages.thread_id and t.status = 'open') and (listing_id is null or (sender_role = 'seller' and chat_can_send_car(thread_id, listing_id))));
