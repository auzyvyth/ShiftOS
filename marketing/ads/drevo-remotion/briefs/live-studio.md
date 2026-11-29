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

## Script v2 (owner's words, 2026-11-29): the ad grows from "Live studio" into "Drevo for SAs"
Owner's rules from the shot tests: hold every text ~2 s BEFORE the camera moves, so it can be read;
keep texts simple (2-5 words a line). Music only, no voice-over (STYLE.md): the owner's lines become short
on-screen headlines, in the owner's own BM.

| # | Time | Picture | On screen (BM) | EN cut |
|---|---|---|---|---|
| 1 HOOK | 0-4 s | Red slot-machine reel spins (casino roulette): "Sales Advisor" fixed, the brand reel spins Proton > Perodua > Jaecoo > Honda > Toyota, slows, lands. White room, red reel window | **Sales Advisor** / [reel] | same, brand names don't translate |
| 2 | 4-7 s | Reel freezes, words land | **Nak sales naik** / **tiap bulan?** | Want more sales / every month? |
| 3 | 7-10 s | Hard cut, red card with the Drevo wordmark | **Kenalkan, Drevo.** | Meet Drevo. |
| 4 LIVE | 10-18 s | Stage shot (every brand swaps) then "one tap" swing | **Live presentation** / **kemas & cantik.** then **Nampak lebih** / **profesional.** | Live presentation / clean & sharp. / Look more / professional. |
| 5 | 18-20 s | Red card | **Profesional perlu** / **alat profesional.** | Pros need / pro tools. |
| 6 FOLLOW-UP | 20-27 s | Premium dashboard: "This week" list, leads sorted, a reminder ringing | **Ramai prospek?** then **Drevo asingkan** / **& ingatkan siapa nak follow up.** | Lots of prospects? / Drevo sorts them / and reminds you who to follow up. |
| 7 PAGE (the best bit) | 27-35 s | Red card "Yang paling best?" then the seller page: name card, cars, "recently sold", booking pass | **Page sendiri.** then **Lead kenal awak** / **& kereta yang dah terjual.** then **Terus booking.** | Your own page. / Leads see who you are / and the cars you've sold. / Book straight away. |
| 8 CTA | 35-40 s | The phone (stage, held in hand), Drevo wordmark | **Mula sekarang di drevo.my** / **atau mesej saya, saya tolong set-up.** | Start now at drevo.my / or message me, I'll set you up. |

Checked in the code (2026-11-29): follow-up = This week list + nudges (`src/utils/thisWeek.js`, `useNudges`); page =
recently sold car + month, no price (`get_agent_recent_sales`), real booking (`BookBlock.jsx`, `get_booking_slots`).
Premium only: the studio, follow-up reminders and the full page. Live studio itself is on staging, not production.
Claims kept honest: "nak sales naik?" stays a QUESTION (no promise of more sales); "kereta yang dah terjual" =
the cars sold on Drevo, never a typed number.

## First full cut (2026-11-29): `DrevoLive-ms` / `DrevoLive-en` (`src/studio/DrevoLiveAd.jsx`), 53.9 s, no sound yet
Order (owner: page FIRST): roulette hook > "Nak sales naik tiap bulan?" > Kenalkan Drevo > Page sendiri (name card) >
Terus booking (visit pass) > card Live presentation > Every brand (stage) > Satu tekan > card Profesional perlu alat
profesional > This week follow-up > CTA phone "Cuba Premium percuma 7 hari", drevo.my, "mesej saya, saya tolong set-up".
- "The NEW one" (owner, twice): studio = `LiveStudio` from staging; seller page = the staging build (`ShowroomHero`)
  run locally (`npx vite` in a staging worktree, xlsx dep removed for install only) because the staging host is
  blocked from the container. Recorded on the owner's own account premiummotors, cookies refused (no analytics).
- premiummotors has no sales or reviews on the page, so "kereta yang dah terjual" became "Lead kenal siapa awak"
  (ID verified by Drevo, replies within 5 min measured, 28 for sale). The page UI is English in both cuts (real).
- Every shot: text first, camera waits 2 s (`lead`). Phone only at the end (CTA). Brands shot cut before its whip.

## Script v3 (owner, 2026-11-29 evening): narrated text, the owner's long lines, no casino
Owner's notes on cut 1: use MY long lines, made better; the hook looked like a casino machine (keep the rolling,
drop the background, a line under the text); text-only scenes too long; text should NARRATE in real time,
selling (reference: a TikTok where words arrive one by one as the sentence is read, the key word lands, then the
camera flies into the text into the next idea); the page must not hard cut: one continuous scroll, ease in/out.
Text style: words land one by one (~0.2 s each), key words red, each line held ~1.2 s after its last word,
then the camera pushes THROUGH the text into the next shot. Text-only moments max ~1.5 s.

| # | Time | Picture | Narrated text (BM) | EN |
|---|---|---|---|---|
| 1 | 0-3.5 | White room, no box. "Sales Advisor" in ink, under it the brand ROLLS (Proton, Perodua, Jaecoo, Honda, Toyota) in red and lands on Toyota; a thin red line draws under it | Sales Advisor / **Toyota** | same |
| 2 | 3.5-6.5 | Same room, words narrate | Nak naikkan **sales** / **setiap bulan?** | Want more **sales** / **every month?** |
| 3 | 6.5-8.5 | Words narrate, camera flies into "profesional" | Dan nampak / **lebih profesional?** | And look / **more professional?** |
| 4 | 8.5-10 | Red, 1.5 s | Kenalkan, **Drevo.** (white logo) | Meet **Drevo.** |
| 5 PAGE | 10-21 | ONE take of the seller page: hero, then a slow eased scroll to the cars, then on to booking; day + time + "Price and financing" tapped, the visit pass fills | Mula dengan **page sendiri.** > Lead kenal **siapa awak,** > nampak **kereta yang awak jual,** > dan terus **booking.** | Start with **your own page.** > Leads see **who you are,** > the **cars you sell,** > and **book you** straight away. |
| 6 LIVE | 21-27.5 | Every-brand stage clip (desktop) | Bila live, **kemas & cantik.** > Perodua je? **Jangan risau, kami ada—** (brand names land) | When you go live, **clean & sharp.** > Just Perodua? **Don't worry, we got—** |
| 7 | 27.5-34 | One-tap clip | Satu tekan, **penonton terus nampak.** > Anda nampak **lebih profesional.** | One tap, **viewers see it.** > You look **more professional.** |
| 8 | 34-35.5 | Red, 1.5 s | Profesional perlukan **alat profesional.** | Pros need **pro tools.** |
| 9 FOLLOW | 35.5-42 | "Minggu ni" list, tick tapped | Buat marketing, **ramai prospek?** > Jangan risau, Drevo **asingkan & ingatkan** > siapa nak **follow up.** | Marketing brings **lots of prospects?** > Drevo **sorts them & reminds you** > who to **follow up.** |
| 10 CTA | 42-48 | Phone in hand (stage), white room | Mula sekarang di **drevo.my** > Cuba Premium **percuma 7 hari.** > Atau mesej saya, **saya tolong set-up.** | Start now at **drevo.my** > Try Premium **free for 7 days.** > Or message me, **I'll set you up.** |

Truth check: "kereta yang awak jual" = the cars for sale on the page (premiummotors has 28; no sales history shown,
so no "berapa banyak dah jual"). "Nak naikkan sales?" stays a question.

## v4 (2026-11-29 night): after an outside review the owner shared. `DrevoLiveV4` (`src/studio/DrevoLiveV4.jsx`), 43 s
Owner's picks: DARK automotive room for this ad (house rule is 60/30/10 white; owner chose dark here), his lines merged
into 8 screens, ONE red card (Kenalkan Drevo), everything else moves inside ONE monitor: its screen slides between the
real takes (page > Live studio > one tap > Minggu ni) while one handheld camera works within the same picture; phone CTA.
Owner works visually: send a preview stills sheet before every render.

## v5 (2026-11-29): owner adds features + the S70
- Proton in "every brand" = the owner's S70 photo (an S70 RS press shot), background cut by the app's own ISNet model
  (run with onnxruntime-node, same preprocessing as src/lib/cutout), priced as the base 1.5 Lite RM 59,800 (Peninsular,
  new_car_models). Flagged to the owner: the photo shows RS styling, the price is the base variant.
- Page take `pagemodels`: hero > Pick your model (Civic, 1.5L Turbo V) > Work out my instalment (RM 1,937/mo, the page's
  own jump made an eased scroll in the recording only) > booking. Dark mode = the page's own setting, forced in the
  recording only by editing get_agent_site's answer in the browser; the seller's saved setting is untouched.
- Added, each one segment inside the same monitor: road tax & insurance renewals (Sold tab, sample buyers, clock fixed),
  loan poster (LoanPosterSheet, S70, 15% then Showroom style), loan check (LoanCheck step 1 > income). 65.8 s now.

## v6 (2026-11-29, owner: "add sounds, image is clipped, use 2nd + 3rd images, no zoom on road tax")
- Sound: `make-audio-live.cjs` -> `public/audio/live-<lang>.wav`, cues from `src/studio/v4-timeline.json` (the ONE file of
  words + timings, now read by `DrevoLiveV4.jsx` too) and the recorded taps. Music runs at the roulette's tempo (0.58 s a
  beat, first beat at 0.35 s), one rising pluck per brand, full drums after the red card, silence then a hit on the CTA.
  `score.py` takes `beat`, `beat0`, `drop`, `busy`, `oct`, `regrid` (defaults keep the older ads' music as it was).
- Poster: the S70 hero is the Drevo cut-out handed to the sheet like its Remove background button does (no crop), and
  photos 2 + 3 of the platform's S70 RS set (interior, rear) fill the Showroom style's two frames. Camera push 1.12 so
  the whole sheet stays in frame.
- Road tax & insurance: no zoom (the rows run edge to edge).

## v7 (2026-11-29, owner: "dark border at the bottom still there, the phone shape is off putting, add the laptop")
- Last scene: the floor band fades out with the monitor; nothing at the bottom.
- `Iphone` = iPhone 15 Pro to Apple's numbers (393 x 852 pt, 55 pt screen corners, Dynamic Island 126 x 37 at 11 pt,
  54 pt status bar, side buttons). The take `sbrandsphone` is recorded at 393 x 798 (the screen under the status bar).
- `Laptop` (dark 16:10, notch, low base) on the left shows the desktop Live take (`sbrands`), the phone in front.
