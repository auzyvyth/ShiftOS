# Work log

Kept by Diana, the owner's assistant. This repo is public, so it lists work only: what changed, PR numbers,
releases and migrations. No people's or sellers' names, account names, phone numbers, emails, prices, revenue,
plan figures, database ids or keys.

Newest day first. Times are Malaysia time (MYT). "staging" means merged to the staging branch; "live" means
released to drevo.my through a PR into `main`. A line marked *(not in git)* was work outside the repo, taken from
the chat notes and not checked against code.

## 21 Dec 2026
- Model year on new-car cards (MODEL-YEAR): the add and edit screens for a price-list model card now have "Tahun model" with two choices, this year and last year, so a seller with last year's new stock can show the right year on the card, car page, captions and posters. Price, variants and specs still follow the official price list; the note under an older year tells the seller to mention a spec difference in "Apa yang anda tawarkan" and to put a discount in the offer as a rebate. White boxes with a red border when picked, no tint, no pill. Saved to `car_listings.year` with colour and description; no migration. New file `src/components/newcar/ModelYearPick.jsx`. (PR into staging, branch `feat/new-car-model-year`)
- Offer box names the seller (OFFER-FROM): on the car page and on the model page's best-offer box, the offer now says "Daripada <seller>" (en "From"), with the name linking to that seller's page, so buyers do not read one advisor's offer as every advisor's price. The model page box also says other advisors may offer differently. No migration. (PR into staging, branch `offer-from-seller`)
- Offer labels (OFFER-TAGS): the offer sheet now has "Label tawaran" with five choices as plain rows with a tick: Stok terhad (with the optional units-left count), Unit terakhir, Jarang ditemui, Permintaan tinggi, Tawaran hujung tahun. Buyers read the label as red text in the offer box on the seller page, car page, model page and /deals ("Limited stock", "Rare find" and so on on the English pages). The units count now reads "Stok terhad: baki N unit". Migration `20261224c_offer_tags.sql` applied at about 11:10 AM on the owner's yes (nobody live); checks passed. `DB_OFFER_TAGS` on. (Same PR as the units switch-on, branch `offer-units-gate-on`)
- Limited units, switched on: migration `20261224b_offer_units.sql` applied at about 10:57 AM on the owner's word (nobody live); checks passed (offer count unchanged, no page failed the new check, security advisor shows nothing new). `DB_OFFER_UNITS` set to true, so the "Baki unit" box shows in the offer sheet. (PR into staging, branch `offer-units-gate-on`)
- Link preview pictures (OG-2): Find me, Drevo Deals and new-car model pages each get their own picture when shared (`og-find-me.jpg`, `og-deals.jpg`, `og-new-cars.jpg`), and /for-salesmen and /plans get a new Premium picture (`og-salesmen-premium.jpg`: the seller's own page, the loan check result and a brand rebate offer) in place of the calculator and CRM one. Same look as the other pictures, Malay words. Screens are drevo.my at 500 px wide plus the loan check still from the loan check ad; no real buyer data. Wired in `src/config/ogImages.js` and `api/og.js` (`/find-me`, `/find-me/:id`, every `/deals` page, `buildNewModelHtml`). The old `og-salesmen.jpg` stays for links shared earlier. Note: these four JPGs were drawn with a Python copy of `tools/og/compose.mjs` (the build machine had no node packages); `compose.mjs` holds the same layout and rebuilds them. No migration. (PR into staging, branch `og-banners-findme-deals-newcars`)
- Limited units on brand deal offers (OFFER-UNITS): a new-car seller can type how many units an offer has left in the offer sheet (Premium panel, Kereta tab, "Tambah tawaran"), and buyers read "Unit terhad: baki N unit" in red text inside the offer box on the seller page (price list and Promo board), the car page, the brand's model page and /deals. In its last 7 days an offer also says "Tamat dalam N hari" / "Tamat esok" / "Tamat hari ini". A count set more than 3 days ago says when it was set. Text only, no pill, no badge, no tint. Rules in `src/utils/offerUrgency.js` (`npm run test:offerurgency`). Migration `20261224b_offer_units.sql` (offer check + two new `get_deals()` columns) written, NOT applied: waits for the owner's yes and the 00:00-09:00 window; then flip `DB_OFFER_UNITS` in `src/utils/pageSite.js`. Until then the units box is hidden and only the "ends soon" words show. Also fixed one casual Malay line in the offer sheet ("Ni" to "Ini"). (PR into staging, branch `offer-units-urgency`)
- Offer price beside the list price (OFFER-PRICE): where a new-car seller has a live offer, the price list on their page, their car page and the brand's model page now show "Rebat sehingga RM X" and "Serendah RM Y dengan rebat penuh" under the official price, for the picked variant (a per-variant offer also names each variant's rebate in the seller page's variant list). The model page's advisor offer block, which never showed because its data call has no offer fields, now reads the offers from `get_deals()`, and its "Ada tawaran" switch works again. White boxes with a red border, no tint, no pill, no badge. One shared read of `get_deals()` per visit (`src/hooks/useLiveOffers.js`, also used by /deals), one rule file `src/utils/offerPrice.js` (`npm run test:offerprice`). No migration. (PR into staging, branch `offer-price-line`)
- Marketplace header: a signed-in user now sees their own round profile picture in the header at every width (desktop keeps the Papan Pemuka / Akaun Saya word beside it; phone and tablet show the picture alone). Tapping it goes where the old account link went. No photo shows the first letter of the name, then a person icon. White circle with a red ring, no tint. Reads two more columns from the user's own profile row in the header's existing query; no migration. `src/components/HeaderAccountButton.jsx`, test `npm run test:accountinitial`. (PR into staging, branch `claude/header-profile-avatar`)
- Find me (FINDME-8): on Premium the "Buyers looking for your cars" list left the top of the dashboard and is now the first section of the Assistant (Lite, linked and lapsed sellers keep the dashboard card, as they have no Assistant). Every card tied to an active Find me request (open and not past its expiry) shows one green active icon, no pill: the request rows, Enquiries lead cards on Premium and Lite, chat list rows and the pinned request card. Migration `20261224a_find_me_active.sql` (new `find_me_my_threads()`, `chat_thread_pin` says `expired`) written, NOT applied: waits for the owner's yes and a nobody-live check. (PR into staging, branch `claude/find-me-assistant-active`)
- Premium dashboard: the Assistant speech bubble under the chat icon ("A buyer messaged you and is waiting") now shows at most once a day, and after a seller closes it with the X it stays away for 12 hours, even past midnight. Kept on the device per seller in localStorage (`xd_assistant_peek_gate_<uid>`); gate in `src/components/assistant/assistantRules.js` (`canPeekNow`), used by `AssistantPeek.jsx`; tests in `npm run test:assistant`. No migration, other pop-ups unchanged. (#731 into staging, branch `claude/buyer-waiting-box-once-a-day`)
- Chat database fixes from the test run: earlier loan check results are kept in `loan_check_history` when a new check replaces them; a replaced quote can no longer be accepted, countered or booked; the buyer sees their own result band in chat; a new trade-in card replaces the old gearbox note and a trade-in inspection is filed as one (no viewing_booked move); a seller can quote a car that is not in stock (`create_quote_custom`). Migration `20261223d_chat_db_fixes.sql` applied 21 Dec, 1:40 AM MYT, nobody live; tested on a local copy first. (PR into staging, branch `claude/chat-db-fixes`, built on `claude/chat-flow-fixes`)
- Chat fixes after a buyer-and-seller test run on staging: loan check status updates by itself (re-read when the chat comes back into view and every 15 s while a check is out); loan check card is now white with a red border; older loan checks and quotes read "Diganti" and lose their buttons; quotes show the brand deal rebate and the seller's own discount apart, the price after discount, and which counter offer they answer; the quote form picks the right car from a card and has a search box; the buyer's asks under a car show once; the deposit card says what happens next; a trade-in inspection keeps its "Pilih masa pemeriksaan" button; the loan check page offers "Kembali ke chat" when opened from chat. No migration. Test file now points at the renamed `20261223c`. (PR into staging, branch `claude/chat-flow-fixes`)
- Staging round for an end-to-end test, 12:45 AM: merged into staging #723 (loan check OTR price), #728 (chat card
  flows), #727 (pinned card jump fix), #720 (mini page SEO), #725 (missing profile fields pop-up), #717 (Hyundai and
  Jetour logos), #719 (work log line) and #705 (handover guide, which also carries #704). The chat flows migration
  was renamed `20261223c` because `20261223a` was already used, then applied 12:47 AM with nobody live. Nothing
  went to `main`.
- Chat card flows: every chat card now has a next step on the other side and a status line, and each step lands on the CRM lead (quote accept or counter offer moves the lead to negotiating, a confirmed deposit to deposit taken, a trade-in range fills the valuation). New: counter offer on a quote, booking request after an accepted quote, loan documents request, buyer's loan, quote and viewing asks under a car. Migration `20261223c` (renamed from 20261223a, which the Find me one-request migration already uses) applied 21 Dec, 12:47 AM MYT. Handover: `docs/CHAT_SEND.md` (Card flows). (PR into staging, branch `claude/chat-card-flows`)
- Chat glitch fix: in a short chat the pinned request card folded and opened over and over while scrolling, so the
  screen jumped. It now folds only when the chat has room to scroll after it folds, and opens again only at the top
  (`onListScroll` in `src/components/chat/ChatThread.jsx`). No migration.
- Missing profile fields pop-up (PROFILE-ASK), Lite and Premium: after 2 minutes on the Dashboard (app in front; leaving the tab pauses the count), it asks one field per screen for what puts a seller on the advisor hub pages and in Google: state, town (Lite and Premium), then areas covered, about me and job title (Premium only, as only the Premium page shows them). "Missing" uses the hub rules, so a state typed as the town counts as missing. "Later" waits 3, then 7, then 14 days; it stops once every field is filled. One pop-up per visit: it opens only when no other pop-up showed, and after it the others wait for the next visit. Tracked in Console > Pop-ups ("Missing profile fields"). `?news=fields` opens it after 5 seconds for checking. No database change. Rules + words: `src/utils/profileFieldsAsk.js` (`npm run test:profileask`). Builds on the advisor hubs PR #720. (PR into staging, branch `claude/missing-fields-popup`)

## 20 Dec 2026
- Loan check in chat runs on a car name and OTR price the seller can change, prefilled from the buyer's OTR budget
  (LOAN-OTR). The Find me form asks a loan buyer for the car's OTR budget as well as the monthly. Migration `20261222d`
  applied 23:59. Also: migration `20261222c` (chat + sheet, #715) applied 23:00.
- SEO for seller mini pages, Lite and Premium: advisor hub pages `/sales-advisors/<brand>/<state>/<town>` with an area filter and FAQs, breadcrumbs + Person / ItemList / FAQPage structured data for crawlers (through `api/og.js`, no Next.js), breadcrumb and town-hub link on every `/s/` page, and the sitemap now lists the hubs plus each mini page with a real last-changed date and Premium ranked higher. Migration `20261222f` (`get_advisor_directory`, `profiles.profile_updated_at`) APPLIED 21 Dec 00:01 MYT; security advisor shows only the expected public-read warning for the new function. (PR into staging, branch `claude/advisor-hubs-seo`)
- Hyundai and Jetour logos added to the brand logo map (`src/config/brandLogos.js`, files `public/brands/hyundai.png` and `public/brands/jetour.png`), from the owner's files. They now show wherever the other brand logos show: marketplace new-car picker, brand row, brand cards, filters, Deals banner, dealer-site brand strip, and the Premium page's brand strip (only drawn when a seller has model cards in 2 or more brands). The owner's Jetour file was white on see-through, so the repo copy is the same shape recoloured near black. To add a brand logo later: put the file in `public/brands/` and add one line to that map. The owner then chose to show the logo on one-brand pages too: the Showroom hero's brand line (over the model name) now carries the brand's logo in white beside the word, on every Premium page whose brand has a logo (`ShowroomHero.jsx`). No migration. (PR into staging, branch `claude/hyundai-jetour-logos`)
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
- Chat sales tools, build 2 of 3: buyer and seller can send up to 4 photos per message, private to that chat (private bucket `chat-images`, short signed links, photos re-encoded on the phone so location data is removed), a one-time privacy notice for the buyer, daily clean-up 90 days after a chat closes. Migration `20261222a` (`chat_photos`) applied and edge function `purge-chat-images` deployed on 20 Dec at 22:58 MYT (owner's go-ahead, nobody live), clean-up checked with a dry run. Photos also show on the lead in the CRM (lead drawer). Database rules tested on a throwaway local copy, 22 of 22 checks passed (`supabase/tests/chat-photos`). Handover: `docs/CHAT_PHOTOS.md`. (#714, staging)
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
