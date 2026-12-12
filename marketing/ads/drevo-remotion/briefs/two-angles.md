# Brief: two ads, two hooks — Sales advisor + Recon seller (draft, waiting for the owner's OK)

Step 3 of the process (words only). Source: the owner's spoken lines, 2026-12-12. Both ads end on the
Loan check (DSR). Reuses two existing briefs as scenes: `link-not-number.md` and `live-studio.md`.

## What the product really does (checked in the code, 2026-12-12)
| Claim | True? | Where |
|---|---|---|
| Loan check: 3 steps (credit record, income, the car), result Ready / Fix first / Hold | Yes | `src/components/loans/LoanCheck.jsx`, `loanCheckCopy.js` |
| It names WHY a file gets declined (late payments, first loan, probation, Grab income, DSR too high) and the fix | Yes | `loanCheckCopy.js` flags |
| It suggests cheaper cars from the seller's OWN stock that fit the buyer's pay | Yes | `src/utils/loanReadiness.js:98` |
| "The bank decides" | Must be said | `loanCheckCopy.js` `disclaimer` |
| Live calculator for TikTok Live (payment comparison, specs, promo, loan documents, budget mode) | Yes, Premium | `src/components/live/`, `live-studio.md` |
| Page shows reviews, delivery / past handovers, booking, calculator | Yes | `SalesmanProfilePage.jsx` (ReviewsSection, DeliveryBlock, BookBlock) |
| Buyer books a viewing themselves | Yes | `BookingCalendar.jsx`, BookBlock |
| Every lead from a Drevo link lands in the seller's list automatically | Yes | `resolve_lead_salesman` (CLAUDE.md "Inbound lead attribution") |
| Reminds who to follow up, message already written | Yes, Premium "This week" | `src/components/crm/ThisWeek.jsx` |
| Recon page style: grade / mileage / origin list | Yes, Premium | RECON-STYLE, `ReconHero.jsx` |
| Price | RM35/month, first 7 days free | `salesmanLandingCopy.js:583` |

## Lines from the owner that must change before they go on screen
1. **"9 out of 10 leads can't get bank approval"**: an invented number. Cannot be used (CPA 1999 s.10,
   no invented numbers). Say "Most files get declined for the same few reasons" instead.
2. **"Drupal.my"**: that was the dictation picking up drevo.my. Always "Drevo" / "drevo.my".
3. **"Protected"**: the owner already changed this to "covered". Keep "covered", or drop the word.
4. **"RM100 Excel"**: fine as a feeling. Do not name or show a real person's sheet. Show a made-up
   generic grid.
5. **"Nobody watches your videos"**: it insults the viewer. Turn it around: "Views don't pay. Buyers do."
6. **Never imply approval.** The Loan check says what gets a file declined. Every DSR scene carries
   "The bank makes the decision."

## Ad A — Sales advisor (new car), about 35 s
Hook = the comment section. Pain = looking like everyone else. Payoff = authority on Live + a page that converts.

| Time | Picture (real app footage) | Headline EN | Headline BM |
|---|---|---|---|
| 0-3 | A post: "Ada S70 lagi?" Under it, 3 replies of phone numbers | Buyer asks. Everyone replies with a number. | Pembeli tanya. Semua balas nombor telefon. |
| 3-6 | Fourth reply: a Drevo link card (photo, name, cars) | One replies with a link. | Seorang balas dengan link. |
| 6-12 | Tap: the page opens, the car, price, then reviews, delivery photos, Book a viewing | Price, reviews, past buyers. One tap. | Harga, ulasan, pembeli lepas. Satu tap. |
| 12-13 | RED CARD | Live on TikTok? | Live kat TikTok? |
| 13-20 | Made-up Excel grid -> red wipe -> Live studio, monthly per tenure, Budget mode | Anyone can own an Excel. Not this. | Excel semua orang boleh ada. Yang ni lain. |
| 20-21 | RED CARD | Before the bank sees the file | Sebelum bank tengok fail |
| 21-28 | Loan check: 3 steps -> "Fix first" -> the fix list | Know what gets it declined. Fix it first. | Tahu apa yang buat fail ditolak. Baiki dulu. |
| 28-35 | CTA: Drevo logo, RM35/month, 7 days free | Your page. Your Live. Your leads. | Page sendiri. Live sendiri. Pembeli sendiri. |
| foot | small print | The bank makes the decision. | Keputusan di tangan bank. |

## Ad B — Recon seller, about 35 s
Hook = wasted screening. Pain = leads that never get approved + leads forgotten in Excel. Payoff = screen
in a minute, never miss a follow-up, a page that looks like a real showroom.

| Time | Picture | Headline EN | Headline BM |
|---|---|---|---|
| 0-3 | Phone filling with WhatsApp chats, a counter ticks up | Leads every day. | Pembeli masuk setiap hari. |
| 3-6 | Same chats, one by one, greyed out | Then the bank says no. | Lepas tu bank kata tak. |
| 6-7 | RED CARD | Screen them first | Tapis dulu |
| 7-16 | Loan check: credit record -> income -> car -> "Hold" -> a cheaper car from stock that fits | 3 steps. Know before the bank does. | 3 langkah. Tahu dulu sebelum bank. |
| 16-17 | RED CARD | Where did that lead go? | Pembeli tu ke mana? |
| 17-24 | This week list: "quiet 3 days", Message -> WhatsApp opens with the text written | Who to chase today. Message already written. | Siapa perlu dihubungi hari ni. Mesej dah siap. |
| 24-30 | Comment "Ada Alphard?" -> link -> Recon page: grade, mileage, origin, reviews | Send the car, not your number. | Hantar kereta, bukan nombor. |
| 30-35 | CTA: RM35/month, 7 days free | Less than RM1.20 a day. | Kurang RM1.20 sehari. |
| foot | small print | The bank makes the decision. | Keputusan di tangan bank. |

RM35 / 30 days = RM1.17, so "less than RM1.20 a day" is true. No "worth RM X" line: that would be an invented number.

## Takedown / legal checklist
- No licensed music, no voice-over (house rule): original score only (`score.py`).
- No manufacturer logos or badges up close; model names in a buyer's comment are fine.
- No real buyer, chat, phone number or IC on screen: sample data only.
- No platform logos drawn (TikTok, Meta, Threads): a generic "post" look in Drevo style.
- No "approval", "guaranteed", "lulus" anywhere. No income promises.

## Killer features not in the owner's lines (candidates for videos 3-6)
| Feature | Why it sells | Where |
|---|---|---|
| Live report: which car was on screen longest, and its WhatsApp taps | Proof Live brings buyers | LIVE-FOCUS-REPORT, `docs/FEATURES.md` |
| Moving poster / loan poster: a car with the monthly, saved as MP4 for WhatsApp Status | Content in one tap | `components/poster/` |
| Your logo on your car photos | Brand without a designer | PHOTO-MARK 2 |
| "Buyers from Drevo" card: buyers this month vs last month | Shows the RM35 paying back | LEADPROOF-1 |
| Assistant: bookings to confirm, buyers waiting, quiet cars | Nothing slips | ASSIST-1 |
| Handover checklist + insurance / road tax renewal reminders | Repeat sales from past buyers | `renewals.md` (ad already exists) |
| Find me: buyers post the car they want, sellers answer | Leads that come to you | `src/pages/FindMePage.jsx` |
| Performance: where your deals are lost | Coaching without a manager | `salesPerformance.js` |
