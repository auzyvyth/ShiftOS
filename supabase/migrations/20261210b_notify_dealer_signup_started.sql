-- Tell the owner the moment a DEALER account is created, not only when it finishes signup.
-- Why: notify_admin_on_new_signup only fires when onboarding_complete flips to true, so a dealer
-- who stops part-way (one on 2026-11-30, one on 2026-12-10 who already listed a car) never alerted anyone.
-- Same path as every other ops alert: notify_ops -> Telegram + push to superadmins.
begin;

create or replace function public.notify_ops_on_dealer_signup_started()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  perform notify_ops(
    'dealer_started:' || new.id::text,
    'New dealer started signing up' || E'\n' ||
    coalesce(new.full_name, new.email, 'A new dealer') ||
    coalesce(' (' || new.dealership || ')', '') || E'\n' ||
    'Not finished yet. Check Console > People > Accounts.'
  );
  return new;
exception when others then
  return new; -- an alert must never block a signup
end;
$$;

revoke all on function public.notify_ops_on_dealer_signup_started() from public, anon, authenticated;

drop trigger if exists trg_notify_ops_dealer_signup_started on public.profiles;
create trigger trg_notify_ops_dealer_signup_started
  after insert on public.profiles
  for each row
  when (new.role = 'dealer')
  execute function public.notify_ops_on_dealer_signup_started();

commit;
