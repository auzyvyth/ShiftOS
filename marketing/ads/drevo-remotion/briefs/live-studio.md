# Brief: Drevo Live studio ad (draft script, waiting for the owner's OK)

Step 3 of the process in `LESSONS.md`: words only. No stills until the owner approves this.
Owner's shape (2026-11-29): old calculator, clean swipe, new calculator, click around up close,
Budget up close with typing, zoom out to the result. Improved below.

## What is real (checked in the staging code, `67839ac`)
| What | Where |
|---|---|
| The studio is a stage style the seller picks: Adjust > Look > Stage style. Classic stays the default. **Premium only** (`dark && !basic`) | `LivePresenter.jsx:453-456, 1239` |
| Desktop = one board: audience screen (left), seller controller (right) | `LiveStudio.jsx` header comment |
| Controller: Car / Budget / Docs, tenure, deposit chips + typed deposit, rebate switch, Next car | `liveCopy.js` `STUDIO_COPY` |
| Four on-screen scenes: Payment Comparison, Specifications, Promotion, Loan Documents | `STUDIO_COPY.sc` |
| Budget: monthly budget or take-home pay, cars sorted Fits / Almost / Heavy, Viewer mode | `STUDIO_COPY` budget keys |
| Every number comes from the old maths, the studio owns none | `LiveStudio.jsx` header comment |
| NOT new: the Budget tab and its 35% rule already existed in Classic. Say "redesigned", never "new" | `LivePresenter.jsx` Budget |

## Pushback on the brief (short)
1. **A swipe is fine, but make it a red wipe.** Our rule is a hard cut to red at a topic change, never a
   fade (`STYLE.md`). Old to new is one topic, so a hard-edged red panel sweeps across in 0.35 s (the card
   language, not a soft slide) and the new screen is already behind it.
2. **Do not call Budget new.** It existed. The honest story is "same numbers, a stage built for the camera",
   and the new things are the look, the scenes and the controller/stage split. Budget is the second half
   because it is the most useful thing to watch, not because it is new.
3. **The studio is dark; our ad is 60% white.** Real footage keeps its colours, so the screens sit inside white
   device frames on the red floor. I will run `tools/palette.py` and report the split before you see stills.
4. **Premium only.** The CTA must say Premium. A Lite seller who taps will find Classic, so the last line also
   says where to switch it on (Adjust > Look).
5. **It is on staging, not production.** The ad cannot go live before the studio does (release after midnight,
   nobody live). Do you want the render to wait for that?
6. **No invented numbers.** All prices and variants are the sample Perodua price list, labelled "Contoh /
   Sample". The rebate scene only shows a figure if I type one in the controller on camera, also labelled.

## Hook (first 5 s carry the whole sale)
Old Classic calculator, price on screen, 2 s. Red wipe. Drevo Live studio fills the frame, Axia, big RM 446
rolling to its value. Headline: **"Live anda, / naik taraf."** / **"Your Live, / upgraded."**
Source for the picture: the real component, harness `?dark=1&cars=perodua`.

## Scenes (about 32 s, 1080x1920, BM + EN)
| Time | Picture | Headline BM / EN |
|---|---|---|
| 0-2.2 | Classic calculator on a monitor, deposit chip tapped, number rolls (the "before") | (headline already up) |
| 2.2-3.0 | Red wipe left to right, studio behind it, Drevo wordmark lands | Live anda, naik taraf. / Your Live, upgraded. |
| 3.0-5.0 | Studio full, Axia, monthly rolls | |
| 5.0-12 | Close-up (zoom 1.6x) on the controller: tap 9 years, tap 20% deposit, number rolls on the stage. Zoom out, Next car: Myvi slides in. Variant chip tap | Satu tekan. Penonton nampak. / One tap. Viewers see it. |
| 12-14 | RED CARD, hard cut | Sekarang: Babak / Now: Scenes |
| 14-19 | Tap Payment Comparison: table pops on the stage (monthly by deposit). Then Specifications | Jadual bayaran, terus di skrin. / The payment table, on screen. |
| 19-21 | RED CARD, hard cut | Sekarang: Bajet / Now: Budget |
| 21-27 | Budget up close: tap the field, zoom to it, type 6 5 0 0 digit by digit (key clicks), zoom out slowly: cars sort into Fits / Almost / Heavy with counts. Tap Take-home pay: the 35% rule line stays visible | Taip bajet. Kereta yang muat keluar. / Type a budget. The cars that fit appear. |
| 27-30 | Phone: the controller in the hand, the clean portrait stage beside it. Contact switch shown OFF | Pegang kawalan. Penonton nampak pentas. / You hold the controls. Viewers see the stage. |
| 30-32 | White end card: Drevo wordmark, "Drevo Premium", price from `planConfig.js` at render time, "Adjust > Look > Drevo Live". Fine print: "Contoh data. Bank yang tentukan." / "Sample data. The bank decides." | Cuba Drevo Premium / Try Drevo Premium |

Chapters are 0.75 s each, so real runtime is about 32 s. The hook into the tour is one continuous move (no card).

## Motion (premium feel; details in `AnimationStyle.md`)
- Device on the red floor with a contact shadow, slow 1.0 to 1.6 camera push on every "up close", 0.8 s ease out.
- Cursor is a soft black dot with a press ring, landing on the real button positions captured by the harness.
- Numbers roll (the app's own `RollingNumber` motion), typed digits pop one at a time with a key click.
- One element at a time. No fast moves. Reduced to three sounds: whoosh (wipe), card hit, key click, plus the score.

## Sound
Original score (`score.py`), cues from the timeline: wipe whoosh at 2.2, tap ticks, key clicks per digit,
card hits at 12 and 19. No voice-over. Target -14 LUFS.

## Open questions for the owner
1. Run the render after the studio ships to production, or ahead of it?
2. Show the phone beat (27-30) or cut it to land at about 28 s?
3. Seller language flip (the EN/BM button on the stage) as a 1 s beat? It is real and fast to show.
4. Real Perodua cut-outs are from the mockup folder. OK to use them in an ad, or do you want the owner's own
   photos? (Copyright: the owner took them or has permission, per `CLAUDE.md` NEWCAR-1.)

## Owner's decisions (2026-11-29)
- Make it now, do not wait for the studio to ship. EN/BM flip beat: yes. Brands: Perodua AND the others
  (Honda, Jaecoo, Proton, Toyota) with a "whatever brand you sell, we got you" beat.
- Build shot by shot, a short test clip each, approved before the next.
- Camera: handheld, slightly unstable, a little twist (approved recipe: `AnimationStyle.md` section 8).

## Shot list and status
| # | Shot | Status |
|---|---|---|
| 1 | Budget: cursor to the stage field, push in, type RM 2300, pull back to the 16 cars that fit | APPROVED (`StudioBudget`) |
| 2 | Before/after: Classic calculator, red wipe, the studio | to do |
| 3 | The stage (pentas): "Perodua je? Jangan risau, kami ada-", Next car swaps Myvi > X50 > City > Vios > J7 on desktop, brand word lands per swap, whip-pan to the phone stage for the last car (`StudioBrands`) | sent for OK |
| 4 | "Satu tekan. Penonton terus nampak.": tap 9 years / 20% on the controller, camera swings to the stage's monthly rolling, then Payment Comparison opens and the camera pushes onto the table (`StudioScene`) | sent for OK |
| 5 | EN/BM flip on the stage | to do |
| 6 | Phone: the controller in hand, the clean stage | to do |
How to rebuild: harness `?dark=1&cars=all` from a staging checkout, `node harness/record-studio.cjs sbudget <lang>`,
copy the clicks JSON to `src/studio/`, fonts from `@fontsource/outfit` into `public/fonts/`.

Owner's rules for every shot (2026-11-29): ALWAYS the desktop view; the phone only as the last beat of a shot,
and on the phone it is always the stage (pentas), never the controller. Frame the stage, not the controller.

Owner (2026-11-29, after shot 3's test): drop the phone whip from the stage shot. The phone belongs at the END of
the whole video, with the CTA. Do not re-edit the stage shot now; do it when the full video is assembled.
