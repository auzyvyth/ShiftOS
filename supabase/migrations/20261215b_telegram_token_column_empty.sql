-- SEC-TG step 2 (2026-12-15): empty the old `profiles.telegram_bot_token` column.
-- QUEUED. Apply ONLY after 20261215a is applied, the edge functions send-telegram + telegram-notify are
-- deployed, and the production deploy of this PR is READY. Before that, old code still reads the column.
--
-- What it does:
--   1. Copies any token that is still only in the old column (should be none: 20261215a's trigger copies
--      every new one). It never overwrites a row already in profile_secrets, because the old column can
--      hold an older token than the one saved since through set_my_telegram_bot_token.
--   2. Empties the old column.
--   3. The guard trigger now also empties the column on every save, so an old open tab that still sends
--      a token puts it in the private table and nowhere else.
-- The column stays (screens load profiles with select('*'), which breaks if a column is revoked or dropped).

begin;

insert into public.profile_secrets (profile_id, telegram_bot_token)
select id, btrim(telegram_bot_token)
from public.profiles
where nullif(btrim(telegram_bot_token), '') is not null
on conflict (profile_id) do nothing;

set local session_replication_role = replica;
update public.profiles set telegram_bot_token = null where telegram_bot_token is not null;
set local session_replication_role = origin;

create or replace function public.profile_telegram_token_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_tok text := nullif(btrim(new.telegram_bot_token), '');
begin
  -- An old open tab still saves the token on the profile. Move it to the private table.
  -- (On INSERT the profile row does not exist yet, so it cannot be copied; signup never sets it.)
  if tg_op = 'UPDATE' and v_tok is not null then
    insert into public.profile_secrets (profile_id, telegram_bot_token)
    values (new.id, v_tok)
    on conflict (profile_id) do update
      set telegram_bot_token = excluded.telegram_bot_token, updated_at = now();
  end if;
  new.telegram_bot_token := null;

  new.telegram_bot_set := exists (
    select 1 from public.profile_secrets s
    where s.profile_id = new.id and nullif(btrim(s.telegram_bot_token), '') is not null
  );
  return new;
end;
$function$;
revoke all on function public.profile_telegram_token_guard() from public, anon, authenticated;

commit;

-- Probe after applying:
--   select count(*) from profiles where telegram_bot_token is not null;   -- 0
--   select count(*) from profiles where telegram_bot_set;                 -- same as before
--   Send a test from Settings > Telegram on a dealer account, and check one ops alert still lands.
