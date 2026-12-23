# Photos in chat — handover (CHAT-PHOTOS, 20 Dec 2026)

Both sides of a chat (buyer and seller) can send up to 4 photos in one message.
Photos are private to that chat. This page is enough to maintain or remove the
feature without any AI help.

## What the user sees

- A photo icon in the chat composer (beside the car icon on the seller side).
- Buyer, first time only: a notice "Jangan hantar gambar kad pengenalan, slip gaji
  atau penyata bank. Penjual akan menghantar semakan loan jika perlu." with
  "Faham, pilih gambar". The seller sees the same line in the tray every time.
- After picking: a tray above the composer with the photos, "Hantar", "Batal",
  upload progress ("Memuat naik 1 daripada 3") and "Cuba semula" if an upload fails.
- In the thread: photos outside the coloured bubble, tap to open full screen
  (white background, arrows when there are several, Esc closes).
- Inbox, push and unread email say "Gambar" for a photo-only message.
- Guests (anonymous sign-in on a dealer subdomain) do not see the photo icon;
  the database refuses their uploads anyway. They can still see photos sent to them.

## How the pieces connect

```
ChatThread.jsx ──> ChatPhotoSend.jsx (button, tray, useChatPhotoSender)
      │                   │
      │                   └─> lib/chatPhotos.js
      │                         preparePhoto   re-encode to JPEG 1600px q0.8
      │                                        (strips EXIF / GPS; HEIC that the
      │                                        browser cannot read is refused,
      │                                        never uploaded as it is)
      │                         uploadPhoto    bucket chat-images,
      │                                        path {thread_id}/{uuid}.jpg
      │                         sendPhotoMessage  chat_messages row with
      │                                        body '' and image_paths
      │
      └─> Bubble ──> ChatPhotos.jsx ──> lib/chatPhotos.js signedUrls()
                                        10-minute signed links, cached

useChat.js (useChatThread) reads image_paths with the other columns; realtime
brings new photo messages in like any message.
```

## Where photos connect to the CRM and dashboard

| Place | What happens with a photo message | How |
|---|---|---|
| Chat thread (buyer and seller, every panel) | Photos show in the bubble, tap for full screen | `ChatThread.jsx` -> `ChatPhotos.jsx` |
| Lead drawer (CRM) | "Gambar dalam chat": the lead's latest 8 chat photos, tap for full screen | `leads/LeadChatPhotos.jsx`, linked through `chat_threads.lead_id` |
| Chat button on the lead, inbox badge, nav badge | Unread count goes up like a text message | `chat_after_message` (unchanged) |
| Seller inbox and buyer inbox | Last message reads "Gambar" | `body_ai`, set by `chat_redact_message` |
| New lead from a buyer's first message | Lead created or matched as before; note reads "Started an in-app chat: Gambar" | `chat_after_message` (unchanged) |
| Seller bell / push, buyer push, buyer unread email | Text reads "Gambar" | all read `body_ai` |

Tested on a throwaway local database (not live): `supabase/tests/chat-photos/run.sh`,
22 of 22 checks passed on 20 Dec 2026.

## Database (migration `supabase/migrations/20261222a_chat_photos.sql`)

| Object | What it does |
|---|---|
| bucket `chat-images` | Private, 5 MB, jpeg/png/webp only. |
| `chat_image_thread_role(name)` | Role of the current user in the chat that owns a file, or null. |
| `chat_image_can_upload(name)` | Upload allowed only to `{thread_id}/{uuid}.jpg|png|webp` of an OPEN chat the user is part of. |
| policies `chat_images_insert / _read / _delete` on `storage.objects` | Upload and read: the two sides of the chat only, no guests uploading. Delete: the uploader or a superadmin. No update policy. |
| `chat_messages.image_paths text[]` | Up to 4 paths, each inside the same chat's folder (`chat_message_images_ok`, checked by the insert policy `chat_messages_participant_insert`). |
| constraint `chat_messages_body_len` | Text may now be empty when the message has a photo. |
| `chat_redact_message()` | Sets `body_ai` to "Gambar" for a photo-only message, so every preview that reads `body_ai` (inbox, push, unread email, lead note) needs no change. `chat_after_message` is unchanged. |
| `chat_images_due_for_purge(limit)` | Lists files to delete (service role only). |
| cron `purge-chat-images` (03:30 UTC daily) | Calls the edge function `purge-chat-images`, which deletes those files through the Storage API (SQL cannot delete storage files). |

"Seller" means the same as everywhere in chat: the salesman on the chat OR anyone
at the same dealership. So a dealership's team can see photos sent to it.

## Retention

Deleted daily:
1. photos in a chat that is closed or blocked and has had no message for 90 days
   (there is no `closed_at` column, so the last message time stands in);
2. photos whose chat no longer exists (account deletion);
3. photos uploaded but never sent.

A deleted photo shows "Gambar tidak lagi tersedia" in the chat.
Try it without deleting anything: call the function with `?dry=1`.

## Order to switch it on

Done on 20 Dec 2026: steps 1 and 2 are on the live database; step 3 (release to drevo.my) waits for the owner.

1. Apply migration `20261222a_chat_photos.sql` (00:00–09:00 MYT window).
2. Deploy edge function `purge-chat-images` with verify_jwt OFF.
3. Merge and release the app code.

The app code is safe before step 1: reading chat falls back to the old columns,
and only sending a photo fails.

## Not done in this build

- A report button for one photo: the existing report flow (`listing_reports`) is
  for car listings only, so nothing fits yet.

## Voice messages (CHAT-VOICE, 23 Dec 2026)

Same road as photos, one WAV file per message, at most 1 minute. **Migration
`20270103a_chat_voice.sql` is not applied yet**; until it is, the chat shows no mic button.

- App: `chat/voiceNote.jsx` (record, player) -> `useChatThread().sendVoice` -> `lib/chatPhotos.js uploadVoice`.
- Database: `chat_messages.audio_path`; the bucket and `chat_image_can_upload` also take `.wav`;
  `chat_message_audio_ok` keeps the path inside the same chat; previews read "Mesej suara".
- Clean-up: the same `purge-chat-images` cron (its list now counts `audio_path` as in use).
- Not covered: the number-hiding rule cannot act on a number spoken in a recording.
