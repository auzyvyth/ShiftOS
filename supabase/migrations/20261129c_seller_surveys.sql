-- SURVEY-1 (owner 2026-11-29, IDEA-51), QUEUED: apply after midnight MYT with nobody live, NOT applied, NOT probed.
-- The owner fires a short survey pop-up from the console to sole salesmen (Lite and/or Premium) and reads the
-- answers by plan. A seller may answer by name or anonymously (when the survey allows it).
--   * Tables have RLS on and NO policy and no grant: every read and write goes through a function below.
--   * Anonymous means the answer row stores NO user id. Who answered lives only in seller_survey_responses
--     (survey_id, user_id, answered|skipped), which has no link to the answer row, so even the console
--     cannot tell which answer is whose.
--   * Plan comes from the DB (_survey_plan mirrors is_salesman_premium for a standalone salesman), never the client.
--   * Limits mirror src/utils/sellerSurvey.js (8 questions, 3-200 chars, 2-8 options of up to 60, answers up to 1000).
--   * Console functions check is_superadmin() inside; seller functions derive the caller from auth.uid().
begin;

create table if not exists public.seller_surveys (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 3 and 80),
  audience        text not null default 'all' check (audience in ('all', 'lite', 'premium')),
  allow_anonymous boolean not null default true,
  questions       jsonb not null default '[]'::jsonb,
  status          text not null default 'draft' check (status in ('draft', 'live', 'closed')),
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  sent_at         timestamptz,
  closed_at       timestamptz
);

-- Who has answered or skipped (so the pop-up never asks twice). Never joined to an answer row.
create table if not exists public.seller_survey_responses (
  survey_id  uuid not null references public.seller_surveys(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  status     text not null check (status in ('answered', 'skipped')),
  created_at timestamptz not null default now(),
  primary key (survey_id, user_id)
);

create table if not exists public.seller_survey_answers (
  id         uuid primary key default gen_random_uuid(),
  survey_id  uuid not null references public.seller_surveys(id) on delete cascade,
  user_id    uuid references public.profiles(id) on delete set null,  -- NULL = anonymous
  plan       text not null check (plan in ('lite', 'premium')),
  answers    jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists seller_survey_answers_survey on public.seller_survey_answers (survey_id);

alter table public.seller_surveys enable row level security;
alter table public.seller_survey_responses enable row level security;
alter table public.seller_survey_answers enable row level security;
revoke all on public.seller_surveys, public.seller_survey_responses, public.seller_survey_answers
  from public, anon, authenticated;

-- ---- internal helpers (not callable by anyone but other functions) ----

-- 'premium' | 'lite' | NULL (not a standalone salesman). Mirrors is_salesman_premium() for dealer_id IS NULL.
create or replace function public._survey_plan(p_user uuid)
returns text
language sql
stable
security definer
set search_path to 'pg_catalog', 'public'
as $$
  select case when p.plan = 'salesman_full' and (p.plan_expires_at > now() or p.payment_status = 'received')
              then 'premium' else 'lite' end
  from public.profiles p
  where p.id = p_user and p.role = 'salesman' and p.dealer_id is null
    and p.is_active = true and p.onboarding_complete = true
    and coalesce(p.account_status, 'active') <> 'deleted';
$$;

create or replace function public._survey_questions_ok(q jsonb)
returns boolean
language plpgsql
immutable
set search_path to 'pg_catalog', 'public'
as $$
declare
  e jsonb; o jsonb; ids text[] := '{}';
begin
  if q is null or jsonb_typeof(q) <> 'array' then return false; end if;
  if jsonb_array_length(q) < 1 or jsonb_array_length(q) > 8 then return false; end if;
  for e in select * from jsonb_array_elements(q) loop
    if jsonb_typeof(e) <> 'object' then return false; end if;
    if coalesce(e ->> 'id', '') !~ '^q[1-8]$' then return false; end if;
    if (e ->> 'id') = any(ids) then return false; end if;
    ids := ids || (e ->> 'id');
    if coalesce(e ->> 'type', '') not in ('stars', 'yesno', 'choice', 'text') then return false; end if;
    if jsonb_typeof(e -> 'text') is distinct from 'string'
       or char_length(e ->> 'text') not between 3 and 200 then return false; end if;
    if e ? 'text_ms' then
      if jsonb_typeof(e -> 'text_ms') not in ('string', 'null') then return false; end if;
      if jsonb_typeof(e -> 'text_ms') = 'string' and char_length(e ->> 'text_ms') > 200 then return false; end if;
    end if;
    if e ->> 'type' = 'choice' then
      o := e -> 'options';
      if o is null or jsonb_typeof(o) <> 'array' or jsonb_array_length(o) not between 2 and 8 then return false; end if;
      if exists (select 1 from jsonb_array_elements(o) x
                 where jsonb_typeof(x) <> 'string' or char_length(x #>> '{}') not between 1 and 60) then
        return false;
      end if;
    end if;
  end loop;
  return true;
end;
$$;

-- Keep only valid answers, keyed by question id. A skipped or invalid one is simply absent.
create or replace function public._survey_answers_clean(q jsonb, a jsonb)
returns jsonb
language plpgsql
immutable
set search_path to 'pg_catalog', 'public'
as $$
declare
  e jsonb; v jsonb; s text; t text; k text;
  res jsonb := '{}'::jsonb;
begin
  if a is null or jsonb_typeof(a) <> 'object' then return res; end if;
  for e in select * from jsonb_array_elements(q) loop
    k := e ->> 'id';
    v := a -> k;
    if v is null or jsonb_typeof(v) = 'null' then continue; end if;
    t := e ->> 'type';
    if t = 'stars' then
      if jsonb_typeof(v) in ('number', 'string') then
        s := v #>> '{}';
        if s ~ '^[1-5]$' then res := res || jsonb_build_object(k, s::int); end if;
      end if;
    elsif t = 'yesno' then
      if jsonb_typeof(v) = 'string' and (v #>> '{}') in ('yes', 'no') then
        res := res || jsonb_build_object(k, v #>> '{}');
      end if;
    elsif t = 'choice' then
      if jsonb_typeof(v) = 'string' and (e -> 'options') @> v then
        res := res || jsonb_build_object(k, v #>> '{}');
      end if;
    elsif t = 'text' then
      if jsonb_typeof(v) = 'string' then
        s := btrim(left(v #>> '{}', 1000));
        if s <> '' then res := res || jsonb_build_object(k, s); end if;
      end if;
    end if;
  end loop;
  return res;
end;
$$;

revoke all on function public._survey_plan(uuid) from public, anon, authenticated;
revoke all on function public._survey_questions_ok(jsonb) from public, anon, authenticated;
revoke all on function public._survey_answers_clean(jsonb, jsonb) from public, anon, authenticated;

-- ---- console (superadmin only) ----

create or replace function public.survey_save(
  p_id uuid, p_title text, p_audience text, p_allow_anonymous boolean, p_questions jsonb)
returns uuid
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $$
declare v_id uuid; v_status text;
begin
  if not public.is_superadmin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 3 and 80 then
    raise exception 'bad_title' using errcode = '22023';
  end if;
  if p_audience not in ('all', 'lite', 'premium') then raise exception 'bad_audience' using errcode = '22023'; end if;
  if not public._survey_questions_ok(p_questions) then raise exception 'bad_questions' using errcode = '22023'; end if;
  if p_id is null then
    insert into public.seller_surveys (title, audience, allow_anonymous, questions, created_by)
    values (btrim(p_title), p_audience, coalesce(p_allow_anonymous, true), p_questions, auth.uid())
    returning id into v_id;
    return v_id;
  end if;
  select status into v_status from public.seller_surveys where id = p_id;
  if v_status is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  -- Questions change what an answer means, so only a draft can be edited.
  if v_status <> 'draft' then raise exception 'only_draft_editable' using errcode = '22023'; end if;
  update public.seller_surveys
     set title = btrim(p_title), audience = p_audience,
         allow_anonymous = coalesce(p_allow_anonymous, true), questions = p_questions
   where id = p_id;
  return p_id;
end;
$$;

create or replace function public.survey_set_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $$
declare v_status text;
begin
  if not public.is_superadmin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select status into v_status from public.seller_surveys where id = p_id for update;
  if v_status is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_status = 'live' and v_status = 'draft' then
    update public.seller_surveys set status = 'live', sent_at = now() where id = p_id;
  elsif p_status = 'closed' and v_status = 'live' then
    update public.seller_surveys set status = 'closed', closed_at = now() where id = p_id;
  else
    raise exception 'bad_transition' using errcode = '22023';
  end if;
end;
$$;

create or replace function public.survey_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $$
begin
  if not public.is_superadmin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.seller_surveys where id = p_id and status = 'live') then
    raise exception 'close_first' using errcode = '22023';
  end if;
  delete from public.seller_surveys where id = p_id;
end;
$$;

create or replace function public.survey_list()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public'
as $$
declare r jsonb;
begin
  if not public.is_superadmin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'title', s.title, 'audience', s.audience, 'allow_anonymous', s.allow_anonymous,
      'status', s.status, 'questions', s.questions, 'created_at', s.created_at,
      'sent_at', s.sent_at, 'closed_at', s.closed_at,
      'answered', (select count(*) from public.seller_survey_responses x where x.survey_id = s.id and x.status = 'answered'),
      'skipped',  (select count(*) from public.seller_survey_responses x where x.survey_id = s.id and x.status = 'skipped'),
      'eligible', (select count(*) from public.profiles p
                    where public._survey_plan(p.id) is not null
                      and (s.audience = 'all' or s.audience = public._survey_plan(p.id)))
    ) order by s.created_at desc), '[]'::jsonb)
  into r
  from public.seller_surveys s;
  return r;
end;
$$;

-- Answers of one survey. A named answer carries the seller's name + page; an anonymous one carries neither.
create or replace function public.survey_results(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public'
as $$
declare r jsonb;
begin
  if not public.is_superadmin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'survey', jsonb_build_object('id', s.id, 'title', s.title, 'audience', s.audience, 'status', s.status,
                                 'allow_anonymous', s.allow_anonymous, 'questions', s.questions,
                                 'sent_at', s.sent_at, 'closed_at', s.closed_at),
    'skipped', (select count(*) from public.seller_survey_responses x where x.survey_id = s.id and x.status = 'skipped'),
    'answers', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'plan', a.plan, 'created_at', a.created_at, 'answers', a.answers,
               'anonymous', a.user_id is null,
               'name', case when a.user_id is null then null else coalesce(nullif(p.full_name, ''), nullif(p.dealership, '')) end,
               'slug', case when a.user_id is null then null else p.slug end
             ) order by a.created_at desc)
      from public.seller_survey_answers a
      left join public.profiles p on p.id = a.user_id
      where a.survey_id = s.id), '[]'::jsonb)
  ) into r
  from public.seller_surveys s where s.id = p_id;
  if r is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  return r;
end;
$$;

-- ---- the seller's pop-up ----

-- The ONE live survey this seller has not answered or skipped, or NULL. Not in a seller's first day.
create or replace function public.get_my_pending_survey()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public'
as $$
declare v_plan text; s public.seller_surveys;
begin
  if auth.uid() is null then return null; end if;
  v_plan := public._survey_plan(auth.uid());
  if v_plan is null then return null; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and created_at > now() - interval '1 day') then
    return null;
  end if;
  select * into s from public.seller_surveys x
   where x.status = 'live' and (x.audience = 'all' or x.audience = v_plan)
     and not exists (select 1 from public.seller_survey_responses r where r.survey_id = x.id and r.user_id = auth.uid())
   order by x.sent_at
   limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', s.id, 'title', s.title, 'allow_anonymous', s.allow_anonymous,
                            'questions', s.questions);
end;
$$;

create or replace function public.submit_survey_answer(p_survey uuid, p_answers jsonb, p_anonymous boolean)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $$
declare v_plan text; s public.seller_surveys; v_clean jsonb; v_anon boolean; n int;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  v_plan := public._survey_plan(auth.uid());
  if v_plan is null then raise exception 'sellers only' using errcode = '42501'; end if;
  select * into s from public.seller_surveys where id = p_survey and status = 'live';
  if not found or not (s.audience = 'all' or s.audience = v_plan) then
    raise exception 'survey_closed' using errcode = '22023';
  end if;
  v_anon := coalesce(p_anonymous, false);
  if v_anon and not s.allow_anonymous then raise exception 'anonymous_not_allowed' using errcode = '22023'; end if;
  v_clean := public._survey_answers_clean(s.questions, p_answers);
  if v_clean = '{}'::jsonb then raise exception 'nothing_answered' using errcode = '22023'; end if;
  insert into public.seller_survey_responses (survey_id, user_id, status)
  values (p_survey, auth.uid(), 'answered')
  on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'already_answered' using errcode = '23505'; end if;
  insert into public.seller_survey_answers (survey_id, user_id, plan, answers)
  values (p_survey, case when v_anon then null else auth.uid() end, v_plan, v_clean);
end;
$$;

-- "Do not ask me again" for this survey.
create or replace function public.skip_survey(p_survey uuid)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $$
declare v_plan text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  v_plan := public._survey_plan(auth.uid());
  if v_plan is null then raise exception 'sellers only' using errcode = '42501'; end if;
  if not exists (select 1 from public.seller_surveys
                  where id = p_survey and status = 'live' and (audience = 'all' or audience = v_plan)) then
    return;
  end if;
  insert into public.seller_survey_responses (survey_id, user_id, status)
  values (p_survey, auth.uid(), 'skipped')
  on conflict do nothing;
end;
$$;

-- Supabase grants new functions to anon directly: revoke from it by name, then grant the real roles.
revoke all on function public.survey_save(uuid, text, text, boolean, jsonb) from public, anon;
revoke all on function public.survey_set_status(uuid, text) from public, anon;
revoke all on function public.survey_delete(uuid) from public, anon;
revoke all on function public.survey_list() from public, anon;
revoke all on function public.survey_results(uuid) from public, anon;
revoke all on function public.get_my_pending_survey() from public, anon;
revoke all on function public.submit_survey_answer(uuid, jsonb, boolean) from public, anon;
revoke all on function public.skip_survey(uuid) from public, anon;
grant execute on function public.survey_save(uuid, text, text, boolean, jsonb) to authenticated;
grant execute on function public.survey_set_status(uuid, text) to authenticated;
grant execute on function public.survey_delete(uuid) to authenticated;
grant execute on function public.survey_list() to authenticated;
grant execute on function public.survey_results(uuid) to authenticated;
grant execute on function public.get_my_pending_survey() to authenticated;
grant execute on function public.submit_survey_answer(uuid, jsonb, boolean) to authenticated;
grant execute on function public.skip_survey(uuid) to authenticated;

commit;
