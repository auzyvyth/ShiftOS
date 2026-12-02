-- ANOMALY-ALERT wording (owner, 2026-11-30): the phone/Telegram alert read
-- "delete on car_listings / actor: system / record: <uuid>" and said nothing
-- about what it meant or whether to act. One body change, no new objects.
-- Line 1 is the push title (notify_ops rule), the rest is the body.
-- Facts only: it states "the dealer account no longer exists" only when that is
-- true, and never guesses a cause it cannot check. One alert per dealer per
-- kind of delete (the nightly purge removes a car, stock and a lead in the same
-- second and used to send three).
create or replace function public.trg_notify_activity_anomaly()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_thing   text;
  v_head    text;
  v_dealer  text;
  v_exists  boolean;
  v_who     text;
  v_meaning text;
  v_when    text;
  v_msg     text;
begin
  if new.is_anomaly is not true then
    return null;
  end if;

  v_thing := case new.table_name
    when 'car_listings'   then 'car'
    when 'stock_units'    then 'stock record'
    when 'leads'          then 'lead'
    when 'deal_financing' then 'financing record'
    else coalesce(new.table_name, 'record') end;

  select coalesce(nullif(p.dealership, ''), nullif(p.site_name, ''), p.full_name), true
    into v_dealer, v_exists
    from profiles p where p.id = new.dealer_id;
  v_exists := coalesce(v_exists, false);

  v_who := case
    when new.actor_id is not null then
      coalesce(new.actor_name, 'A user') || coalesce(' (' || new.actor_role || ')', '')
    else 'the system (an automatic job, nobody was logged in)' end;

  v_when := to_char(new.created_at at time zone 'Asia/Kuala_Lumpur', 'DD Mon HH24:MI') || ' KL';

  if new.action = 'delete' then
    v_head := 'A ' || v_thing || ' was deleted';
    if new.actor_id is null and not v_exists then
      v_head := 'Dealer account cleaned up';
      v_meaning := 'That dealer account no longer exists. This matches the daily clean-up of accounts deleted more than 30 days ago, which also removes their cars, stock and leads. Nothing to do.';
    elsif new.actor_id is null then
      v_meaning := 'The dealer account still exists, so this was NOT the account clean-up. Open Team > Activity on that dealer and check who or what removed it.';
    else
      v_meaning := 'Check this was meant. If not, ask ' || coalesce(new.actor_name, 'that person') || ' and look in Team > Activity.';
    end if;
  elsif new.anomaly_reason ilike 'Price dropped%' then
    v_head := 'Car price cut by more than 15%';
    v_meaning := coalesce(new.summary, '') || '. Check the new price is right, a typo here goes live to buyers.';
  elsif new.anomaly_reason ilike '%Off-hours%' then
    v_head := 'A ' || v_thing || ' was edited at night';
    v_meaning := coalesce(new.summary, 'Edited') || '. Edits between 10pm and 7am are flagged. Check it was them.';
  else
    v_head := coalesce(new.anomaly_reason, 'Unusual change');
    v_meaning := coalesce(new.summary, '');
  end if;

  v_msg := v_head || E'\n' ||
    'Dealer: ' || coalesce(v_dealer, 'account no longer exists') || E'\n' ||
    'Done by: ' || v_who || E'\n' ||
    'When: ' || v_when || E'\n' ||
    v_meaning;

  -- one alert per dealer + action + kind of actor, so a burst is one message
  perform notify_ops(
    'anom:' || coalesce(new.dealer_id::text, '?') || ':' || coalesce(new.action, '?') ||
      ':' || (new.actor_id is null)::text,
    v_msg
  );
  return null;
exception when others then
  return null;
end;
$function$;
