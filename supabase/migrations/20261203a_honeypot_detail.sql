-- HONEYPOT-1 detail (owner, 2026-12-03). QUEUED, apply after midnight Malaysia time, nobody live.
-- Makes every tripwire touch carry as much as we can honestly learn about the visitor, and folds a
-- burst from one visitor into one row with a count (a scanner sends hundreds a minute).
-- Generic only: no decoy names here, the repo is public.
--
-- This DROPS the 5-argument honeypot_record and creates a 6-argument one. A plain CREATE OR REPLACE
-- would leave two functions with the same name (CLAUDE.md "params reordered" trap). The edge
-- middleware retries with the old 5 arguments if this has not been applied yet, so a release made
-- before the migration loses no hit.

begin;

alter table public.honeypot_hits
  add column if not exists country  text,
  add column if not exists city     text,
  add column if not exists referer  text,
  add column if not exists method   text,
  add column if not exists req_path text,
  add column if not exists hits     integer     not null default 1,
  add column if not exists last_at  timestamptz not null default now(),
  add column if not exists detail   jsonb;

create index if not exists honeypot_hits_ip_idx on public.honeypot_hits (ip, last_at desc);

drop function if exists public.honeypot_record(text, text, text, text, text);

create or replace function public.honeypot_record(
  p_kind text, p_name text, p_action text,
  p_ip text default null, p_ua text default null,
  p_detail jsonb default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  h       json;
  cl      json;
  d       jsonb := coalesce(p_detail, '{}'::jsonb);
  hd      jsonb := '{}'::jsonb;
  k       text;
  v_ip    text;
  v_ua    text;
  v_role  text;
  v_anon  boolean;
  v_uid   uuid;
  v_id    bigint;
  v_in    boolean;
  v_geo   text;
  v_key   text;
begin
  -- Request context when the touch came through the API (decoy table or RPC). The edge middleware
  -- sends its own headers inside p_detail instead.
  begin h  := nullif(current_setting('request.headers', true), '')::json;
  exception when others then h := null; end;
  begin cl := nullif(current_setting('request.jwt.claims', true), '')::json;
  exception when others then cl := null; end;

  if h is not null and not (d ? 'headers') then
    foreach k in array array[
      'user-agent','referer','origin','accept','accept-language','accept-encoding','content-type',
      'content-length','x-forwarded-for','x-real-ip','x-client-info','sec-ch-ua','sec-ch-ua-mobile',
      'sec-ch-ua-platform','sec-fetch-site','sec-fetch-mode','sec-fetch-dest','cf-ipcountry','cf-ray',
      'prefer','range','x-request-id'
    ] loop
      if h->>k is not null then hd := hd || jsonb_build_object(k, left(h->>k, 300)); end if;
    end loop;
    d := d || jsonb_build_object('headers', hd);
  end if;

  if cl is not null and not (d ? 'jwt') then
    d := d || jsonb_build_object('jwt', jsonb_strip_nulls(jsonb_build_object(
      'role', cl->>'role', 'is_anonymous', cl->>'is_anonymous', 'aal', cl->>'aal',
      'session_id', cl->>'session_id', 'iat', cl->>'iat', 'exp', cl->>'exp')));
  end if;

  begin v_in := current_setting('request.method', true) is not null and current_setting('request.method', true) <> '';
  exception when others then v_in := false; end;
  if v_in and not (d ? 'api') then
    d := d || jsonb_build_object('api', jsonb_build_object(
      'method', current_setting('request.method', true), 'path', left(current_setting('request.path', true), 200)));
  end if;

  v_ip := coalesce(nullif(trim(p_ip), ''), nullif(trim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)), ''));
  v_ua := left(coalesce(p_ua, h->>'user-agent', d #>> '{headers,user-agent}'), 300);
  v_role := current_setting('request.jwt.claim.role', true);
  begin v_uid := auth.uid(); exception when others then v_uid := null; end;
  v_anon := coalesce(cl->>'is_anonymous', 'false') = 'true';

  -- Keep one row small: cap the stored detail.
  if length(d::text) > 8000 then
    d := jsonb_build_object('truncated', true, 'head', left(d::text, 7500));
  end if;

  -- One visitor, same decoy, same action within 30 s = the same row, counted.
  select id into v_id
    from public.honeypot_hits
   where ip is not distinct from v_ip and kind = p_kind and name = p_name
     and action is not distinct from p_action and last_at > now() - interval '30 seconds'
   order by id desc limit 1;

  if v_id is not null then
    update public.honeypot_hits
       set hits = hits + 1, last_at = now(),
           detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{last_payload}', coalesce(d->'payload', 'null'::jsonb))
     where id = v_id;
  else
    insert into public.honeypot_hits (kind, name, action, ip, user_agent, role, uid,
                                      country, city, referer, method, req_path, detail)
    values (p_kind, p_name, p_action, v_ip, v_ua, v_role, v_uid,
            left(coalesce(d #>> '{geo,country}', d #>> '{headers,cf-ipcountry}'), 8),
            left(d #>> '{geo,city}', 80),
            left(coalesce(d #>> '{headers,referer}', d #>> '{headers,origin}'), 300),
            left(coalesce(d->>'method', d #>> '{api,method}', p_action), 12),
            left(coalesce(d->>'path', d #>> '{api,path}'), 200),
            d);

    -- Alert only on a NEW row, so a flood is one alert, not hundreds. A signed-in account touching a
    -- decoy is far more serious than a scanner, so it has its own key and is not held back by noise.
    v_in := v_uid is not null and not v_anon and coalesce(v_role, '') = 'authenticated';
    v_geo := nullif(concat_ws(', ', nullif(d #>> '{geo,city}', ''), nullif(d #>> '{geo,country}', '')), '');
    v_key := 'honeypot:' || p_kind || case when v_in then ':user' else '' end;
    begin
      perform public.notify_ops(v_key,
        case when v_in then 'Tripwire touched by a SIGNED-IN account' else 'Tripwire touched' end || E'\n'
        || p_kind || ' / ' || p_name || ' / ' || coalesce(p_action, '?')
        || ' / ' || coalesce(v_ip, 'no ip') || coalesce(' / ' || v_geo, '')
        || E'\nDetails: console > Safety > Tripwire');
    exception when others then
      raise warning 'honeypot_record: notify failed: %', sqlerrm;
    end;
  end if;

  -- Retention: 90 days, and never more than 20000 rows however hard someone floods it.
  delete from public.honeypot_hits where last_at < now() - interval '90 days';
  delete from public.honeypot_hits where id < (select max(id) from public.honeypot_hits) - 20000;
exception when others then
  raise warning 'honeypot_record failed: %', sqlerrm;
end $$;

revoke all on function public.honeypot_record(text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.honeypot_record(text, text, text, text, text, jsonb) to service_role;

-- Decoy tables: also keep what the visitor tried to write (the row they sent), capped.
create or replace function public.honeypot_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare p jsonb;
begin
  if tg_op = 'DELETE' then
    p := jsonb_build_object('old', to_jsonb(old));
  elsif tg_op = 'UPDATE' then
    p := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  else
    p := jsonb_build_object('new', to_jsonb(new));
  end if;
  if length(p::text) > 4000 then p := jsonb_build_object('truncated', left(p::text, 3900)); end if;
  perform public.honeypot_record('table', tg_table_name, tg_op, null, null, jsonb_build_object('payload', p));
  return null;
end $$;
revoke all on function public.honeypot_trg() from public, anon, authenticated;

commit;
