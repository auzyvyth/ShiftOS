-- Console "Last active" showed nothing for a seller who had signed in but not yet listed a car or
-- got a lead (it only read car and lead creation dates). Now it is the latest of: a car added, a
-- lead, the last sign-in, and the last session refresh (the app refreshes about hourly while open).
-- Same columns and types as before, so this REPLACES the function (no second overload).
create or replace function public.get_account_activity(p_ids uuid[])
returns table(id uuid, listings integer, available integer, sold integer, pending integer,
              enquiries integer, leads integer, team integer, last_active_at timestamptz,
              archived integer, brands text[])
language sql
security definer
set search_path to 'public'
as $function$
  with ids as (select unnest(p_ids) as id),
  lst as (
    select distinct i.id as owner_id, c.id as listing_id, c.status, c.created_at,
           nullif(trim(c.brand), '') as brand
      from ids i join car_listings c on c.dealer_id = i.id or c.assigned_to = i.id
  ),
  bnd as (
    select owner_id, lower(brand) as k, min(brand) as label, count(*) as n
      from lst where brand is not null and status in ('available', 'reserved')
     group by owner_id, lower(brand)
  )
  select i.id,
    (select count(*) from lst where lst.owner_id = i.id and lst.status <> 'archived')::int,
    (select count(*) from lst where lst.owner_id = i.id and lst.status = 'available')::int,
    (select count(*) from lst where lst.owner_id = i.id and lst.status = 'sold')::int,
    (select count(*) from lst where lst.owner_id = i.id and lst.status = 'pending_approval')::int,
    (select count(*) from whatsapp_enquiries e where e.dealer_id = i.id or e.salesman_id = i.id)::int,
    (select count(*) from leads l where l.dealer_id = i.id or l.salesman_id = i.id)::int,
    (select count(*) from profiles p where p.dealer_id = i.id)::int,
    greatest(
      (select max(lst.created_at) from lst where lst.owner_id = i.id),
      (select max(l.created_at) from leads l where l.dealer_id = i.id or l.salesman_id = i.id),
      (select u.last_sign_in_at from auth.users u where u.id = i.id),
      (select max(greatest(s.refreshed_at, s.updated_at)) from auth.sessions s where s.user_id = i.id),
      -- Live presentation heartbeats here every few minutes while the seller is live.
      (select v.updated_at from seller_live_state v where v.seller_id = i.id)
    ),
    (select count(*) from lst where lst.owner_id = i.id and lst.status = 'archived')::int,
    coalesce((select array_agg(label order by n desc, label)
                from (select label, n from bnd where bnd.owner_id = i.id order by n desc, label limit 6) t),
             '{}'::text[])
  from ids i
  where is_superadmin();
$function$;
