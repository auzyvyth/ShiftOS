-- SEC-TG (2026-12-15): the Telegram bot token moves out of `profiles` into its own private table.
-- QUEUED, not applied. Release order (one slot, after midnight, nobody live):
--   1. apply THIS file
--   2. deploy the edge functions `send-telegram` and `telegram-notify` (they read the new table and
--      fall back to the old column, so they work before and after step 4)
--   3. merge the PR (the screens need `telegram_bot_set` and `set_my_telegram_bot_token` from this file)
--   4. once the production deploy is READY, apply 20261215b (empties the old column)
--
-- Why, in plain words: people who can read a dealer's profile row (their linked staff) could also read
-- the bot token in it, and the CRM screen read it into the browser to send booking alerts. A token is a
-- password for the bot. After this, only the server reads it; screens only learn "a bot is connected".
--
-- What it does:
--   1. New table `profile_secrets`, one row per profile. RLS on, no policy, nothing granted to anon or
--      authenticated: only the service role and the definer functions below touch it.
--   2. New column `profiles.telegram_bot_set` (true/false). The guard trigger in step 5 sets it from the
--      table on every save, so writing it directly changes nothing.
--   3. Copies today's tokens into `profile_secrets`.
--   4. `set_my_telegram_bot_token(p_token)`: the one way the app saves (or clears) a token, own row only.
--   5. Guard trigger on profiles: a token an old open tab still writes to the old column is copied into
--      `profile_secrets`, so nothing is lost before 20261215b empties the column.
--   6. `notify_ops` reads the token from the new table (old column as fallback).
--
-- Probe after applying (as postgres): see the block at the end of this file.

begin;

-- 1. The private table ------------------------------------------------------------------------
create table if not exists public.profile_secrets (
  profile_id          uuid primary key references public.profiles(id) on delete cascade,
  telegram_bot_token  text,
  updated_at          timestamptz not null default now()
);
alter table public.profile_secrets enable row level security;
revoke all on table public.profile_secrets from public, anon, authenticated;
comment on table public.profile_secrets is
  'Server-only secrets per profile (SEC-TG 2026-12-15). RLS on, no policy, no grants to anon/authenticated. Read by edge functions with the service role and by definer functions. Never add a policy that lets a browser read it.';

-- 2. The status flag screens read -------------------------------------------------------------
alter table public.profiles add column if not exists telegram_bot_set boolean not null default false;
comment on column public.profiles.telegram_bot_set is
  'True when a Telegram bot token is saved in profile_secrets. Kept true to that table by profile_telegram_token_guard; holds no secret. SEC-TG 2026-12-15.';

-- 3. Copy today's tokens ----------------------------------------------------------------------
insert into public.profile_secrets (profile_id, telegram_bot_token)
select id, btrim(telegram_bot_token)
from public.profiles
where nullif(btrim(telegram_bot_token), '') is not null
on conflict (profile_id) do update
  set telegram_bot_token = excluded.telegram_bot_token, updated_at = now();

-- 5. Guard trigger (created before the flag backfill so the two agree) -----------------------
create or replace function public.profile_telegram_token_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_tok text := nullif(btrim(new.telegram_bot_token), '');
begin
  -- An old open tab still saves the token on the profile. Keep a copy in the private table.
  -- (On INSERT the profile row does not exist yet, so nothing can be copied; signup never sets it.)
  if tg_op = 'UPDATE' and v_tok is not null
     and new.telegram_bot_token is distinct from old.telegram_bot_token then
    insert into public.profile_secrets (profile_id, telegram_bot_token)
    values (new.id, v_tok)
    on conflict (profile_id) do update
      set telegram_bot_token = excluded.telegram_bot_token, updated_at = now();
  end if;

  new.telegram_bot_set := exists (
    select 1 from public.profile_secrets s
    where s.profile_id = new.id and nullif(btrim(s.telegram_bot_token), '') is not null
  );
  return new;
end;
$function$;
revoke all on function public.profile_telegram_token_guard() from public, anon, authenticated;

drop trigger if exists trg_zzz_telegram_token_guard on public.profiles;
create trigger trg_zzz_telegram_token_guard
  before insert or update on public.profiles
  for each row execute function public.profile_telegram_token_guard();

-- Backfill the flag without running the other profile triggers (they have side effects on save).
set local session_replication_role = replica;
update public.profiles p
   set telegram_bot_set = true
 where exists (
   select 1 from public.profile_secrets s
   where s.profile_id = p.id and nullif(btrim(s.telegram_bot_token), '') is not null
 );
set local session_replication_role = origin;

-- 4. The one way the app saves a token -------------------------------------------------------
create or replace function public.set_my_telegram_bot_token(p_token text)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_tok text := nullif(btrim(coalesce(p_token, '')), '');
begin
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not_authenticated';
  end if;
  -- Same rule as send-telegram: buyers (and guests) have no bot.
  if not exists (
    select 1 from public.profiles
    where id = v_uid and role is not null and role <> 'buyer'
  ) then
    raise exception 'forbidden';
  end if;

  if v_tok is null then
    delete from public.profile_secrets where profile_id = v_uid;
  else
    -- A BotFather token is digits, a colon, then letters/digits/_/-.
    if length(v_tok) > 200 or v_tok !~ '^[0-9]+:[A-Za-z0-9_-]+$' then
      raise exception 'invalid_token';
    end if;
    insert into public.profile_secrets (profile_id, telegram_bot_token)
    values (v_uid, v_tok)
    on conflict (profile_id) do update
      set telegram_bot_token = excluded.telegram_bot_token, updated_at = now();
  end if;

  -- The guard trigger recomputes the flag from the table; this update just fires it.
  update public.profiles set telegram_bot_set = (v_tok is not null) where id = v_uid;
  return v_tok is not null;
end;
$function$;
revoke all on function public.set_my_telegram_bot_token(text) from public, anon;
grant execute on function public.set_my_telegram_bot_token(text) to authenticated;

-- 6. notify_ops reads the private table ------------------------------------------------------
-- Same body as before; only the token lookup changed.
create or replace function public.notify_ops(p_key text, p_text text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_token  text;
  v_chat   text;
  v_last   timestamptz;
  v_title  text;
  v_body   text;
  v_admins uuid[];
begin
  -- ONE throttle for both channels, and it runs FIRST. It used to sit after the
  -- "is the Telegram bot configured" bail-out, so with no bot the state row was
  -- never written — fine when Telegram was the only channel, wrong now that a
  -- push depends on the same gate.
  select last_alerted_at into v_last from ops_alert_state where alert_key = p_key;
  if v_last is not null and v_last > now() - interval '15 minutes' then
    return;
  end if;

  insert into ops_alert_state(alert_key, last_alerted_at)
  values (p_key, now())
  on conflict (alert_key) do update set last_alerted_at = now();

  -- ── Telegram (ops channel) ────────────────────────────────────────────────
  -- SEC-TG 2026-12-15: the token lives in profile_secrets; the profiles column is the
  -- fallback until 20261215b empties it.
  select coalesce(nullif(btrim(s.telegram_bot_token), ''), nullif(btrim(p.telegram_bot_token), '')),
         coalesce(p.telegram_chat_id, p.telegram_channel_id)
    into v_token, v_chat
  from profiles p
  left join profile_secrets s on s.profile_id = p.id
  where p.role in ('superadmin','owner')
    and coalesce(nullif(btrim(s.telegram_bot_token), ''), nullif(btrim(p.telegram_bot_token), '')) is not null
  order by (p.role = 'superadmin') desc
  limit 1;

  if v_token is not null and v_chat is not null and btrim(v_chat) <> '' then
    perform net.http_post(
      url     := 'https://api.telegram.org/bot' || btrim(v_token) || '/sendMessage',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body    := jsonb_build_object(
                   'chat_id', btrim(v_chat),
                   'text', p_text,
                   'disable_web_page_preview', true
                 )
    );
  end if;

  -- ── Web push (platform admin's phone / desktop) ───────────────────────────
  -- The message is built as "headline\ndetail...", so the first line is the
  -- notification title and the rest is the body.
  v_title := split_part(p_text, E'\n', 1);
  v_body  := left(nullif(btrim(substr(p_text, length(v_title) + 2)), ''), 300);

  select array_agg(id) into v_admins from profiles where role = 'superadmin';

  if v_admins is not null then
    -- Tag by alert family ('err', 'anom', 'new_signup', 'pending_listing') so a
    -- second alert of the same kind replaces the first on the device instead of
    -- stacking. push_to_users swallows its own failures.
    perform push_to_users(
      v_admins,
      coalesce(v_title, 'ShiftOS ops'),
      coalesce(v_body, ''),
      '/platform',
      'ops:' || split_part(coalesce(p_key, 'ops'), ':', 1)
    );
  end if;
exception when others then
  return;  -- never surface alerting failure to the originating transaction
end;
$function$;

commit;

-- Probe after applying (run as postgres, then roll back):
--   select count(*) from profile_secrets;                         -- same as tokens copied
--   select count(*) from profiles where telegram_bot_set;          -- same number
--   select has_table_privilege('anon', 'public.profile_secrets', 'select'),
--          has_table_privilege('authenticated', 'public.profile_secrets', 'select');  -- false, false
--   select has_function_privilege('anon', 'public.set_my_telegram_bot_token(text)', 'execute');  -- false
--   Then run get_advisors (security).
