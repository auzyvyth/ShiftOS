-- ASK-5 (owner, 2026-12-06): every time the marketplace assistant fails a buyer, keep the buyer's
-- message AND the bot's reply, so the owner can read in the console what it did not understand.
-- Kinds: unclear (could not read it), no_match (understood, no car fits), ignored_words (some
-- words were left out), asked_human (wanted a person), error (the bot crashed).
--
-- One migration: a table nobody can touch directly, one public write function, three
-- superadmin-only functions. Queued for the 00:00-09:00 MYT window. The app calls the write
-- function inside try/catch, so nothing breaks before this runs.
--
-- PDPA: the text is masked in the DB as well as in the browser (phone-like digit runs, emails,
-- links), cut short, carries no user id (only a random per-tab session id), and is purged after
-- 90 days by the write function itself (no cron: IO-1).

begin;

create table if not exists public.assistant_failures (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  session_id  text,
  kind        text not null check (kind in ('unclear','no_match','ignored_words','asked_human','error')),
  user_text   text not null,
  bot_text    text,
  detail      jsonb,
  page        text,
  resolved_at timestamptz
);
create index if not exists assistant_failures_created_idx on public.assistant_failures (created_at desc);
create index if not exists assistant_failures_session_idx on public.assistant_failures (session_id, created_at desc);

alter table public.assistant_failures enable row level security;
revoke all on public.assistant_failures from public, anon, authenticated;
-- no policies on purpose: only the definer functions below read or write it.

-- Shared masking: runs on the server whatever the browser sent.
create or replace function public._assistant_mask(p text, p_max int)
returns text
language sql
immutable
set search_path = public
as $$
  select left(
    regexp_replace(
      regexp_replace(
        regexp_replace(coalesce(p, ''), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+', '[email]', 'g'),
        '(https?://|www\.)\S+', '[link]', 'g'),
      '\d([\s-]?\d){6,}', '[number]', 'g'),
    p_max);
$$;
revoke all on function public._assistant_mask(text, int) from public, anon, authenticated;

-- The browser's write path. Public by necessity (buyers are signed out or anonymous guests), so it
-- validates everything, caps volume and never returns a row.
create or replace function public.log_assistant_failure(
  p_session text, p_kind text, p_user text, p_bot text, p_detail jsonb default null, p_page text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := public._assistant_mask(p_user, 200);
  v_sid  text := left(coalesce(p_session, ''), 40);
begin
  if p_kind is null or p_kind not in ('unclear','no_match','ignored_words','asked_human','error') then return; end if;
  if length(btrim(v_user)) = 0 then return; end if;
  -- volume caps: one tab, and the whole site
  if v_sid <> '' and (select count(*) from assistant_failures where session_id = v_sid and created_at > now() - interval '1 hour') >= 40 then return; end if;
  if (select count(*) from assistant_failures where created_at > now() - interval '1 hour') >= 2000 then return; end if;
  -- the same message twice in a minute is one failure
  if exists (select 1 from assistant_failures where session_id = v_sid and kind = p_kind and user_text = v_user and created_at > now() - interval '1 minute') then return; end if;

  insert into assistant_failures (session_id, kind, user_text, bot_text, detail, page)
  values (nullif(v_sid, ''), p_kind, v_user, public._assistant_mask(p_bot, 600),
          case when p_detail is not null and length(p_detail::text) <= 1500 then p_detail else null end,
          left(p_page, 40));

  if random() < 0.01 then delete from assistant_failures where created_at < now() - interval '90 days'; end if;
end;
$$;
revoke all on function public.log_assistant_failure(text, text, text, text, jsonb, text) from public;
grant execute on function public.log_assistant_failure(text, text, text, text, jsonb, text) to anon, authenticated;

-- Console: the list. Superadmin only (checked inside; `authenticated` includes guest buyers).
create or replace function public.get_assistant_failures(
  p_kind text default null, p_days int default 7, p_resolved boolean default false, p_limit int default 200)
returns table (id uuid, created_at timestamptz, session_id text, kind text, user_text text, bot_text text, detail jsonb, page text, resolved_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_superadmin() then raise exception 'not allowed'; end if;
  return query
    select f.id, f.created_at, f.session_id, f.kind, f.user_text, f.bot_text, f.detail, f.page, f.resolved_at
    from assistant_failures f
    where f.created_at > now() - make_interval(days => greatest(1, least(coalesce(p_days, 7), 90)))
      and (p_kind is null or f.kind = p_kind)
      and ((p_resolved and f.resolved_at is not null) or (not coalesce(p_resolved, false) and f.resolved_at is null))
    order by f.created_at desc
    limit greatest(1, least(coalesce(p_limit, 200), 500));
end;
$$;
revoke all on function public.get_assistant_failures(text, int, boolean, int) from public, anon;
grant execute on function public.get_assistant_failures(text, int, boolean, int) to authenticated;

-- Console: totals, the messages that fail again and again, and the words it keeps skipping.
create or replace function public.get_assistant_failure_summary(p_days int default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 7), 90)));
begin
  if not public.is_superadmin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'total', (select count(*) from assistant_failures where created_at > v_from and resolved_at is null),
    'by_kind', coalesce((select jsonb_object_agg(kind, n) from (
        select kind, count(*) n from assistant_failures where created_at > v_from and resolved_at is null group by kind) k), '{}'::jsonb),
    'repeated', coalesce((select jsonb_agg(r) from (
        select lower(user_text) as text, kind, count(*) as n, max(created_at) as last_seen
        from assistant_failures where created_at > v_from and resolved_at is null
        group by lower(user_text), kind having count(*) > 1 order by count(*) desc, max(created_at) desc limit 10) r), '[]'::jsonb),
    'words', coalesce((select jsonb_agg(w) from (
        select lower(x) as word, count(*) as n
        from assistant_failures f, jsonb_array_elements_text(case when jsonb_typeof(f.detail->'ignored') = 'array' then f.detail->'ignored' else '[]'::jsonb end) x
        where f.created_at > v_from and f.resolved_at is null
        group by lower(x) order by count(*) desc limit 10) w), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_assistant_failure_summary(int) from public, anon;
grant execute on function public.get_assistant_failure_summary(int) to authenticated;

-- Console: "I dealt with this" / "put it back".
create or replace function public.set_assistant_failures_resolved(p_ids uuid[], p_resolved boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_n integer;
begin
  if not public.is_superadmin() then raise exception 'not allowed'; end if;
  update assistant_failures set resolved_at = case when p_resolved then now() else null end where id = any(p_ids);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.set_assistant_failures_resolved(uuid[], boolean) from public, anon;
grant execute on function public.set_assistant_failures_resolved(uuid[], boolean) to authenticated;

commit;
