# Work log

Kept by Diana, the owner's assistant. This repo is public, so it lists work only: what changed, PR numbers,
releases and migrations. No people's or sellers' names, account names, phone numbers, emails, prices, revenue,
plan figures, database ids or keys.

Newest day first. Times are Malaysia time (MYT). "staging" means merged to the staging branch; "live" means
released to drevo.my through a PR into `main`. A line marked *(not in git)* was work outside the repo, taken from
the chat notes and not checked against code.

## 20 Dec 2026
- Live: save a viewer as a lead with the car and figures on screen, then an after-Live list in the Live report. Premium only. (#697)
- Lead panel: send a quote from the Live figures, plus a Poster button that opens the loan poster on those figures. (#698)
- Showroom showcase: a page setting picks the brand when the hero photo has none. (#699)
- Running plate numbers on Premium pages, fed by a paste box in Console. Migration `20261220a` applied. (#687, released in #701, 13:45)
- Release to drevo.my of everything on staging: #697, #698, #699, plus a fix to a duplicate row in `docs/FEATURES.md`. (#703, 14:12)
- New-car console: Hyundai photo cut-outs (Tucson, Santa Fe, Stargazer, Staria, IONIQ 5 N, IONIQ 6 N) and colour name fixes. *(not in git)*
- Weekly reminders set up for the running plates paste and a lead check. *(not in git)*
- Started this work log and the rule in `CLAUDE.md` that keeps it current.
- Read-only health check of the code and database; nothing changed, migrated or dropped. Added `docs/HANDOVER.md` (start here for a human developer), `docs/DATABASE_MAP.md` (every table by feature, with status), `docs/HEALTH_CHECK.md` (problems ranked, worst first), header comments on the ten largest files, a warning at the top of `README.md`, and the handover-ready rule in `CLAUDE.md`. (#705)
- Chat sales tools, build 1 of 3: a card pinned at the top of every chat (the buyer's Find me answers, or the car a buyer asked about) and formal Malay quick replies for sellers above the message box. Migration `20261221c` (`chat_thread_pin`) written, NOT applied. Text of the quick replies in `src/config/chatQuickReplies.js`. (PR into staging, branch `claude/chat-pinned-answers`)
- Chat replies now count as contact on the lead: a seller's reply in the chat stamps the lead's last contact and first response, so the dealer Overview, This week follow-ups, Outreach and Sales performance see it (trigger in the same migration `20261221c`, with a one-time catch-up). The buyer's Find me answers also show in the lead panel on Premium, Lite and the dealer dashboard. (same PR)
- Chat sales tools, build 2 of 3: buyer and seller can send up to 4 photos per message, private to that chat (private bucket `chat-images`, short signed links, photos re-encoded on the phone so location data is removed), a one-time privacy notice for the buyer, daily clean-up 90 days after a chat closes. Migration `20261222a` (`chat_photos`) and edge function `purge-chat-images` written, NOT applied or deployed. Photos also show on the lead in the CRM (lead drawer). Database rules tested on a throwaway local copy, 22 of 22 checks passed (`supabase/tests/chat-photos`). Handover: `docs/CHAT_PHOTOS.md`. (PR into staging, branch `claude/chat-photos`)
- Chat + sheet (CHAT-SEND, build 3 of the chat sales tools): sellers send a loan check, a quote, a car from stock
  or a brand deal; buyers send a trade-in car, a viewing time, a quote request or a request update. Every card
  also lands on the CRM lead (timeline, trade-in, confirmed viewing, stage). Migration `20261222c` written, NOT
  applied. Notes: `docs/CHAT_SEND.md`. (PR #715 into staging)
- Find me, one open request per buyer (owner's rule, to stop confusion and spam): posting is refused while the buyer
  has an open request, enforced in the database (`create_find_me_post` + a unique index), and the page asks the buyer
  to close their open request before a new form starts. Closing keeps the sellers' chats. Migration `20261223a`
  applied 21 Dec, 12:05 AM MYT. (PR into staging, branch `claude/findme-one-request`)
- Find me, alert every seller for now (owner's call, to prove the flow works before smarter matching): every new
  request sends the bell (and phone push where turned on) to every active approved seller, and the sellers'
  "Buyers looking for your cars" card lists every open request. Brand matching is kept for later. Migration
  `20261223b` applied 21 Dec, 12:27 AM MYT. (PR into staging, branch `claude/findme-alert-everyone`)

## 19 Dec 2026
- Public account deletion page, `/delete-account`, for the Play Store listing. (#694)
- Lockfile: updated `tar` and `semver` to clear two security alerts. (#695)
- Release #696 (23:22), main points:
  - First login: one welcome card that leads with the loan check, plain Malay for the tour and alerts, first car saved as a private draft with 1 photo, one human check per signup, the renewal sheet waits its turn.
  - Premium bar says "free trial" during the trial; Renew shows only in the last 3 days.
  - Car posters: 2 in 1 and 3 in 1 (POSTER-7), one size rule for see-through cars.
  - Drevo Deals pop-up: one model a day, most-listed first.
  - Share picture: lead car on the showroom stage when a seller has no cover photo.
  - Profile (TikTok) page style: showroom sections under the grid, cut-out cars on the page colour.
  - Drevo News: upcoming cars in Malaysia 2027 article, in Malay.
  - `/for-salesmen`: pain-first hero, feature blocks and reels, shorter page.
  - New sellers start on a finished page look: Showroom for brand advisors, Recon for everyone else. Settings has one "How your page looks" card (LOOK-1).
  - Live report shows the most-shown car and one next step (IDEA-62).
  - Migration `20261219a` (news subscribers). *Applied per the chat notes; git does not record it.*

## 18 Dec 2026
- Car poster 2 in 1 and 3 in 1 started (POSTER-7), and the 2027 upcoming cars article drafted. Both released on 19 Dec in #696.

## 17 Dec 2026
- "Other brand" (Jenama lain) for new cars outside the price list. (#689, staging)
- Hyundai and Jetour added to the new-car catalogue. (#690, released in #691, 10:41, migration `20261217a` applied)
- Release #692 (12:05): Quote tab and per-variant rebates switched on (migrations `20261216a`, `20261216b`, `20261216c` applied), plus Other brand (#689), "Sehingga" rebates (#685), Console Premium filter (#667) and for-salesmen feedback (#686, #688).

## 16 Dec 2026
- Release #668 (01:22): brand deals wizard, 50 offers per page (#666, migration `20261215b` applied), Deals compare, Malay-first pages.
- Security: a bot token kept on the server only. (#665)
- Release #671 (02:34): loan check pop-up for every Premium advisor (model cards too), brand deals one pop-up at a time, Brand deals tab in Console > Pop-ups. (#669)
- Brand deals copy: "rebate", not "extra rebate" (#672); Deals intro and search copy (#674); loan check asks if the buyer applied for a loan elsewhere (#675); formal Malay on the seller side of the loan check (#677). Released together in #678 (15:44).
- Per-variant rebates (#673) and the Quote tab built behind a switch, left off until their migrations.
- `/for-salesmen`: labelled SA scenario bubbles (#679, released in #682, 17:12); first real feedback screenshot with the name hidden, linked to the SA's page (#686, #688, staging).
- Every brand deal rebate reads as "up to" / "Sehingga". (#685, staging)
- Console People: Premium filter with exact end time, ended accounts first. (#667, staging)
- Running plate numbers built (#687), held until its migration.

## 15 Dec 2026
- Brand deals wizard: one screen per model, same offer for all, end date first and required, custom gift line, scroll hint. Built on staging, released 16 Dec in #668.
- Malay-first pass: crawler pages, `/s/` mini pages, new-car and used-car hubs, dealer storefronts and calculator now Malay first, with a BM | EN switch on mini pages. The audit behind it was a separate doc. *(audit not in git)*
- Deals: offer cards first, buyers pick 2 to 4 offers to compare, price after rebate.
- Console People Premium filter started (released 17 Dec in #692).
