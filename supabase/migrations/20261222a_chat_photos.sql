-- CHAT-PHOTOS (2026-12-20): both sides of a chat can send photos.
--
-- NOT APPLIED YET. Staging and drevo.my share one database, so this runs only
-- in the 00:00-09:00 MYT window, or when Airy says so. Apply it BEFORE the
-- app code that sends photos is released; the app code is written so that
-- reading chat still works if this has not run (it just cannot send photos).
--
-- How the pieces connect
--   app  (src/lib/chatPhotos.js)            uploads to bucket chat-images at
--                                           {thread_id}/{uuid}.jpg|png|webp
--   storage policies (section 2)            only the two sides of that thread
--                                           may upload or read; uploader or
--                                           superadmin may delete
--   chat_messages.image_paths (section 3)   the message points at up to 4 of
--                                           those paths, checked by the insert
--                                           policy (section 4)
--   chat_redact_message (section 5)         a photo-only message gets body_ai
--                                           "Gambar", so the inbox preview,
--                                           push, unread email and lead note
--                                           (all of which read body_ai) say
--                                           "Gambar" without any change to
--                                           chat_after_message or the two
--                                           notify-* edge functions
--   chat_images_due_for_purge (section 6)   lists files to delete; the edge
--                                           function purge-chat-images deletes
--                                           them (SQL may not delete storage
--                                           files directly: storage.protect_delete)
--   cron purge-chat-images (section 7)      runs that edge function daily
--
-- "Seller" here is the same as chat today (chat_thread_role): the salesman on
-- the thread OR anyone at the same dealership. So a dealership's whole team
-- can see photos a buyer sent into one of its chats.

-- 1. Private bucket. 5 MB, photos only. The app re-encodes to JPEG (WebP/PNG
--    only for a transparent cut-out), which also strips EXIF/GPS location.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-images', 'chat-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Storage policies.
--
-- The folder name is cast to uuid only after a regex check. A policy's
-- conditions are not guaranteed to run left to right, so a bare
-- (storage.foldername(name))[1]::uuid could throw on another bucket's files.

-- Role of the current user in the thread that owns this file, or null.
create or replace function public.chat_image_thread_role(p_name text)
returns text
language sql stable security definer
set search_path to 'public'
as $$
  select case
           when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           then public.chat_thread_role(split_part(p_name, '/', 1)::uuid)
         end;
$$;

-- May the current user upload this file? Must be a side of an OPEN thread, and
-- the name must be exactly {thread_id}/{uuid}.jpg|png|webp (no sub-folders, no "..").
create or replace function public.chat_image_can_upload(p_name text)
returns boolean
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce(
    p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    and public.chat_image_thread_role(p_name) is not null
    and exists (select 1 from public.chat_threads t
                 where t.id = split_part(p_name, '/', 1)::uuid and t.status = 'open'),
    false);
$$;

drop policy if exists chat_images_insert on storage.objects;
create policy chat_images_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat-images'
    -- No guest (anonymous) uploads, same rule as car_docs_owner_insert.
    and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
    and public.chat_image_can_upload(name)
  );

-- Reading is what lets the app make a short signed link. Anonymous buyers on a
-- dealer subdomain may still SEE photos in their own thread.
drop policy if exists chat_images_read on storage.objects;
create policy chat_images_read on storage.objects
  for select to authenticated
  using (bucket_id = 'chat-images' and public.chat_image_thread_role(name) is not null);

drop policy if exists chat_images_delete on storage.objects;
create policy chat_images_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'chat-images' and (owner_id = (select auth.uid())::text or public.is_superadmin()));
-- No UPDATE policy: a sent photo cannot be swapped for another file.

-- 3. The message points at its photos.
alter table public.chat_messages add column if not exists image_paths text[];

-- A message may now have no text if it carries at least one photo.
alter table public.chat_messages drop constraint if exists chat_messages_body_len;
alter table public.chat_messages add constraint chat_messages_body_len
  check (char_length(body) <= 4000
         and (char_length(body) >= 1 or coalesce(cardinality(image_paths), 0) >= 1));

alter table public.chat_messages drop constraint if exists chat_messages_image_paths_chk;
alter table public.chat_messages add constraint chat_messages_image_paths_chk
  check (image_paths is null or cardinality(image_paths) between 1 and 4);

-- 4. Insert policy: same as before, plus the photo check.
--    Every path must sit in THIS thread's folder, so a message cannot point at
--    another chat's photo.
create or replace function public.chat_message_images_ok(p_thread_id uuid, p_paths text[])
returns boolean
language sql stable
set search_path to 'public'
as $$
  select p_paths is null
      or (cardinality(p_paths) between 1 and 4
          and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
          and not exists (
            select 1 from unnest(p_paths) as p(path)
             where p.path is null
                or p.path !~ ('^' || p_thread_id::text
                              || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$')));
$$;

drop policy if exists chat_messages_participant_insert on public.chat_messages;
create policy chat_messages_participant_insert on public.chat_messages
  for insert to public
  with check (
    sender_id = (select auth.uid())
    and sender_role = public.chat_thread_role(thread_id)
    and public.chat_rate_ok()
    and exists (select 1 from public.chat_threads t where t.id = chat_messages.thread_id and t.status = 'open')
    and (listing_id is null or (sender_role = 'seller' and public.chat_can_send_car(thread_id, listing_id)))
    and public.chat_message_images_ok(thread_id, image_paths)
  );

-- 5. Preview text. body_ai is what every notification and inbox preview reads,
--    so a photo-only message reads "Gambar" everywhere. has_sensitive is worked
--    out from the real text first, so "Gambar" is never shown as hidden text.
create or replace function public.chat_redact_message()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  new.body_ai       := public.redact_for_ai(new.body);
  new.has_sensitive := (new.body_ai is distinct from new.body);
  if coalesce(new.body, '') = '' and coalesce(cardinality(new.image_paths), 0) > 0 then
    new.body_ai := 'Gambar';
  end if;
  return new;
end;
$$;

-- 6. Retention: which files to delete.
--    a) photos in a thread that is no longer open (closed or blocked) and has
--       had no message for 90 days. chat_threads has no closed_at column, so the
--       last message time stands in for "when it closed";
--    b) files whose thread no longer exists (account purge cascades);
--    c) files uploaded but never sent in a message (a cancelled send).
--    Anything under a day old is left alone so an upload in progress is safe.
create or replace function public.chat_images_due_for_purge(p_limit int default 500)
returns table(path text)
language sql stable security definer
set search_path to 'public', 'storage'
as $$
  select o.name
    from storage.objects o
    left join public.chat_threads t on t.id::text = split_part(o.name, '/', 1)
   where o.bucket_id = 'chat-images'
     and o.created_at < now() - interval '1 day'
     and (
       t.id is null
       or (t.status <> 'open' and coalesce(t.last_message_at, t.created_at) < now() - interval '90 days')
       or not exists (select 1 from public.chat_messages m
                       where m.thread_id = t.id and o.name = any (m.image_paths))
     )
   order by o.created_at
   limit greatest(1, least(coalesce(p_limit, 500), 1000));
$$;

revoke all on function public.chat_images_due_for_purge(int) from public, anon, authenticated;
grant execute on function public.chat_images_due_for_purge(int) to service_role;

-- 7. Daily at 03:30 UTC (11:30 AM MYT). Deploy the edge function
--    purge-chat-images BEFORE this runs, or the call just returns 404.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'purge-chat-images') then
    perform cron.unschedule('purge-chat-images');
  end if;
end $$;

select cron.schedule('purge-chat-images', '30 3 * * *', $cron$
  select net.http_post(
    url     := 'https://lemdkdizdlcirhbzqlos.supabase.co/functions/v1/purge-chat-images',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || coalesce(public.get_cron_edge_key(), '')
    ),
    body    := '{}'::jsonb
  );
$cron$);
