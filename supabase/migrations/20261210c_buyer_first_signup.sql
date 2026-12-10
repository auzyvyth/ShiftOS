-- SIGNUP-1 (owner, 2026-12-10): everyone starts as a BUYER; becoming a dealer is a deliberate, guarded step.
--
-- Why: handle_new_user made any signup that did not say what it was a DEALER. The /login page's
-- "Continue with Google" carries no type, so three people (5 Nov, 18 Nov, 10 Dec) fell into the
-- dealer wizard, one listed a car, none left a phone number.
--
-- 1. handle_new_user: no type -> buyer (was dealer). An explicit account_type/role is unchanged.
-- 2. become_dealer(p_phone): the ONE way a buyer becomes a dealer. Own account only (auth.uid()),
--    not a guest, still a buyer, not suspended or deleted, Malaysian mobile number required.
--    Sets role dealer, the phone, approval pending, switched off until signup is submitted.
-- 3. prevent_profile_privilege_escalation: lets that one UPDATE through (flag set only inside
--    become_dealer, for the caller's own row) and starts a fresh 14-day trial. Every other path
--    to dealer is still refused.
-- 4. guard_profile_approval_cols: a buyer who becomes a seller (salesman or dealer) goes to
--    pending review. A salesman keeps dashboard access (owner: "pending review, but they can
--    access the dashboard"); a dealer is switched off until they submit.
--
-- SHIP WITH THE FRONTEND (DealerOnboarding calls become_dealer; AuthCallbackPage treats an
-- unfinished buyer with a signup intent as a stub). Apply after midnight, nobody live.
begin;

-- 1 ------------------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_role text; v_name text; v_avatar text; v_plan account_plan;
begin
  if coalesce(new.is_anonymous, false) then
    v_role := 'buyer';
  else
    v_role := case
      when new.raw_user_meta_data->>'role' in ('buyer', 'salesman', 'dealer') then new.raw_user_meta_data->>'role'
      else case new.raw_user_meta_data->>'account_type'
             when 'salesman' then 'salesman'
             when 'dealer' then 'dealer'
             else 'buyer'   -- SIGNUP-1: no type = buyer, never dealer
           end
    end;
  end if;
  v_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  v_avatar := nullif(trim(coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', '')), '');
  v_plan := case
    when v_role = 'salesman' and new.raw_user_meta_data->>'plan' = 'salesman_full' then 'salesman_full'::account_plan
    when v_role = 'salesman' then 'salesman_lite'::account_plan
    else null end;
  insert into public.profiles (id, email, role, plan, is_active, full_name, avatar_url, dealer_id, approval_status)
  values (new.id, new.email, v_role, v_plan, (v_role = 'buyer'), v_name, v_avatar, null,
          case when v_role in ('dealer', 'salesman') then 'pending' else 'approved' end)
  on conflict (id) do nothing;
  return new;
end;
$function$;

-- 3 ------------------------------------------------------------------------------------------
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
DECLARE
  paid_plans CONSTANT text[] := ARRAY['dealer_starter','dealer_growth','dealer_pro','dealer_group','salesman_full'];
  gated boolean;
  plan_ok boolean;
  onboarding_completing boolean;
  self_restoring boolean;
  staff_toggle boolean;
  becoming_dealer boolean;
BEGIN
  IF auth.uid() IS NULL OR is_superadmin() THEN
    RETURN NEW;
  END IF;

  -- SIGNUP-1: set only inside become_dealer(), for the caller's own row, buyer -> dealer only.
  becoming_dealer := TG_OP = 'UPDATE'
    AND COALESCE(current_setting('app.become_dealer', true), '') = NEW.id::text
    AND auth.uid() = NEW.id
    AND OLD.role = 'buyer'
    AND NEW.role = 'dealer';

  IF COALESCE(NEW.role, 'buyer') <> 'buyer'
     AND (TG_OP = 'INSERT' OR NEW.role IS DISTINCT FROM OLD.role)
     AND EXISTS (
       SELECT 1 FROM auth.users u
        WHERE u.id = NEW.id AND COALESCE(u.is_anonymous, false)
     ) THEN
    RAISE EXCEPTION 'guest accounts cannot become sellers: add an email and password to this account first'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.role IN ('manager','admin','accountant','fi_officer','superadmin')
     AND (TG_OP = 'INSERT' OR NEW.role IS DISTINCT FROM OLD.role) THEN
    RAISE EXCEPTION 'not allowed to assign role: %', NEW.role
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.role IN ('dealer','owner')
     AND NEW.role IS DISTINCT FROM OLD.role
     AND COALESCE(OLD.role,'') NOT IN ('dealer','owner')
     AND NOT becoming_dealer THEN
    RAISE EXCEPTION 'not allowed to change role to %', NEW.role
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.dealer_id IS NOT NULL AND NEW.dealer_id <> NEW.id
     AND (TG_OP = 'INSERT' OR NEW.dealer_id IS DISTINCT FROM OLD.dealer_id) THEN
    IF NOT (
      TG_OP = 'UPDATE'
      AND OLD.dealer_id IS NULL
      AND NEW.role = 'salesman'
      AND COALESCE(current_setting('app.allow_tenant_move', true), '') = 'on'
    ) THEN
      RAISE EXCEPTION 'not allowed to change tenant (dealer_id)'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  plan_ok := NEW.plan IS NULL
    OR (NEW.role IN ('dealer','owner') AND NEW.plan::text IN ('dealer_starter','dealer_growth','dealer_pro'))
    OR (NEW.role = 'salesman'          AND NEW.plan::text IN ('salesman_lite','salesman_full'));

  IF TG_OP = 'INSERT' THEN
    IF NOT plan_ok THEN NEW.plan := NULL; END IF;
  ELSE
    IF NEW.plan IS DISTINCT FROM OLD.plan THEN
      IF NOT plan_ok THEN
        NEW.plan := OLD.plan;
      ELSIF OLD.plan IS NULL THEN
        NULL;
      ELSIF NEW.role = 'salesman'
            AND OLD.plan::text IN ('salesman_lite','salesman_full')
            AND NEW.plan::text IN ('salesman_lite','salesman_full') THEN
        NULL;
      ELSE
        NEW.plan := OLD.plan;
      END IF;
    END IF;
  END IF;

  IF NEW.payment_status IS NOT NULL AND NEW.payment_status <> 'pending' THEN
    IF TG_OP = 'UPDATE' AND NEW.payment_status = OLD.payment_status THEN
      NULL;
    ELSE
      NEW.payment_status := CASE WHEN TG_OP = 'UPDATE' THEN OLD.payment_status ELSE NULL END;
    END IF;
  END IF;

  onboarding_completing := TG_OP = 'UPDATE'
    AND COALESCE(OLD.onboarding_complete, false) = false
    AND NEW.onboarding_complete = true;

  gated := NEW.plan::text = 'salesman_full' AND NEW.dealer_id IS NULL;
  IF gated THEN
    IF TG_OP = 'UPDATE'
       AND COALESCE(OLD.payment_status,'') = 'received'
       AND NEW.plan IS NOT DISTINCT FROM OLD.plan
       AND NEW.role IS NOT DISTINCT FROM OLD.role THEN
      NEW.payment_status := 'received';
    ELSIF TG_OP = 'INSERT' OR onboarding_completing THEN
      NEW.payment_status := NULL;
    ELSIF TG_OP = 'UPDATE'
          AND (NEW.plan IS DISTINCT FROM OLD.plan OR NEW.role IS DISTINCT FROM OLD.role) THEN
      NEW.payment_status := 'pending';
    END IF;
  END IF;

  self_restoring := TG_OP = 'UPDATE'
    AND COALESCE(current_setting('app.allow_self_restore', true), '') = 'on'
    AND OLD.account_status = 'deleted'
    AND NEW.account_status = 'active'
    AND auth.uid() = NEW.id;

  -- DASH-TEST 3: the dealer switching their own staff member back on. Set only inside
  -- dealer_set_staff_active (which checks it is the owner's staff), for that one row.
  staff_toggle := TG_OP = 'UPDATE'
    AND COALESCE(current_setting('app.staff_toggle', true), '') = NEW.id::text
    AND NEW.dealer_id = auth.uid()
    AND OLD.suspended_at IS NULL;

  IF becoming_dealer THEN
    -- A new dealer gets the same 14-day trial a dealer signup gets, counted from today.
    NEW.subscription_status := 'trial';
    NEW.trial_ends_at := now() + interval '14 days';
    NEW.plan_expires_at := NULL;
    NEW.account_status := OLD.account_status;
    NEW.deleted_at := OLD.deleted_at;
    NEW.suspended_at := OLD.suspended_at;
    NEW.suspension_reason := OLD.suspension_reason;
    IF NEW.is_active = true AND OLD.is_active = false THEN
      NEW.is_active := false;
    END IF;
  ELSIF TG_OP = 'INSERT' OR (gated AND onboarding_completing) THEN
    IF NEW.plan::text = 'salesman_lite' THEN
      -- Free forever -- there is no billing cycle for a countdown to describe.
      NEW.subscription_status := 'active';
      NEW.trial_ends_at := NULL;
    ELSE
      NEW.subscription_status := 'trial';
      IF gated THEN
        NEW.trial_ends_at := now() + interval '30 days';
      ELSIF NEW.trial_ends_at IS NULL OR NEW.trial_ends_at > (now() + interval '15 days') THEN
        NEW.trial_ends_at := now() + interval '14 days';
      END IF;
    END IF;
    NEW.plan_expires_at := NULL;
    NEW.account_status := 'active';
    IF TG_OP = 'INSERT' THEN
      NEW.deleted_at        := NULL;
      NEW.suspended_at      := NULL;
      NEW.suspension_reason := NULL;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.subscription_status IS DISTINCT FROM OLD.subscription_status THEN
      NEW.subscription_status := OLD.subscription_status;
    END IF;
    IF NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
       AND (OLD.trial_ends_at IS NULL OR NEW.trial_ends_at > OLD.trial_ends_at) THEN
      NEW.trial_ends_at := OLD.trial_ends_at;
    END IF;
    IF NEW.plan_expires_at IS DISTINCT FROM OLD.plan_expires_at THEN
      NEW.plan_expires_at := OLD.plan_expires_at;
    END IF;
    IF NOT self_restoring AND NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      NEW.account_status := OLD.account_status;
    END IF;
    IF NOT self_restoring AND NOT staff_toggle AND NEW.is_active = true AND OLD.is_active = false THEN
      NEW.is_active := false;
    END IF;
    IF NOT self_restoring AND NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
      NEW.deleted_at := OLD.deleted_at;
    END IF;
    IF NEW.suspended_at IS DISTINCT FROM OLD.suspended_at THEN
      NEW.suspended_at := OLD.suspended_at;
    END IF;
    IF NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason THEN
      NEW.suspension_reason := OLD.suspension_reason;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- 4 ------------------------------------------------------------------------------------------
create or replace function public.guard_profile_approval_cols()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if public.is_superadmin() then return new; end if;
  if auth.role() = 'service_role' then
    if tg_op = 'UPDATE' and coalesce(new.approval_status, 'pending') = 'pending'
       and new.approval_status is not distinct from old.approval_status
       and (new.role in ('manager', 'admin', 'accountant', 'fi_officer')
            or (new.role = 'salesman' and new.dealer_id is not null and old.dealer_id is null)) then
      new.approval_status := 'approved';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if coalesce(new.role,'') = 'dealer' or (coalesce(new.role,'') = 'salesman' and new.dealer_id is null) then
      new.approval_status := 'pending';
    end if;
    new.is_verified := false; new.verified_at := null; new.verified_by := null;
    new.approved_by := null; new.approved_at := null; new.rejection_reason := null;
    return new;
  end if;
  -- SIGNUP-1: a buyer who becomes a standalone seller goes into the review queue.
  if old.role = 'buyer' and new.role in ('salesman', 'dealer') and new.dealer_id is null then
    new.approval_status := 'pending';
  elsif not (old.approval_status = 'rejected' and new.approval_status = 'pending' and auth.uid() = new.id) then
    new.approval_status := old.approval_status;
  end if;
  new.is_verified := old.is_verified; new.verified_at := old.verified_at; new.verified_by := old.verified_by;
  new.approved_by := old.approved_by; new.approved_at := old.approved_at; new.rejection_reason := old.rejection_reason;
  return new;
end;
$function$;

-- 2 ------------------------------------------------------------------------------------------
create or replace function public.become_dealer(p_phone text)
returns text
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_local text;
  v_p record;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from auth.users u where u.id = v_uid and coalesce(u.is_anonymous, false)) then
    raise exception 'guest_account';
  end if;

  -- Same rule as src/lib/phone.js isValidMyPhone(..., { mobileOnly: true }).
  v_local := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_local like '00%' then v_local := substr(v_local, 3); end if;
  if v_local like '60%' then v_local := substr(v_local, 3); end if;
  if v_local like '0%'  then v_local := substr(v_local, 2); end if;
  if v_local !~ '^(1[15][0-9]{8}|1[02-46-9][0-9]{7})$' then raise exception 'invalid_phone'; end if;

  select role, onboarding_complete, account_status, suspended_at, dealer_id
    into v_p from profiles where id = v_uid for update;
  if not found then raise exception 'no_profile'; end if;
  if v_p.suspended_at is not null or coalesce(v_p.account_status, 'active') <> 'active' then
    raise exception 'account_locked';
  end if;

  -- Already a dealer (the email wizard creates one): only save the phone while signup is open.
  if v_p.role = 'dealer' then
    if not coalesce(v_p.onboarding_complete, false) then
      update profiles set phone = '+60' || v_local where id = v_uid;
    end if;
    return 'dealer';
  end if;

  if v_p.role is distinct from 'buyer' or v_p.dealer_id is not null then
    raise exception 'not_a_buyer';
  end if;

  perform set_config('app.become_dealer', v_uid::text, true);
  update profiles
     set role = 'dealer', phone = '+60' || v_local, plan = null,
         is_active = false, onboarding_complete = false
   where id = v_uid;
  perform set_config('app.become_dealer', '', true);
  return 'dealer';
end;
$function$;

revoke all on function public.become_dealer(text) from public, anon;
grant execute on function public.become_dealer(text) to authenticated;

commit;
