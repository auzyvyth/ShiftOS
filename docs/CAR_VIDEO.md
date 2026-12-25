# Car videos (CAR-VIDEO, 25 Dec 2026)

Sellers can add one short walkthrough clip of a car, see it on the car's page, and post it to their own
Facebook Page, Instagram and TikTok from the post sheet.

## How it works

```
 seller's phone                          Supabase edge function          Cloudflare R2 (bucket)
 1. picks a clip in the sell form
 2. phone shrinks it (mediabunny,  ──▶  car-video-upload: checks the  ──▶ (nothing sent yet)
    720p-ish, about 2.5 Mbps, first      login and role, signs a
    60 s, MP4)                           10-minute upload link for
                                         one MP4 of that exact size
 3. phone uploads the MP4 straight  ─────────────────────────────────▶  stores cars/<user>/<yyyymm>/<id>.mp4
 4. form saves the public link in car_listings.video_url (no new column, no migration)
 5. car page plays it with <video>; old YouTube / TikTok / Instagram links still show as before
 6. post sheet: Photos or Video. zernio-seller checks the link is ours, reads its first bytes,
    and hands the link to Zernio, which fetches the file itself
```

The video never passes through Supabase, Postgres or Vercel. Postgres keeps one link per car.

| Piece | File |
|---|---|
| Limits and the "is this our uploaded clip" check | `supabase/functions/_shared/carVideo.js` |
| Upload link signing (AWS SigV4, hand-written) | `supabase/functions/_shared/r2Presign.js`, test `npm run test:r2presign` |
| Signs upload links | `supabase/functions/car-video-upload/index.ts` |
| Shrinks on the phone | `src/lib/carVideo/shrinkVideo.js` |
| Uploads (and the no-storage-yet stub) | `src/lib/carVideo/videoStorage.js` |
| Sell form field | `src/components/carVideo/CarVideoUpload.jsx` (inside `CarForm.jsx`, Photos step) |
| Car page player | `src/components/carVideo/CarWalkthroughVideo.jsx` |
| Posting | `SellerPostSheet.jsx` (Photos / Video choice), `zernio-seller/publish.ts` (`media: "video"`) |

**Before the bucket exists** (or before `car-video-upload` is deployed) the form still shrinks the clip and
plays it back on the phone, and says nothing was saved. That is the stub; it saves nothing.

## Limits

3 to 60 seconds (longer clips keep the first 60 s), 60 MB after shrinking, MP4 only. Who can get an upload
link: signed-in, not guest, role salesman, dealer, owner, superadmin, admin or manager. The signed link fixes
the size and type, and lasts 10 minutes.

## Setting up storage (owner)

1. In Cloudflare, open R2 Object Storage and create a bucket (for example `drevo-car-videos`).
2. Give it a public address: bucket Settings > Custom Domains, connect `video.drevo.my` (needs drevo.my's DNS
   on Cloudflare). For testing only, the bucket's r2.dev public URL also works; Cloudflare limits it.
3. Bucket Settings > CORS policy:
   ```json
   [{ "AllowedOrigins": ["https://drevo.my", "https://www.drevo.my", "https://shift-os-git-staging-shift-os.vercel.app"],
      "AllowedMethods": ["PUT", "GET", "HEAD"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
   ```
4. R2 > Manage API tokens > Create API token: Object Read & Write, only this bucket.
5. Add these Supabase edge function secrets (values from steps 1 to 4, never in the repo or chat):
   `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`,
   `CAR_VIDEO_PUBLIC_BASE` (the public address from step 2, `https://`, no slash at the end).
6. Deploy `car-video-upload` (new, nothing live calls it until the app release) and `zernio-seller`
   (the posting part; this also ships the other zernio-seller changes waiting on staging).

## Not done in v1

- Removing or replacing a clip does not delete the old file from R2 (orphans cost storage, nothing else).
- No per-day upload cap per seller; abuse is limited by role, size and link expiry only.
- The 15-minute auto-post queue still posts photos only. Facebook gets a normal video post, not a Reel.
- Zernio v1's TikTok video fields (`tiktokSettings.mediaType: "video"`, creator info for video) were written
  from Zernio's docs and not tried with a real post.
