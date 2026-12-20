create extension if not exists pgcrypto;
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage; create schema cron; create schema extensions;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid() primary key, bucket_id text, name text, owner uuid, owner_id text, created_at timestamptz default now());
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create table cron.job(jobid serial, jobname text, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job(jobname,schedule,command) values(n,s,c) returning jobid $$;
create function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname=n returning true $$;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
grant all on storage.objects to authenticated, service_role;

create table public.profiles(id uuid primary key, role text, full_name text, email text, phone text, whatsapp_number text, dealer_id uuid);
create table public.car_listings(id uuid primary key default gen_random_uuid(), brand text, model text, dealer_id uuid, status text, assigned_to uuid);
create table public.find_me_posts(id uuid primary key default gen_random_uuid(), brand text, model text);
create table public.leads(id uuid primary key default gen_random_uuid(), dealer_id uuid, salesman_id uuid, buyer_name text, phone text, buyer_email text, car_listing_id uuid, stage text, lead_source text, notes text, is_deleted boolean, created_at timestamptz default now(), updated_at timestamptz);
create table public.salesman_notifications(salesman_id uuid, type text, title text, body text, ref_id uuid);
create table public.dealer_notifications(dealer_id uuid, type text, title text, body text, ref_id uuid);
create table public.push_log(users uuid[], title text, body text);
create table public.chat_threads(id uuid primary key default gen_random_uuid(), listing_id uuid, dealer_id uuid, salesman_id uuid, buyer_id uuid, buyer_label text, buyer_is_anon boolean default false, lead_id uuid, status text default 'open', created_at timestamptz default now(), last_message_at timestamptz, last_sender_role text, buyer_unread int default 0, seller_unread int default 0, buyer_email_notified_at timestamptz, find_me_post_id uuid, buyer_revealed boolean default false);
create table public.chat_messages(id uuid primary key default gen_random_uuid(), thread_id uuid not null references public.chat_threads(id) on delete cascade, sender_role text not null, sender_id uuid, body text not null, body_ai text not null default '', has_sensitive boolean not null default false, created_at timestamptz not null default now(), delivered_at timestamptz, read_at timestamptz, listing_id uuid references public.car_listings(id),
  constraint chat_messages_body_len check (char_length(body) >= 1 and char_length(body) <= 4000),
  constraint chat_messages_role_chk check (sender_role = any(array['buyer','seller'])));
alter table public.chat_messages enable row level security;
alter table public.chat_threads enable row level security;
grant all on public.chat_messages, public.chat_threads to authenticated, service_role;

create function public.get_my_dealer_id() returns uuid language sql stable security definer set search_path=public as $$ select dealer_id from profiles where id = auth.uid() $$;
create function public.is_superadmin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and role='superadmin') $$;
create function public.redact_for_ai(t text) returns text language sql immutable as $$ select regexp_replace(t, '01[0-9]{8,9}', '[number hidden]', 'g') $$;
create function public.normalize_my_phone(t text) returns text language sql immutable as $$ select t $$;
create function public.push_to_users(u uuid[], title text, body text, url text, tag text) returns void language sql as $$ insert into public.push_log values(u,title,body) $$;
create function public.get_cron_edge_key() returns text language sql as $$ select 'k' $$;
