# Brief: "Give your link, not your number" (draft script, waiting for the owner's OK)

Step 3 of the process: words only. One scene, as asked (owner, 2026-12-09). Idea: TODO.md IDEA-58.

## The idea in one line
A buyer asks for a Vellfire in a post. Two sellers reply. Seller 1 leaves a phone number. Seller 2
leaves a Drevo link. Only one of the two replies gets the buyer to the car in one tap.

## What the product really does (checked 2026-12-09)
| Claim in the ad | True? | Where |
|---|---|---|
| The link opens the seller's page with their stock | Yes | `/s/:slug`, `src/pages/SalesmanProfilePage.jsx` |
| The link shows a preview card (photo, name, cars for sale) when pasted | Yes | `api/card.js?kind=agent`, URL from `agentShareImage()` |
| The WhatsApp button on a car already has the message written | Yes: "Hi, I'm interested in the 2019 Toyota Vellfire ... (RM ...). <link>" | `src/components/ShowroomCard.jsx:223-226` |
| Your number is not shown on the page | Yes (CDP-3, every button goes through `/api/wa`) | `src/utils/sellerWhatsApp.js:15` |
| "The buyer has to save your number" | **NO.** WhatsApp can message an unsaved number. Never say it. | |

Flag: that prefilled message is **English only**. In the BM cut the buyer's sent message would read
in English. Either accept it (it is what the app really sends), or fix the prefill to follow the
page language before the ad runs. Decide before stills.

## Scene (one scene, about 9 s, 1080x1920)

Look: a comment-thread layout **in Drevo's own style**, not a copy of Threads. White page, black text,
round avatars, thin grey reply line. **No Threads logo, no Threads icons, no Meta name** (`DESIGN.md`
section 7: never draw a third-party app's interface or logo; Meta's trade dress counts). It reads as
"a social post" without being theirs.

People are made up. The screenshot's real seller (name, photo, phone number) is NOT used.

| Time | Picture | Text on screen (BM / EN) | Sound |
|---|---|---|---|
| 0.0 s | Post already on screen (hook at frame 0): avatar `@hafiz.cari.kereta`, post text. Headline above it. | Headline: **"Siapa dapat customer ni?"** / **"Who gets this buyer?"** (line 2 red). Post: "Cari Vellfire bawah RM200k. Ada?" / "Looking for a Vellfire under RM200k. Anyone?" | pop per word |
| 1.2 s | Reply 1 drops in (Rise): `@seller.satu`, "Ada bro. Boleh wasap ya. 012-345 6789" (fake number) | | pop |
| 2.4 s | A thumb hovers over the number. Small counter appears beside it, digits tick up 1-10 in grey: the work the buyer has to do. | Label under it: "Buka WhatsApp. Taip 10 nombor. Tanya ada stok apa." / "Open WhatsApp. Type 10 digits. Ask what's in stock." | key ticks (10) |
| 4.0 s | Reply 2 drops in: `@aiman.drevo`, "Ada 3 unit, tengok sini:" + the **real link preview card** (captured from `api/card.js`, sample seller) | | pop + ding |
| 5.0 s | Tap on the preview card. The card grows into the real seller page (recorded in the harness, sample data), scrolled to a Vellfire. | | click + tick, whoosh |
| 6.3 s | Tap the car's WhatsApp button. A plain white message bubble (ours, not WhatsApp's UI) rises with the prefilled text already in it. Ring on the text. | Label: "Mesej dah siap. Tekan hantar." / "Message already written. Just send." | click, chime |
| 7.6 s | Hold. Headline swaps (word exit, word pop). | **"Jangan bagi nombor. *Bagi link.*"** / **"Stop giving your number. *Give your link.*"** | riser into it, impact |
| 9.0 s | End | Fine print at y ~1380: "Contoh data." / "Sample data." | |

Colour: the thread is white (60%), black text and avatars (10%), red on headline line 2, the ring and
the reply-2 avatar border. The page recording keeps its real colours. Measure with `tools/palette.py`.

## Pushback
1. **One scene has no offer.** It sells the idea, not Drevo: nothing says what Drevo is or what it costs.
   Suggest a 3 s CTA end card after it (reuse `Cta`): "Buat page anda di drevo.my" + "Percuma" (Lite is
   free and gets the page + prefilled WhatsApp). Your call.
2. **The 10-digit counter is the strongest beat**, but it must not imply "you must save the number"
   (false). The label says "type 10 digits", which is true.
3. **Vellfire under RM200k**: picked because it's believable for a used Vellfire. The sample listing in
   the recording must match that price, or the ad contradicts itself.
4. If the clip is posted on Threads itself, it looks like a real thread at first glance. That's the
   point, but keep the fine print "Contoh data" visible so nobody reads it as a real seller's thread.

## Next step after your OK
Stills of the 5 key moments in BM and EN (contact sheet in `final/`), with the palette check.

## Changes after the owner's OK (2026-12-09)
- Car is the **Alphard** (the owner's own premiummotors listing, 2025 Alphard Z, RM295,000): real
  ShowroomCard via `harness/link.jsx` + `harness/link.cjs`, real link preview from `api/card.js`.
- **The thread copies the Threads app's reply screen** (owner: "almost exactly the same so people
  recognise it"): dark, app bar, avatar line, community tag, icon row. Made-up people, made-up
  community, no Threads logo or Meta name. This breaks 60/30/10 in the first 5 s (black ~35%): owner's call.
- **The chat after "WhatsApp seller"** is a plain drawn chat screen with the app's real pre-filled
  text. No WhatsApp logo, green or name in its chrome (Meta brand rules: no implied endorsement).
- Added the 3.75 s CTA (Drevo Lite, free, up to 10 cars, `planConfig.js`).

## Round 3 (owner, 2026-12-09): link the CAR, not the page
- Seller 2's reply links `drevo.my/showroom/toyota-alphard-2025-2893`; its preview is the car's own photo + og:title (what Threads shows for that link).
- The tap opens the LIVE car page (captured from drevo.my, both languages), then Contact, the real "Contact the seller" sheet, WhatsApp.
- The chat shows the message the car page builds since WA-NOFORM (no name form): "Hi, I'm interested in the Toyota Alphard Z listed at RM 295,000. Found on Drevo: <link>?e=<code>". The code is a sample of the real format.
- Scene is 11.6 s, ad 15.35 s. Open: the live page's Contact button and sheet are in English in the BM cut (that is the app today). The prefilled message is English in both cuts.

## Round 4: copy checked against docs/VOICE.md (on staging)
- BM headlines: "customer" -> "pembeli", "link" -> "pautan", end card "Pautan sendiri, percuma." (no `anda`, no "page").
- End-card tag line is this ad's own: "Tag kawan yang jual kereta" / "Tag a friend who sells cars" (the shared one said "Tag kawan SA anda").
- Thread characters (buyer, Seller 1, premiummotors) keep chat Malay: they are people, not Drevo's system voice.

## Round 5 (owner, 2026-12-09, after an outside review): restructure, 17.15 s
- 0-2 s big type only: "Ramai cari kereta. / Siapa dapat pembeli?" ("buyer" refused: VOICE no-mix).
- 2-6.8 s thread, close-up, text cut to the story; the ask highlighted; owner's line over the number:
  "Takda orang rajin / simpan nombor." Drevo reply + car preview ringed, tapped.
- 6.8-11.6 s live car page as a close-up (camera pans to Contact), WhatsApp ringed, chat slides up;
  "Nombor dah ada / dalam WhatsApp dia." (true: the chat stays in the buyer's WhatsApp list).
- 11.6-13.4 s red card "Jangan bagi nombor. / Bagi pautan."; then the Drevo wordmark + Lite offer.
- Refused from the review: "DREVO PREMIUM" on the end card (the free page is Lite; Premium is RM35, so
  "percuma" next to Premium misleads), and 85-90% width (TikTok's right rail: readable box is x 60-900).

## Round 6 (owner, 2026-12-09): all three posts on one screen + the question
- No scroll: the buyer's ask, Seller 1's number and premiummotors' car link sit on one screen
  (Threads-style avatar column, compact link card).
- Beats: number reply ringed (dashed) under "Takda orang rajin simpan nombor", then all three held
  under "Kalau jadi pembeli, nak tekan yang mana?" (2 s), then the number reply dims, the car link is
  ringed red and tapped. Ad is 18.45 s.

## Round 7 (owner, 2026-12-09): a full-height phone + camera moves
- One phone (840x1260, to y 1712, status bar + island) holds all three screens: thread -> live car page
  (re-captured at the screen's 390x592 shape) -> chat with a keyboard open.
- Question beat: camera in on Seller 1 (dashed outline) ~1 s, out, in on the Drevo reply ~1 s, out,
  then the number reply dims and the car link is tapped. A white band under the headline hides the
  phone top while zoomed.
- TikTok caption zone (below ~1440): the Contact tap happens with the camera moved in (button at
  ~y 1250), and the chat's message sits above the keyboard (~y 1100). Fine print fades while zoomed.
- Ad is 18.9 s.

## Round 8: sound (2026-12-09)
- Owner: the synth music read as "AI slop", so the ad ships EFFECTS ONLY (`link-fx-<lang>.wav`) and a song from TikTok's
  Commercial Music Library is added when posting. Never rip a TikTok song into the file.
- Owner: the "malas" trumpet and the whooshes hurt the ears and ran past their moment. Now soft wooden mallets
  (`mallet`, `soft_down`, `soft_up`, `soft_tap` in score.py). No whooshes. Every sound starts ON its beat, never before:
  the let-down plays 3.0-3.6 s (number ringed) and is silent before the link arrives at 4.4 s.
- Cue list: `make-audio-link.cjs`, read from `src/link/timeline.json`, so sound cannot drift off the picture.
