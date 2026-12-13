-- NEWS-FUNNEL (owner, 2026-12-13): how far sellers get through a feature pop-up,
-- for the console's Marketplace > Pop-ups tab (src/components/platform/PopupsTab.jsx).
-- Steps are stamped by the seller's own app on profiles.starter_tasks.news_log.<news>
-- (logNewsStep, src/components/news/newsSeen.js). This reads them for the superadmin,
-- plus how many loan check links each seller has sent to real buyers (a seller can only
-- read their own loan_checks, so the console cannot count them itself).
-- Returns no buyer data: seller name + slug, the step stamps, counts.

create or replace function public.get_news_funnel(p_news text)
returns table (
  id uuid, name text, slug text, entitled boolean, seen boolean,
  log jsonb, real_links integer, real_links_after integer, last_real_link_at timestamptz
)
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.is_superadmin() then raise exception 'forbidden'; end if;
  if p_news is null or p_news !~ '^[a-z_]{1,40}$' then raise exception 'bad_news_key'; end if;

  return query
  with sellers as (
    select p.id, coalesce(nullif(p.full_name, ''), p.slug) as name, p.slug,
      (p.is_active and p.plan = 'salesman_full'
        and (p.plan_expires_at > now() or p.payment_status = 'received')) as entitled,
      coalesce(p.starter_tasks -> 'news_log' -> p_news, '{}'::jsonb) as log,
      (p.starter_tasks ? ('news_' || p_news)) as seen
    from public.profiles p
    where p.role = 'salesman' and p.dealer_id is null
      and coalesce(p.account_status, '') <> 'deleted'
  )
  select s.id, s.name, s.slug, s.entitled, s.seen, s.log,
    coalesce(lc.n, 0)::int,
    coalesce(lc.n_after, 0)::int,
    lc.last_at
  from sellers s
  left join lateral (
    select count(*) as n,
      count(*) filter (where c.link_sent_at >= case
        when s.log ->> 'shown' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$'
        then (s.log ->> 'shown')::timestamptz end) as n_after,
      max(c.link_sent_at) as last_at
    from public.loan_checks c
    where c.salesman_id = s.id and c.link_sent_at is not null
  ) lc on p_news = 'loan_check_link'
  where s.entitled or s.log <> '{}'::jsonb or s.seen
  order by s.name;
end;
$$;

revoke all on function public.get_news_funnel(text) from public;
revoke all on function public.get_news_funnel(text) from anon;
grant execute on function public.get_news_funnel(text) to authenticated;
