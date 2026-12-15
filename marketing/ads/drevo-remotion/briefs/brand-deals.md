# Brand Deals ad (Drevo Deals for advisors) - SCRIPT, gate 1 of 4

Status: script only, waiting for the owner's OK. Nothing built. Date 2026-12-15.
Audience: standalone Premium new-car advisors (owner, 2026-12-15). Language: Malay only. Goes to: WhatsApp.
Reference: the owner's loan check ad, `drevo-loancheck-30s-ms.mp4` (31.2 s, 1080x1920, -14.0 LUFS, peak -1.1 dB).

## 1. What the feature really is (read on origin/staging, 2026-12-15)
- Advisor sets an offer per MODEL card: extra rebate (RM), gifts from ONE fixed list of 10, an optional own line (80 chars),
  a last day. Stored in `page_site.promos`, read by `get_deals()`. (`docs/FEATURES.md` row OFFERS-1.)
- NEW on staging, not in production: the **wizard** (`src/components/offers/OfferWizard.jsx`, Malay words `ow.*` in ms.json):
  intro, one screen per model with its catalog photo, "same offer for all", done. The end date is pre-filled
  (last day of the month) and required. It comes back every app open until every live model has an offer.
- NEW on staging: **Compare** on `/deals` (2-4 offers side by side: rebate, gifts, price after rebate, reply time, end date).
- In production since 2026-12-14 (#663): `/deals`, `/deals/:brand`, `/deals/:brand/:model`, the offer sheet, the hero "Deals" tab.
- The true, strongest fact for the hook (ms.json `ow.introBody`): **a model with no offer does not appear on Drevo Deals.**

## 2. Things the ad must not promise (found while digging)
1. The wizard and Compare are NOT in production. The ad cannot go out before they are (release after midnight, nobody live).
2. `/deals` (what the buyer sees) is **English only** (`DealsPage.jsx` has 2 `t()` calls; "Same car. Same price. Different deals.").
   An all-Malay ad would show English in the buyer scene. Owner's call, see Questions.
3. A page holds 12 offers. An advisor with 17+ models is only offered the room left (40 is queued, migration `20261215a`, not applied).
   The ad shows a sample advisor with 5 models, and never says "semua model" for a big account.
4. Premium standalone new-car advisors only. Lite, used-car sellers and linked salesmen cannot set offers. Fine print says so.

## 3. Legal and privacy check
- Verified by search (partly): the Consumer Protection Act 1999 has sections on misleading price indication (s.12), bait
  advertising (s.13) and gifts / free offers (s.14: a free gift must be given as offered; reasonable conditions are allowed).
  Fines up to RM250,000, RM500,000 for a second offence (Malaysiakini report). The Trade Descriptions Act 2011 also covers price.
  The search did NOT return the full text, and the Part number I first assumed was wrong, so read the official reprint
  (kpdn.gov.my, Act 599) before any claim about the law goes in writing.
- What it means for THIS ad: the ad sells the tool, not a deal. Sample offers are labelled "Contoh data" and carry the app's own
  line "Tawaran ditulis penasihat sendiri. Sahkan dengan penasihat." No "terbaik", "rasmi", "tawaran sebenar" (TODO OFFERS-1 rule).
- **Do not show the gifts "Insurance help" or "Extended warranty" in the ad.** I could not confirm how Malaysian rules treat a
  dealer-side insurance gift (search found nothing on it). Not an answer, a reason to stay out of it. Sample gifts: floor mats,
  dashcam, full tank. Separate, for the owner: the live gift list contains `insurance`; worth a proper legal read.
- Privacy: no real advisor, buyer or phone number. Sample advisor and buyers are made up. Photos: the console's catalog photos
  (the owner's own).
- No price line: the viewers are already Premium. No RM27 / RM35 in this ad (the reference had them; this ad does not sell Premium).

## 4. The message, and the one thing I would change
Brief wording (owner OK'd): "set your offer once, buyers compare you at /deals".
Weakness: it describes a feature. It gives no reason to do it TONIGHT. Options:
- A (recommended): **"Tiada tawaran, tak muncul."** True (see 1), a loss, 4 words, and it names the fix in the next breath.
- B: "Seminit satu model." Effort. Good second line, weak hook.
- C: "Pembeli banding tawaran." The fact, no pressure.
Plan: hook = A with C as the question, B inside the wizard scene, "same for all" as the relief.

## 5. Scene table (30 fps, about 28 s, one continuous shot, hook on frame 0)
Reference moves kept: headline of 2 lines (white + red words), words blur in; ONE phone; the **spotlight** (everything else
blurs and dims, the target stays sharp inside a soft white glow); fine print above the phone; the logo reveals from a red glow;
price-style end card with the address pill. Copy follows `docs/VOICE.md`: no pronoun for the reader, never mixed languages.

| # | Time | Picture | Headline (Malay) | English meaning (for the owner) |
|---|---|---|---|---|
| 1 | 0-4.5 s | Hook on frame 0. Two plain chat bubbles pop in (buyer: "S70 RS, siapa bagi rebat lebih?"; reply: "Tanya satu-satu la.") drawn generic, labelled Contoh | **Tiada tawaran, / *tak muncul.*** | No offer, you don't show up. |
| 2 | 4.5-6.5 | Bubbles blur out, red glow, Drevo logo reveals, small line | **Drevo Deals. *Tawaran dibanding.*** | Offers get compared. |
| 3 | 6.5-11 | Real wizard intro in a phone; spotlight on "Satu model ambil kira-kira seminit." | **Buka app. *Wizard dah sedia.*** | Open the app, the wizard is ready. |
| 4 | 11-16.5 | Real model screen (catalog photo). Spotlight 1: the end date, pre-filled. Spotlight 2: rebate + 3 gifts picked. Tap "Simpan dan seterusnya" | **Hari akhir dah diisi. / *Rebat dan hadiah, pilih je.*** | Date is filled. Rebate and gifts, just pick. |
| 5 | 16.5-20.5 | "Guna tawaran sama untuk 4 model yang tinggal" tapped, then the Siap screen "5 tawaran disimpan" | **Satu tawaran, *semua model.*** | One offer, every model. |
| 6 | 20.5-25.5 | Real `/deals` Compare sheet on sample data, spotlight on the rebate row and the end date row | **Pembeli banding. *Tawaran dah ada kat situ.*** | Buyers compare, your offer is already there. |
| 7 | 25.5-28.5 | Phone fades, logo, address pill `drevo.my/deals` | **Tawaran masuk. *Pembeli jumpa.*** | Offer in, buyers find you. |

Fine print under every headline (y about 400, ink at 50% / white at 60% on dark): "Contoh data. Tawaran ditulis penasihat sendiri."
Scene 7: "Untuk penasihat kereta baharu, Premium."
Numbers on screen (sample, modest, labelled): rebate RM 1,000; gifts floor mats, dashcam, full tank; last day = the wizard's own pre-filled date.

## 6. Sound plan (reference: -14 LUFS, true peak about -1 dB, LRA 2.5)
One music bed under everything, tuned hits per move (`MOTION_DESIGN.md` section 5): a `bloop` per caption word, a `bell` for each
spotlight, a `thock` on each tap, a `swell` into the logo, a bar-aligned hit on the end card. Original, from the `make-audio-*.py`
kit. No voice-over. Final loudnorm to -14 LUFS, peak <= -1.5 dB.

## 7. WhatsApp delivery
- Portrait 9:16 plays full frame in a chat. We keep the stricter box anyway (x 60-900, y 220-1440), so it also survives a
  Status view and a crop.
- **WhatsApp's video limit is 16 MB.** The reference is 18.7 MB; WhatsApp re-compresses and softens fine text. Final export
  targets <= 14 MB (CRF raised), sent as a video, not a document, and a still of the end card for the caption.

## 8. Open decisions (owner)
1. Look: dark world like the reference (my recommendation, it is the file you sent), or the white world of `MOTION_DESIGN.md`?
2. Scene 6 shows `/deals` in English. Accept it (label nothing), or ask for a Malay `/deals` first (an app change, a later session)?
3. End card: no price (my pick, viewers are Premium). Or add the Premium line for non-Premium advisors?
4. Length: 28.5 s (reference 31 s, my first guess 22 s). OK?

## 9. Gates
1. This script (now). 2. Stills of every scene (needs a harness page for the wizard on sample data). 3. First 5 s with sound
(`--frames=0-149`). 4. Full render + checks (length, -14 LUFS, blackdetect, safe box, 60/30/10 or the dark palette on measure).
Each waits for the owner's OK.
