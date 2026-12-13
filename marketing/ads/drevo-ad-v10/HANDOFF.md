# Drevo ad v10: handoff (next job: a 30-second version)

The owner approved v10 (69.6 s, 1080x1920). The next job is a **30 s TikTok/Reels cut**
built from this same engine.

Read first: `docs/drevo-ad-v10-notes.md` (scene map, every caption with its time, copy rules,
lessons) and `docs/saas-video-research.md`.

## What is in this folder
| Path | What |
|---|---|
| `index.html` | The whole video: a canvas renderer at 540x960 logical, 2x = 1080x1920, 30 fps. `window.draw(t)` / `prep(t)` / `END`. Edit `SHOTS_DEF`, `CAPS`, `T` (fixed times) here. |
| `clips.js` | Frame count + tap positions of each recorded clip (`window.CLIPS`). |
| `clips/*.mp4` | The 7 recorded app clips used (p1 p7 p11 w1 b4 b11 l1). `./unpack.sh` turns them into `f/<clip>/NNNN.jpg`, which the renderer reads. |
| `tl.cjs` | Prints shots + captions and writes `cues.json` (every sound's time). Run after any timing change. |
| `render.cjs` | `node render.cjs <endSec> '' <startSec>` writes `frames/NNNN.png`. Run 4 in parallel on ranges. `0` as end = to the END. |
| `stills.cjs` | `node stills.cjs 1.2,5.0 outdir` = single checks. |
| `synth.py` | Original score + sound design from `cues.json` -> `score.wav` (-14 LUFS, <= -1 dBTP). Deterministic. Needs numpy, scipy, pyloudnorm. |
| `analyze.py`, `stats.py` | "Listen with code": spectrogram, loudness per section, phone-speaker sim, sound-vs-music levels. |
| `rec/` | Recorders to re-record a clip. `rec.cjs` + `plan_page.js` (seller page, needs the staging app on :5300, run vite with `vite.rec.stg.mjs` from inside a staging checkout). `live3.cjs` (Live presenter, needs `marketing/ads/drevo-remotion/harness` vite on :5199). Fixtures: `fx_*.js`. The car photos the fixtures load (`/rec/*.webp|png`) are NOT committed (public repo): copy them from `drevo-remotion/harness/photos`. |

## Build steps
```
./unpack.sh
node tl.cjs && python3 synth.py
for r in "17.4 '' 0" "34.8 '' 17.4" "52.2 '' 34.8" "0 '' 52.2"; do eval node render.cjs $r & done; wait
ffmpeg -framerate 30 -i frames/%04d.png -i score.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset slow -crf 16 -x264-params aq-mode=3 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 256k -movflags +faststart -shortest out.mp4
```
- The opening (0–14 s) is slow: about 0.5 s a frame because of motion blur. Everything after renders in about 4 minutes.
- Playwright: use the preinstalled one. Never `npm i playwright` here: its browser won't exist.

## How the 30 s cut should go (research + owner feedback)
- Hook on frame 0 with the buyer's question.
- One benefit per chapter, with each UI shot held 4–6 s.
- CTA with the logo, "RM35 / bulan", "7 hari percuma" and drevo.my, inside the safe zone.
- The owner said v5-short was **too fast**. Show what the BUYER gets, not every feature.
- A possible order:
  - hook bubbles (~2.5 s);
  - one-line problem (~2 s);
  - reveal (~1.5 s);
  - Page: models + instalment (~6 s);
  - DSR: link → RM 836 / documents (~7 s);
  - Live: budget list (~6 s);
  - CTA (~5 s).
- Show the owner the script and a few stills before the full render (`drevo-remotion/LESSONS.md` approval steps).

## Non-negotiables
- Say "Drevo" only, never XDrive or ShiftOS. No "anda".
- Never imply the bank approves. Keep the fine print over every number.
- No invented numbers or claims. A proof beat needs real data from the owner.
- Never use the owner's own screen recordings; record your own.
- No linear motion and no hard cuts in this ad. Captions must land on the action they describe.
- Note: `drevo-remotion/STYLE.md` (white world, hard red cards, Remotion) describes the earlier ads. The owner approved this dark, canvas-rendered look for v9/v10.

## Open items
- The live app still crops the car photos in the budget list (`object-fit: cover` on
  `.ls-brow .lg img` / `.ls-best .lg img`, `src/components/live/LiveStudio.jsx:973-975`). The
  video fixed it in the recording only. The owner hasn't decided yet.
- The owner's live profile quote still says "You get the car". The video uses
  "Harga, ansuran dan loan, semua jelas sebelum datang." (fixture only).
- Finished MP4s (v9, v10) are not in the repo; the owner has them from the chat.
