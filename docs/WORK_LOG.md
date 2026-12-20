# Work log

Kept by Diana, the owner's assistant. This repo is public, so it lists work only: what changed, PR numbers,
releases and migrations. No people's or sellers' names, account names, phone numbers, emails, prices, revenue,
plan figures, database ids or keys.

Newest day first. Times are Malaysia time (MYT). "staging" means merged to the staging branch; "live" means
released to drevo.my through a PR into `main`. A line marked *(not in git)* was work outside the repo, taken from
the chat notes and not checked against code.

## 20 Dec 2026
- Chat + sheet (CHAT-SEND, build 3 of the chat sales tools): sellers send a loan check, a quote, a car from stock
  or a brand deal; buyers send a trade-in car, a viewing time, a quote request or a request update. Every card
  also lands on the CRM lead (timeline, trade-in, confirmed viewing, stage). Migration `20261222c` written, NOT
  applied. Notes: `docs/CHAT_SEND.md`. (PR into staging)
