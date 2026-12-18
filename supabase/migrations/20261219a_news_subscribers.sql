-- Drevo News newsletter signups (article /articles/upcoming-cars-malaysia-2027).
--
-- Nobody reads or writes the table directly: RLS on, no policies, every grant
-- revoked from anon/authenticated. A signup goes through news_subscribe() and an
-- opt-out through news_unsubscribe(token), both SECURITY DEFINER. The token is a
-- password (CLAUDE.md "A share token is a PASSWORD"), so it is only ever taken as
-- an ARGUMENT, never matched by a policy or view, and never returned to a browser.
--
-- Not built yet: sending. Before the first newsletter goes out, add a
-- confirmation email (double opt-in, sets confirmed_at) and send ONLY to rows with
-- confirmed_at set and unsubscribed_at null. A public form can be fed anyone's
-- address, so an unconfirmed row is not consent from the inbox owner.

create table if not exists public.news_subscribers (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (email = lower(email) and length(email) <= 254),
  topics            text[] not null default '{all}'
                    check (cardinality(topics) between 1 and 3 and topics <@ array['all','proton','perodua']::text[]),
  source            text check (length(source) <= 80),
  consent_text      text not null,
  consented_at      timestamptz not null default now(),
  confirmed_at      timestamptz,
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  unsubscribed_at   timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.news_subscribers enable row level security;
revoke all on public.news_subscribers from public, anon, authenticated;

create or replace function public.news_subscribe(p_email text, p_topics text[] default '{all}', p_source text default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email  text := lower(btrim(coalesce(p_email, '')));
  v_topics text[];
begin
  if length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then
    return false;
  end if;
  select coalesce(array_agg(distinct t), '{}') into v_topics
    from unnest(coalesce(p_topics, '{}')) t
   where t in ('all', 'proton', 'perodua');
  if cardinality(v_topics) = 0 or 'all' = any(v_topics) then v_topics := '{all}'; end if;
  -- Crude brake on a script filling the table: a newsletter this size does not
  -- get 300 signups an hour. Answer false, the page says "try again later".
  if (select count(*) from public.news_subscribers where updated_at > now() - interval '1 hour') >= 300 then
    return false;
  end if;
  insert into public.news_subscribers (email, topics, source, consent_text)
  values (v_email, v_topics, left(p_source, 80),
          'Signed up on drevo.my to get Drevo News by email: car launches, prices and Malaysian car news. Unsubscribe any time.')
  on conflict (email) do update
     set topics = excluded.topics, source = excluded.source, consent_text = excluded.consent_text,
         consented_at = now(), unsubscribed_at = null, updated_at = now();
  -- Same answer for a new and a known address: the form must not reveal who is subscribed.
  return true;
end;
$$;

create or replace function public.news_unsubscribe(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if p_token is null then return false; end if;
  update public.news_subscribers
     set unsubscribed_at = coalesce(unsubscribed_at, now()), updated_at = now()
   where unsubscribe_token = p_token
  returning id into v_id;
  return v_id is not null;
end;
$$;

-- Both must be callable by a signed-out visitor (the form, the email link).
revoke all on function public.news_subscribe(text, text[], text) from public;
revoke all on function public.news_unsubscribe(uuid) from public;
grant execute on function public.news_subscribe(text, text[], text) to anon, authenticated;
grant execute on function public.news_unsubscribe(uuid) to anon, authenticated;
