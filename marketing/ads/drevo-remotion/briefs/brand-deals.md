# Brand Deals ad (Drevo Deals for advisors) - SCRIPT v2, gate 1 of 4

Status: script only, waiting for the owner's OK. Nothing built. Date 2026-12-15.
Audience: standalone Premium new-car advisors. Language: Malay only. Goes to: WhatsApp.
Reference: the owner's loan check ad `drevo-loancheck-30s-ms.mp4` (31.2 s, 1080x1920, -14.0 LUFS, peak -1.1 dB).

## DECIDED by the owner, 2026-12-15 (v3)
- Marketing is ORGANIC and free, started by the owner himself when he starts. The ad claims NO Drevo ad spend and NO lead numbers.
- "Percuma letak. Tamat sendiri." approved (not "tiada risiko"). Book a visit is on the advisor's own page (owner confirmed).
- Malay only, DARK look (like the loan check reference). Length about 29 s. English on /deals and the advisor page is accepted (labels cropped where I can).
- Gate 1 (script) approved; now on gate 2 (stills).

## 0. The real goal (owner, 2026-12-15, replaces v1's "learn the feature")
Make every advisor put an offer on every model. Why: Drevo will spend on marketing Drevo Deals, so the leads reach the advisors
who have an offer listed. It is the first lead engine for Drevo and for the salesmen. An advisor risks nothing, the visitors on
their own page see the promo too, and if they put their page link in TikTok, people see the promo and contact them from there.
So the ad is a "do it now" ad, not a tour. Everything on screen must show the path: Drevo brings the buyer, the offer is what
the buyer sees, the buyer contacts the advisor.

## 1. What the app really does (read on origin/staging, 2026-12-15)
- Advisor sets an offer per MODEL card: extra rebate (RM), gifts from one fixed list of 10, an own line (80 chars), a last day.
  Stored in `page_site.promos`, read by `get_deals()`. The wizard (`OfferWizard.jsx`, Malay `ow.*`) walks every model and comes
  back at each app open until every live model has an offer. Premium standalone new-car advisors only.
- A model with no offer does NOT appear on Drevo Deals (`ow.introBody`). This is the true pressure line.
- **The buyer on /deals** sees the offer card (rebate, gifts, end date, "about RM x after rebate") and a WhatsApp button per advisor
  (`DealsPage.jsx`, via `sellerWaUrl`, no number in the page). Compare (2-4 advisors) is on staging.
- **The advisor's own page `/s/<slug>`** shows "Promos of the month" (`PromoBoard.jsx`): one slide per live offer, auto-advance,
  each with an "ask" WhatsApp button that repeats the offer. The promo disappears by itself after its last day.
  The page ALSO has a separate "Book a visit" block (`BookBlock.jsx`, real booking through `api/booking.js`). The promo row does
  not book; the buyer asks on WhatsApp there, and books in the Book block below. The Book block must be switched on for the page.
- **TikTok:** the way in is the bio link (BIOLINK-1, `CLAUDE.md`). TikTok bars URLs and QR on LIVE, so the ad says "pautan kat bio",
  never shows a link over a live. There is NO "share my offer" button yet (`TODO.md` OFFERS-1 NEXT item 4, not built).
- No fee for Deals is in the code. It needs Premium (RM35 a month, standalone). Nothing in the repo says whether Drevo takes
  a cut of a sale, so the ad says nothing about commission.

## 2. Where your brief needs a fix before it is true on screen
1. **"They risk nothing" - do not say it.** Listing is free for a Premium advisor and the offer ends by itself, and can be
   removed (the "Buang" button). But a published rebate is a promise to the buyer: the Consumer Protection Act 1999 (s.14, free
   gifts and offers) wants a free gift given as offered. "Tiada risiko" in an ad is itself a claim a regulator can read as
   misleading. Say what is true: **"Percuma letak. Tamat sendiri."** And one fine print line: "Letak tawaran yang boleh dipenuhi."
2. **"Drevo will market it"**: the ad may say it only if the spend is real by the time the ad is posted, and it must promise NO
   number of leads. `TODO.md` OFFERS-1 says ads start with Proton + Perodua only. If the ad says "Drevo promosi" to a Toyota or
   BYD advisor, it must be true for them. Owner to confirm: start date, platforms, which brands.
3. **"People can book right there"**: partly. On the promo: WhatsApp. On the same page: Book a visit block (needs to be on).
   On /deals: WhatsApp only. The ad shows exactly that, no more.
4. The wizard and Compare are staging only. The ad cannot go out before they are in production (release after midnight, nobody live).
5. **Two English screens in an all-Malay ad:** `/deals` (2 `t()` calls) and the public advisor page (`LANG-1` left it English).
6. A page holds 12 offers (40 queued, migration `20261215a`). The sample advisor has 5 models; never say "semua model" for a big account.

## 3. Legal and privacy check
- Searched, partly verified: Consumer Protection Act 1999 has misleading price indication (s.12), bait advertising (s.13) and gifts /
  free offers (s.14); fines up to RM250,000 (RM500,000 repeat). Trade Descriptions Act 2011 also covers price. The search did not
  return the full text and my first Part number was wrong: read the official reprint (kpdn.gov.my, Act 599) before quoting the law.
- The ad sells the tool, not a deal: sample offers labelled "Contoh data" and "Tawaran ditulis penasihat sendiri".
  Never "terbaik", "rasmi", "tawaran sebenar".
- **No insurance or extended-warranty gift on screen.** Search could not tell me how dealer-side free insurance is treated;
  that is a reason to stay out, not an all-clear. Sample gifts: floor mats, dashcam, full tank. For the owner: the live gift list
  contains `insurance`; worth a real legal read.
- No real advisor, buyer or number. Catalog photos only (the owner's).
- No price line: viewers are already Premium. No RM27 / RM35.

## 4. The message
One line: **Letak tawaran. Pembeli jumpa.** Reason to do it now: **a model with no offer does not appear.**
Hook asks the advisor's own question ("which offer does the buyer see?"), the middle shows the minute it takes and the buyer's path,
the end is the loss line plus the action.

## 5. Scene table (30 fps, about 29 s, one continuous shot, hook on frame 0)
Reference moves kept: 2-line headline (white + red words, blur-in per word), ONE phone, the spotlight (all else blurs and dims,
target stays sharp in a soft white glow), fine print above the phone, logo reveals from a red glow, address pill on the end card.
Words follow `docs/VOICE.md`: no pronoun for the reader, never mixed languages.

| # | Time | Picture | Headline (Malay) | English meaning |
|---|---|---|---|---|
| 1 | 0-4.5 s | Frame 0: generic chat bubbles, buyer: "S70 RS, siapa bagi rebat lebih?" (Contoh) | **Pembeli banding tawaran. / *Siapa ada kat senarai?*** | Buyers compare offers. Who is on the list? (v3: no spend claim) |
| 2 | 4.5-7 | Bubbles blur out, red glow, logo | **Drevo Deals. *Tawaran dibanding.*** | Offers get compared. |
| 3 | 7-12 | Real wizard: intro "Satu model ambil kira-kira seminit", then the model screen; spotlight on the pre-filled end date | **Seminit satu model. *Percuma letak.*** | A minute a model. Free to list. |
| 4 | 12-16.5 | Spotlight rebate + 3 gifts picked, tap "Guna tawaran sama untuk 4 model yang tinggal", Siap "5 tawaran disimpan" | **Satu tawaran, *semua model.*** | One offer, every model. |
| 5 | 16.5-21.5 | Real `/deals` card of the sample advisor, spotlight on rebate + "about RM x after rebate", tap the WhatsApp button | **Pembeli banding, *terus WhatsApp.*** | Buyers compare, then WhatsApp straight away. |
| 6 | 21.5-26 | Real `/s/<sample>` page: Promos slider, scroll to "Book a visit". TikTok profile is NOT drawn; text only | **Halaman sendiri pun tunjuk tawaran. / *Letak pautan kat bio TikTok.*** | Their own page shows the offer too. Put the link in the TikTok bio. |
| 7 | 26-29 | Phone fades, logo, pill "Buka Drevo, ikut wizard" + drevo.my | **Tiada tawaran, tak muncul. *Letak sekarang.*** | No offer, you don't appear. Do it now. |

Fine print on every scene (above the phone, 60% white): "Contoh data. Tawaran ditulis penasihat sendiri."
Scene 3-4 add: "Letak tawaran yang boleh dipenuhi." Scene 7: "Untuk penasihat kereta baharu, Premium."
Sample numbers: rebate RM 1,000, gifts floor mats / dashcam / full tank, last day = the wizard's own pre-filled date.

## 6. Sound (reference: -14 LUFS, true peak about -1 dB, LRA 2.5)
One music bed. A `bloop` per caption word, a `bell` per spotlight, a `thock` per tap, a `swell` into the logo, a bar-aligned hit on the
end card. Original (`make-audio-*.py` kit), no voice-over. loudnorm -14 LUFS, peak <= -1.5 dB.

## 7. WhatsApp delivery
Full frame in chat; we keep the stricter box (x 60-900, y 220-1440) so it survives Status view and crops. WhatsApp caps video at
16 MB (the reference is 18.7 MB): export <= 14 MB, send as video not document, plus a still of the end card.

## 8. Open decisions (all answered 2026-12-15, see DECIDED above; kept for the record)
1. Marketing facts: when does the spend start, on which platforms, which brands? The ad says only "Drevo bawa pembeli", no number.
2. "Percuma letak. Tamat sendiri." instead of "tiada risiko": OK?
3. Scene 6 shows the Book block: is "Book a visit" switched on for the default advisor page? (I will check in stills.)
4. Look: dark like the reference (my pick) or white world? 5. Two English screens (/deals, advisor page): accept, or fix first?
6. Length 29 s OK?

## 9. Gates
1. This script. 2. Stills per scene (needs harness pages for the wizard, /deals card and the advisor page on sample data).
3. First 5 s with sound (`--frames=0-149`). 4. Full render + checks (length, -14 LUFS, blackdetect, safe box, palette).
Each waits for the owner's OK.

## v4 (owner, 2026-12-15): buyer first, then the seller prompt
The hook is the buyer's frustration ("scroll TikTok and Facebook, cannot find the SA with the best deal"), then Drevo Deals,
then what the BUYER sees (card, Compare), then the same thing from the seller side (wizard, "Percuma letak"), then the
advisor page + bio link, then the end card. Scene order in `src/deals/timeline.json`: hook, logo, deals, intro, offer, page, cta.
