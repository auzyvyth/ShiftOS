-- WA-LINK-1 (owner, 2026-12-06): the WhatsApp message a buyer sends from a car page ends with
-- "Found on Drevo: <car link>?e=<ref>". The ref is random, made in the buyer's browser, and
-- stored on the enquiry. When the SELLER taps that link while signed in, the car page calls
-- open_enquiry_ref: it opens the lead in their CRM and marks it contacted. Anyone else (the
-- buyer, a stranger) gets nothing back and just sees the car.
--
-- One migration: a column, its unique index, one function. Queued for the 00:00-09:00 MYT
-- window. api/enquiry.js retries the insert without wa_ref until this runs, so no enquiry is lost.

begin;

alter table public.whatsapp_enquiries add column if not exists wa_ref text;
alter table public.whatsapp_enquiries drop constraint if exists whatsapp_enquiries_wa_ref_shape;
alter table public.whatsapp_enquiries add constraint whatsapp_enquiries_wa_ref_shape
  check (wa_ref is null or wa_ref ~ '^[A-Za-z0-9]{10,24}$');
create unique index if not exists whatsapp_enquiries_wa_ref_key
  on public.whatsapp_enquiries (wa_ref) where wa_ref is not null;

-- Returns the lead id when the caller may work that lead, else no row.
-- Marks it: last_contacted_at = now(); a 'new'/'enquiry' lead moves to 'contacted' with a
-- stage_changed activity (the funnel reads those rows). Never moves a later stage backwards.
create or replace function public.open_enquiry_ref(p_ref text)
returns table (lead_id uuid, moved boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_role   text;
  v_dealer uuid;
  v_lead   public.leads%rowtype;
  v_ok     boolean;
  v_move   boolean;
begin
  if v_uid is null or p_ref is null or p_ref !~ '^[A-Za-z0-9]{10,24}$' then
    return;
  end if;

  select l.* into v_lead
    from public.whatsapp_enquiries e
    join public.leads l on l.id = e.lead_id
   where e.wa_ref = p_ref
     and coalesce(l.is_deleted, false) = false;
  if not found then
    return;
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  v_dealer := public.get_my_dealer_id();

  -- Same people the leads UPDATE policies allow: dealer-side roles of that dealer, or the
  -- salesman the lead belongs to (solo, linked or unlinked). A linked salesman's pool lead
  -- (no salesman yet) is not theirs to open: they claim it in the panel.
  v_ok := case
    when v_role in ('dealer', 'owner', 'manager', 'admin', 'fi_officer')
      then v_dealer is not null and v_lead.dealer_id = v_dealer
    when v_role = 'salesman'
      then v_lead.salesman_id = v_uid
       and (v_lead.dealer_id is null or v_lead.dealer_id = v_dealer)
    else false
  end;
  if not coalesce(v_ok, false) then
    return;
  end if;

  v_move := v_lead.stage in ('new', 'enquiry');

  update public.leads
     set last_contacted_at = now(),
         stage = case when v_move then 'contacted' else stage end
   where id = v_lead.id;

  if v_move then
    insert into public.lead_activities (lead_id, dealer_id, activity_type, note, from_stage, to_stage, created_by)
    values (v_lead.id, v_lead.dealer_id, 'stage_changed', 'Opened from the Drevo link in WhatsApp',
            v_lead.stage, 'contacted', v_uid);
  end if;

  update public.whatsapp_enquiries set last_contacted_at = now() where wa_ref = p_ref;

  lead_id := v_lead.id;
  moved := v_move;
  return next;
end;
$$;

revoke all on function public.open_enquiry_ref(text) from public;
revoke all on function public.open_enquiry_ref(text) from anon;
grant execute on function public.open_enquiry_ref(text) to authenticated;

commit;
