# Work log

Kept by Diana, the owner's assistant. This repo is public, so it lists work only: what changed, PR numbers,
releases and migrations. No people's or sellers' names, account names, phone numbers, emails, prices, revenue,
plan figures, database ids or keys.

Newest day first. Times are Malaysia time (MYT). "staging" means merged to the staging branch; "live" means
released to drevo.my through a PR into `main`. A line marked *(not in git)* was work outside the repo, taken from
the chat notes and not checked against code.

## 20 Dec 2026
- After a release, a page still running the old code now shows "Loading the update" while it reloads, instead of the crash screen, and logs `chunk_reload_stalled` to Console > Errors if the reload has not happened 12 seconds later. Premium and Lite tabs retry a failed code download 3 times. No migration. Merged staging into the branch to clear a conflict in `SalesmanLite.jsx`. (PR #683 into staging, branch `claude/stale-code-reload-log`, opened 16 Dec)
- Chat sales tools, build 1 of 3: a card pinned at the top of every chat (the buyer's Find me answers, or the car a buyer asked about) and formal Malay quick replies for sellers above the message box. Migration `20261221c` (`chat_thread_pin`) written, NOT applied. Text of the quick replies in `src/config/chatQuickReplies.js`. (PR into staging, branch `claude/chat-pinned-answers`)
- Chat replies now count as contact on the lead: a seller's reply in the chat stamps the lead's last contact and first response, so the dealer Overview, This week follow-ups, Outreach and Sales performance see it (trigger in the same migration `20261221c`, with a one-time catch-up). The buyer's Find me answers also show in the lead panel on Premium, Lite and the dealer dashboard. (same PR)
