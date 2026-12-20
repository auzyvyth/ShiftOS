# Work log

Kept by Diana, the owner's assistant. This repo is public, so it lists work only: what changed, PR numbers,
releases and migrations. No people's or sellers' names, account names, phone numbers, emails, prices, revenue,
plan figures, database ids or keys.

Newest day first. Times are Malaysia time (MYT). "staging" means merged to the staging branch; "live" means
released to drevo.my through a PR into `main`. A line marked *(not in git)* was work outside the repo, taken from
the chat notes and not checked against code.

## 20 Dec 2026
- Hyundai and Jetour logos added to the brand logo map (`src/config/brandLogos.js`, files `public/brands/hyundai.png` and `public/brands/jetour.png`), from the owner's files. They now show wherever the other brand logos show: marketplace new-car picker, brand row, brand cards, filters, Deals banner, dealer-site brand strip, and the Premium page's brand strip (only drawn when a seller has model cards in 2 or more brands). The owner's Jetour file was white on see-through, so the repo copy is the same shape recoloured near black. To add a brand logo later: put the file in `public/brands/` and add one line to that map. The owner then chose to show the logo on one-brand pages too: the Showroom hero's brand line (over the model name) now carries the brand's logo in white beside the word, on every Premium page whose brand has a logo (`ShowroomHero.jsx`). No migration. (PR into staging, branch `claude/hyundai-jetour-logos`)
- Chat sales tools, build 1 of 3: a card pinned at the top of every chat (the buyer's Find me answers, or the car a buyer asked about) and formal Malay quick replies for sellers above the message box. Migration `20261221c` (`chat_thread_pin`) written, NOT applied. Text of the quick replies in `src/config/chatQuickReplies.js`. (PR into staging, branch `claude/chat-pinned-answers`)
- Chat replies now count as contact on the lead: a seller's reply in the chat stamps the lead's last contact and first response, so the dealer Overview, This week follow-ups, Outreach and Sales performance see it (trigger in the same migration `20261221c`, with a one-time catch-up). The buyer's Find me answers also show in the lead panel on Premium, Lite and the dealer dashboard. (same PR)
