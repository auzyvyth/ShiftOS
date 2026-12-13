# Drevo ad v10: summary and lessons

**File:** `drevo-ad-v10.mp4`: 69.6 s, 1080×1920, 30 fps, H.264 + AAC 256k.
**Audience:** Malaysian car sales advisors. **Offer:** Salesman Premium, RM35/bulan, 7 hari percuma.
**Audio:** −14 LUFS integrated, −1.0 dBTP true peak, measured on the final file.

## Structure

| Time | Scene | What happens |
|---|---|---|
| 0–3.1 | Hook | Buyer questions pile up as chat bubbles, then a flood of them |
| 3.1–9.6 | Problem | Spreadsheet → calculator → chat 99+ → DITOLAK stamp, then pull back |
| 9.6–12.6 | Turn | "Pelanggan dah berubah. / Cara kita menjual?" |
| 12.6–14.4 | Reveal | Logo hit and tagline; the phone rises |
| 14.4–27.0 | Ch 1: Page sendiri | Models, instalment calculator, WhatsApp |
| 27.0–48.6 | Ch 2: Semakan DSR | WhatsApp link → buyer's own check → RM 836, DSR 26%, document list |
| 48.6–63.0 | Ch 3: Live presentation | Comments → deposit/tenure → instalment → budget list |
| 63.0–69.6 | CTA | "Bina sistem jualan." → logo, RM35 / bulan, 7 hari percuma, drevo.my |

## On-screen captions (in order)

| Start (s) | Caption |
|---|---|
| 1.2 | Soalan sama. Setiap hari. |
| 3.6 | Stok dalam spreadsheet |
| 4.8 | Kira ansuran manual |
| 6.0 | Follow-up satu-satu |
| 7.2 | Loan ditolak saat akhir |
| 8.4 | Jualan perlahan. |
| 9.7 | Pelanggan dah berubah. |
| 10.8 | Cara kita menjual? |
| 12.98 | Sistem jualan untuk sales advisor kereta |
| 14.4 | 01/03 Page sendiri |
| 15.6 | Pelanggan nak tengok stok & harga |
| 19.0 | Biar pelanggan kira sendiri |
| 23.0 | Ansuran jelas, sebelum ditanya |
| 25.0 | Terus WhatsApp, tak tunggu |
| 27.0 | 02/03 Semakan DSR |
| 28.2 | Loan jangan jadi teka-teki |
| 29.6 | Hantar link, pelanggan semak sendiri |
| 33.8 | Semakan awal dalam seminit |
| 35.3 | Tanpa IC atau slip gaji |
| 36.8 | Anggaran RM 836 sebulan |
| 39.4 | DSR 26%. Lebih jelas dulu. |
| 41.7 | Pelanggan tahu dokumen apa perlu |
| 48.6 | 03/03 Live presentation |
| 49.8 | Pelanggan tanya di live |
| 51.8 | Ubah deposit, ubah tempoh |
| 56.5 | Ansuran terus dikemas kini |
| 59.1 | Bandingkan semua model ikut bajet |
| 63.15 | Jangan sekadar tunggu rezeki. |
| 63.8 | Bina sistem jualan. |
| 65.4 | Drevo: Jualan lebih tersusun. RM35 / bulan · 7 hari percuma · drevo.my |

**Fine print**, shown over the numbers:
- Ch 1 (19–25 s): "Anggaran. Bank yang tentukan."
- Ch 2 (28.2–48.6 s): "Contoh data. Keputusan loan dibuat oleh bank."
- Ch 3 (49.8–63 s): "Anggaran. Keputusan di tangan bank."

## Copy rules

- Say **Drevo** only. Never XDrive or ShiftOS.
- No "anda" in the Malay copy.
- Never imply bank approval. Every number carries the "Anggaran / bank decides" fine print.
- No invented claims or stats. Add a proof beat only with real data (a real number or a buyer quote).
- Lead with what the **buyer** gets, not a feature list.

## Changes in v10

1. The page opening now goes S70 RS → S70 → Saga → X50, one tap about every 0.75 s. Before, it showed the S70 RS twice.
2. The "Why buy from me" quote reads "Harga, ansuran dan loan, semua jelas sebelum datang." This is only in the recording fixture; the live profile still says "You get the car".
3. Budget-list photos fit their cards. This was done with a style injected into the recording only. **The live app still crops them**: `.ls-brow .lg img` / `.ls-best .lg img` use `object-fit: cover` in `src/components/live/LiveStudio.jsx`.

## What I learned this session

### Motion
- **Never move anything linearly.** Use damped springs (position, scale, text rise) and eases (sine/cubic/quint in-out).
- **Dissolves need a symmetric ease.** An expo-out crossfade puts about 50% of the change on the first frame, which reads as a cut. Use sine in-out over about 0.4 s.
- **At chapter cards, let the camera settle (about 0.3 s) before dissolving to the next screen.** Doing both at once looks messy.
- **No dead frames.** A very slow camera float (about 1.3% scale, a few px) keeps held UI shots alive without reading as movement.
- **Motion blur** comes from sub-frame accumulation, with up to 8 samples, and only when on-screen speed is high. Slow drift stays 1 sample, so rendering stays fast.
- **Text exits with its scene.** A caption left on an empty frame after its visuals have gone looks like a mistake.
- **Recorded clips must freeze at their last intended frame.** Otherwise padded time and the CTA show unplanned app states (for example RM 0 / RM 3,200).

### Bugs worth remembering
- Setting `globalAlpha` on the canvas before a text helper that sets its own per-word alpha has no effect. The text never fades. Pass the opacity into the helper.
- The same goes for an outer `filter`: the helper resets `filter='none'` after each word.

### Sound ("hearing" with code)
- I synthesized everything from scratch: FM keys, saw pads, sub bass, kick, snap, shakers, bells, whooshes, risers, impacts. Every sound is placed from the renderer's cue list on the exact frame.
- Tools that let me check what I can't hear:
  - spectrogram with cue markers;
  - momentary loudness curve;
  - onset-vs-cue timing (all within ±15 ms);
  - share of energy in each frequency band;
  - a phone-speaker simulation (high-pass at 350 Hz plus a presence bump) with loudness per section;
  - each sound effect's level over the music;
  - left/right correlation;
  - decoded true peak.
- **Findings:**
  - The first mix was 88% energy below 250 Hz, which is mostly inaudible on phones. The fixes:
    - a high-pass on the pads;
    - a shorter kick with an audible click;
    - a mid "body" layer on the bass;
    - keys voiced higher;
    - a gentle low shelf.
  - Big hits need a mid/high "crack" layer, or they vanish on phone speakers.
  - The message flood has to **build** into the whip. Mine first got quieter; a riser underneath fixed it.
  - Keep quiet "breath" sections (turn, CTA) within about 3–4 dB of the body on phones.
  - A short silence just before the logo hit makes it land.
- Export: −14 LUFS, true peak ≤ −1 dBTP, and the video encoded with a BT.709 colour matrix so the red stays accurate.

### Production
- Never use the user's own screen recordings. I record every screen from my local staging copy with fixtures, frame by frame.
- Recording setup:
  - Page server: run `stg/node_modules/.bin/vite --config vite.rec.mjs` **from inside `scratchpad/stg`**. From anywhere else, the `@/` alias, Tailwind and the PWA plugin fail.
  - Live presenter harness: `drevo-remotion/harness`, port 5199.
  - Recorders: `rec/rec.cjs` (page clips) and `live3.cjs` (live clip). The first run after a cold start can time out; run it again.
- QA routine before sending:
  - per-frame luminance-difference scan (catches cuts and flashes) and a static-stretch scan (catches dead frames);
  - contact sheets at every caption;
  - PNG integrity check;
  - A/V offset check.

## Next options
- A 20–30 s TikTok cut: hook → 1 benefit per chapter → CTA.
- A proof beat, once there's a real number or a buyer quote.
- Fix the budget-photo crop in the live app.
