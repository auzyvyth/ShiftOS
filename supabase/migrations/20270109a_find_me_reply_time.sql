-- FINDME-STATS (2026-12-26): how fast sellers answer. APPLIED 2026-12-27 ~00:15 UTC with the release, nobody live.
--
-- admin_find_me_stats(p_days)  requests posted in the last p_days days (any status), how many
--   got at least one answer, and the median minutes from posting to the FIRST answer (the first
--   chat_threads row for the request, which find_me_reply creates). Superadmin only, counts
--   only: nothing about a buyer or a seller. Read only; the console card draws no line without it.
create or replace function public.admin_find_me_stats(p_days integer default 30)
returns table (requests integer, answered integer, median_first_reply_min integer)
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_superadmin() then raise exception 'not_authorized'; end if;
  return query
    with r as (
      select f.created_at,
             (select min(t.created_at) from public.chat_threads t where t.find_me_post_id = f.id) as first_reply
        from public.find_me_posts f
       where f.created_at > now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
    )
    select count(*)::integer,
           count(r.first_reply)::integer,
           round((percentile_cont(0.5) within group (order by extract(epoch from (r.first_reply - r.created_at)) / 60.0)
                  filter (where r.first_reply is not null))::numeric)::integer
      from r;
end; $function$;
revoke all on function public.admin_find_me_stats(integer) from public, anon;
grant execute on function public.admin_find_me_stats(integer) to authenticated;
