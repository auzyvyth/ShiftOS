-- Two small database fixes (REPO-CHECK, fixes 19 and 20). Owner: "Run 19 and 20", 23 Dec 2026.
-- APPLIED 24 Dec 2026, about midnight MYT, in one transaction.
--
-- WHERE IT CONNECTS
--   start_chat_thread   <- src/hooks/useChat.js (passes p_ref_slug: getRef(), and falls back to
--                          the one-argument call when the database does not know it)
--                       -> resolve_lead_salesman, the one place that picks a lead's seller
--   salesman_notifications insert rule <- the staff screens that send an alert to a teammate

-- 1. Alerts: one insert rule for the team instead of two overlapping ones.
--    authenticated_team_insert_salesman_notifications stays and already covers managers.
drop policy if exists "Manager inserts salesman notifications" on public.salesman_notifications;

-- 2. Chat credit: a chat started from a seller's own link goes to that seller, the way WhatsApp,
--    booking and enquiry already do. The resolver only accepts a seller of THIS car's dealer.
--    A new parameter makes a new overload, so the old (uuid) one is dropped here. The body is the
--    live one read on 23 Dec 2026, changed only at the resolver call.
drop function if exists public.start_chat_thread(uuid);

create function public.start_chat_thread(p_listing_id uuid, p_ref_slug text default null)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid    uuid := auth.uid();
  v_anon   boolean;
  v_listing public.car_listings;
  v_label  text;
  v_salesman uuid;
  v_id     uuid;
begin
  if v_uid is null then
    raise exception 'sign in required';
  end if;

  select * into v_listing from public.car_listings where id = p_listing_id;
  if v_listing.id is null then
    raise exception 'listing not found';
  end if;

  if not exists (select 1 from public.chat_threads
                  where listing_id = p_listing_id and buyer_id = v_uid)
     and (select count(*) from public.chat_threads
           where buyer_id = v_uid and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'rate_limited' using errcode = 'check_violation';
  end if;

  select coalesce(u.is_anonymous, false) into v_anon from auth.users u where u.id = v_uid;

  select case
           when v_anon then 'Guest ' || upper(substr(replace(v_uid::text, '-', ''), 1, 4))
           else coalesce(nullif(trim(p.full_name), ''),
                         nullif(split_part(coalesce(p.email, ''), '@', 1), ''),
                         'Buyer')
         end
    into v_label
    from public.profiles p where p.id = v_uid;

  v_label := coalesce(v_label, 'Guest ' || upper(substr(replace(v_uid::text, '-', ''), 1, 4)));

  -- Same resolver as create_lead_from_whatsapp and the enquiry_to_lead trigger, now WITH the ref.
  v_salesman := public.resolve_lead_salesman(
    v_listing.dealer_id, p_listing_id, nullif(btrim(left(coalesce(p_ref_slug, ''), 80)), ''), null);

  insert into public.chat_threads
    (listing_id, dealer_id, salesman_id, buyer_id, buyer_label, buyer_is_anon)
  values
    (p_listing_id, v_listing.dealer_id, v_salesman, v_uid, v_label, v_anon)
  on conflict (listing_id, buyer_id) do update
    set buyer_label   = excluded.buyer_label,
        buyer_is_anon = excluded.buyer_is_anon,
        salesman_id   = coalesce(public.chat_threads.salesman_id, excluded.salesman_id)
  returning id into v_id;

  return v_id;
end;
$function$;

-- Grants re-asserted explicitly (a DROP + CREATE loses them). Guests use anonymous
-- sign-in, which is the `authenticated` role, so anon itself does not need it.
revoke all on function public.start_chat_thread(uuid, text) from public, anon;
grant execute on function public.start_chat_thread(uuid, text) to authenticated, service_role;

-- PostgREST: pick up the new argument at once.
notify pgrst, 'reload schema';
