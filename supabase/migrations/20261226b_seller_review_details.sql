-- REVIEW-DETAILS (owner, 2026-12-21): the Superadmin review card for a new seller showed too little to
-- check who they are. Owner: "display every info that is missing here because I cannot verify".
--
-- NOT APPLIED when written. Runs in the 00:00-09:00 MYT window, or earlier on the owner's word.
-- Until it runs, the review card still shows everything it reads straight from profiles; only the
-- rows below read "Not available yet", and signup skips saving the showroom name (it never blocks).
--
-- What it adds:
--   profiles.showroom_name   text, max 80. The company or showroom a salesman works with, asked
--                            (optional) on the "Tentang anda" signup step. PRIVATE: profiles has no
--                            public read policy and no public view selects this column, so only the
--                            seller themself and the superadmin can read it. Never shown to buyers.
--                            Not the public name: that stays profiles.dealership (= the page name,
--                            PUBLIC-NAME-1, 20261128b).
--   get_seller_review_extra(user)  superadmin only. The few facts the review card cannot read from
--                            profiles with the browser client: how they signed up (auth.users provider),
--                            email confirmed, last sign-in, how often they went live (live_sessions has
--                            no read policy) and the showroom name. Numbers and dates only, no secrets.
--
-- Read by: src/components/platform/SellerReviewDetails.jsx (the review card in UserApprovalsTab.jsx).
-- Written by: src/pages/SalesmanOnboarding.jsx (skipIdentity, step 2).

alter table public.profiles add column if not exists showroom_name text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_showroom_name_len') then
    alter table public.profiles
      add constraint profiles_showroom_name_len check (showroom_name is null or char_length(showroom_name) <= 80);
  end if;
end $$;

comment on column public.profiles.showroom_name is
  'REVIEW-DETAILS: company or showroom the salesman works with, from signup. Private (seller + superadmin). Not the public name.';

create or replace function public.get_seller_review_extra(p_user_id uuid)
 returns table(
   sign_in_method   text,
   email_confirmed  boolean,
   last_sign_in_at  timestamptz,
   live_count       integer,
   last_live_at     timestamptz,
   showroom_name    text
 )
 language plpgsql
 stable
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
begin
  if not public.is_superadmin() then raise exception 'not_authorized'; end if;
  return query
    select
      coalesce(u.raw_app_meta_data->>'provider', 'email')::text,
      (u.email_confirmed_at is not null),
      u.last_sign_in_at,
      (select count(*)::int from public.live_sessions ls where ls.seller_id = p.id),
      (select max(ls.started_at) from public.live_sessions ls where ls.seller_id = p.id),
      p.showroom_name
    from public.profiles p
    left join auth.users u on u.id = p.id
    where p.id = p_user_id;
end;
$function$;

revoke all on function public.get_seller_review_extra(uuid) from public, anon;
grant execute on function public.get_seller_review_extra(uuid) to authenticated;
