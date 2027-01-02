-- APEX-PAGE: lets the public seller page ask whether this seller has Drevo Apex paid up, so buyers
-- get the Apex design. Answers only true / false (no dates, no money). NOT APPLIED yet: run after
-- midnight MYT, then set DB_APEX_PAGE = true in src/utils/apexPage.js.
create or replace function public.get_agent_apex(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from profiles p
    join pro_subscriptions s on s.user_id = p.id
    where p.slug = p_slug
      and p.role = 'salesman'
      and (p.is_active = true or p.approval_status = 'pending')
      and p.suspended_at is null
      and coalesce(p.account_status, 'active') <> 'deleted'
      and p.deleted_at is null
      and s.paid_until > now()
  );
$$;
revoke all on function public.get_agent_apex(text) from public;
grant execute on function public.get_agent_apex(text) to anon, authenticated;
