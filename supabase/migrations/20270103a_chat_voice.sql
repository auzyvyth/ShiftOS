-- CHAT-VOICE (2026-12-23): both sides of a Drevo chat can send a voice message (at most 1 minute).
--
-- NOT APPLIED YET. Waits for the owner's word and the 00:00-09:00 MYT window. Safe to run before or
-- after the app code: until it has run, the chat reads as before and shows no mic button.
-- Needs 20261222a_chat_photos.sql (applied). No edge function to deploy.
--
-- How the pieces connect (the same road as chat photos)
--   app  (src/lib/chatPhotos.js uploadVoice)   uploads {thread_id}/{uuid}.wav to the private
--                                              bucket chat-images (section 1)
--   chat_image_can_upload (section 2)          only a side of an OPEN thread, exact name shape
--   chat_images_read policy (unchanged)        only the two sides of that thread can get a link
--   chat_messages.audio_path (section 3)       the message points at its one file, checked by the
--                                              insert policy (section 4) to sit in THIS thread
--   chat_redact_message (section 5)            body_ai "Mesej suara" -> inbox preview, push, email
--   chat_images_due_for_purge (section 6)      keeps files a message points at; same 90 day rule
--                                              after a chat closes (purge-chat-images, unchanged)
--
-- Phone numbers: the chat hides numbers typed as text. It cannot hide one spoken in a recording.
begin;

-- 1. The bucket also takes WAV (same 5 MB limit; 1 minute is under 2 MB).
update storage.buckets
   set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'audio/wav']
 where id = 'chat-images';

-- 2. Upload names may end .wav.
create or replace function public.chat_image_can_upload(p_name text)
returns boolean
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce(
    p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|wav)$'
    and public.chat_image_thread_role(p_name) is not null
    and exists (select 1 from public.chat_threads t
                 where t.id = split_part(p_name, '/', 1)::uuid and t.status = 'open'),
    false);
$$;

-- 3. The message points at its recording. A message may have no text if it carries one.
alter table public.chat_messages add column if not exists audio_path text;

alter table public.chat_messages drop constraint if exists chat_messages_body_len;
alter table public.chat_messages add constraint chat_messages_body_len
  check (char_length(body) <= 4000
         and (char_length(body) >= 1 or coalesce(cardinality(image_paths), 0) >= 1 or audio_path is not null));

-- 4. Insert policy: as it was, plus the recording check (this thread's folder, no guests).
create or replace function public.chat_message_audio_ok(p_thread_id uuid, p_path text)
returns boolean
language sql stable
set search_path to 'public'
as $$
  select p_path is null
      or (not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
          and p_path ~ ('^' || p_thread_id::text
                        || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.wav$'));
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
    and public.chat_message_audio_ok(thread_id, audio_path)
  );

-- 5. Preview text.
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
  elsif coalesce(new.body, '') = '' and new.audio_path is not null then
    new.body_ai := 'Mesej suara';
  end if;
  return new;
end;
$$;

-- 6. The daily clean-up must not treat a sent recording as "uploaded but never sent".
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
                       where m.thread_id = t.id and (o.name = any (m.image_paths) or o.name = m.audio_path))
     )
   order by o.created_at
   limit greatest(1, least(coalesce(p_limit, 500), 1000));
$$;

revoke all on function public.chat_images_due_for_purge(int) from public, anon, authenticated;
grant execute on function public.chat_images_due_for_purge(int) to service_role;

commit;

-- Rollback (voice messages already sent would stop playing):
--   run sections 4 to 6 of 20261222a_chat_photos.sql again, then
--   drop function if exists public.chat_message_audio_ok(uuid, text);
--   alter table public.chat_messages drop column if exists audio_path;  -- after deleting voice-only rows
--   and restore chat_image_can_upload and the bucket types from 20261222a.
