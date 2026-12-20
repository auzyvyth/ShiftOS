# Work log

Kept by Diana, the owner's assistant. This repo is public, so it lists work only: what changed, PR numbers,
releases and migrations. No people's or sellers' names, account names, phone numbers, emails, prices, revenue,
plan figures, database ids or keys.

Newest day first. Times are Malaysia time (MYT). "staging" means merged to the staging branch; "live" means
released to drevo.my through a PR into `main`. A line marked *(not in git)* was work outside the repo, taken from
the chat notes and not checked against code.

## 21 Dec 2026
- Chat card flows: every chat card now has a next step on the other side and a status line, and each step lands on the CRM lead (quote accept or counter offer moves the lead to negotiating, a confirmed deposit to deposit taken, a trade-in range fills the valuation). New: counter offer on a quote, booking request after an accepted quote, loan documents request, buyer's loan, quote and viewing asks under a car. Migration `20261223c` (renamed from 20261223a, which the Find me one-request migration already uses) written, NOT applied. Handover: `docs/CHAT_SEND.md` (Card flows). (PR into staging, branch `claude/chat-card-flows`)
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
