# Chat + sheet: what buyers and sellers can send (CHAT-SEND)

Build 3 of the chat sales tools (scope approved by the owner on 20 Dec 2026). This file is the handover for
this feature: what it does, how the parts connect, what it writes to the CRM, and how to switch it on.

## What each side can send

| Side | Row on the + sheet | Card the other side sees | Made by |
|---|---|---|---|
| Seller | Semakan loan (first; marked Disyorkan when the buyer chose a loan) | Dark red loan check card, "Mula semakan" | `loan_check_link_create` |
| Seller | Sebut harga dan ansuran | Quote card: price, rebate, deposit, tenure, monthly estimate, link to `/q/<token>` | `create_quote` |
| Seller | Kereta daripada stok saya | The existing car card (unchanged, `CarPickerSheet`) | `chat_sendable_cars` |
| Seller | Tawaran jenama | Brand deal card: rebate, gifts, end date | seller's `page_site.promos` |
| Buyer | Kereta trade-in saya | Trade-in card: model, year, mileage, gearbox, condition | form only |
| Both | Cadangkan masa melihat kereta | Viewing card with Terima / Cadang masa lain for the side that received it | form only |
| Buyer | Minta sebut harga | Quote request card; the seller's "Hantar sebut harga" opens the quote form | form only |
| Buyer | Kemas kini permintaan | Budget, monthly, cash or loan, when to buy | form only |

Photos (Kamera, Galeri) are Build 2. They go above these rows through `ChatSendSheet`'s `photoSlot` prop
(`ChatThread.jsx` has a `photoSlot` constant marked for it).

## How the parts connect

```
ChatThread.jsx ── + button ──▶ send/ChatSendSheet.jsx ── form (send/sellerForms.jsx, send/buyerForms.jsx)
      │                                                     │ onSend({ kind, payload, body })
      │                                                     ▼
      │                                  hooks/useChat.js send(body, { kind, payload })
      │                                                     │ insert chat_messages
      ▼                                                     ▼
send/ChatCards.jsx ◀── realtime ── chat_messages ──▶ RLS: chat_messages_participant_insert (existing)
(one card per kind)                     │                 + chat_messages_kind_check (RESTRICTIVE, new)
                                        │                   = chat_message_kind_ok()
                                        ├─▶ trg_chat_after_message (existing: unread, push, email, lead)
                                        └─▶ trg_chat_card_crm (new: the CRM side, below)
```

- `send/chatKinds.js` is the starting point: the list of kinds, which side sends which, the colours, and the
  one-line Malay summary saved in `body` for each card.
- `body` is always filled (for example "Semakan loan"), so the inbox preview, the push, the unread email and the
  lead note did not need to change.
- `send/useThreadInfo.js` reads the thread's lead, car and model for the seller's forms.

## What lands in the CRM (trigger `chat_card_to_crm`)

Every card is written to the thread's lead on the server, whichever screen sent it.

| Card | Lead timeline (`lead_activities`) | Other CRM / dashboard effect |
|---|---|---|
| Loan check | "Semakan loan dihantar dalam chat Drevo" | The buyer's answers, DSR and band land on `loan_checks` for this lead (lead panel loan section), with the existing push to the seller when it is finished. The seller's chat card also shows the result. |
| Quote | Car, monthly estimate, tenure | The quote is in the Quote tab's sent list with its opened count. The seller's chat card shows "opened N times". |
| Brand deal | Brand and model sent | none |
| Trade-in | Model, year, mileage | `trade_ins` row for the lead (the lead drawer's trade-in section). Fills model, year, mileage, condition; never overwrites the seller's valuation, agreed price, plate or notes. |
| Viewing time | Who suggested which time | none until accepted |
| Viewing accepted | `meeting_scheduled` line | A confirmed viewing in `appointments` (the bookings list, reminders and the new-booking alert), and the lead moves to `viewing_booked` if it was new or contacted (forward only), with a `stage_changed` line. One answer per viewing card, so it cannot be booked twice. |
| Quote request | The buyer's note | none |
| Request update | Budget, monthly, cash or loan, when | none (the lead has no budget columns) |

### The loan check and the lead

`loan_check_link_create` makes the link ON the thread's lead, so the result lands on that lead. A thread gets
its lead from `chat_after_message` on the buyer's first message. Some older listing chats (Aug to Oct 2026,
before chat leads existed, or test accounts) have buyer messages but no lead. For those, sending a loan
check first calls `chat_link_lead(thread)`, which links the buyer's existing lead (same phone, else same email) or
creates one, exactly as `chat_after_message` does. It refuses when the buyer has not written yet (the buyer's
reply is what hands their phone and email to the seller) and for accounts that are not buyers.

What does not connect: only the salesman who owns the lead can make a loan check (the existing rule in
`loan_check_link_create`), so a teammate or the dealer account sees "Semakan loan hanya boleh dihantar oleh
penasihat yang memiliki lead ini". A new-car model card with several variants needs the variant picked in the
lead panel first, and the chat quote form sends used and single-price cars only (the Quote tab handles variants).

## Rules the database enforces (`chat_message_kind_ok`)

- Seller only: loan check, quote, brand deal. Buyer only: trade-in, quote request, request update. Both: viewing
  and its reply, and only the side that received a viewing card can answer it, once.
- The loan check and quote cards may only hold a link of a fixed shape on drevo.my (`/semak-loan/<token>`,
  `/q/<token>`), never another site.
- No phone or IC number in a card's free text (a run of 10 or more digits, spaces or dashes), because the
  redaction trigger masks only `body`. The forms strip these before sending.
- A card is at most 3000 bytes and never carries a car (`listing_id`).
- `payload` is not in the `chat_messages_ai` view, so nothing new reaches the AI.

## Switching it on

1. `supabase/migrations/20261222c_chat_send_kinds.sql` was applied on 20 Dec 2026 at 23:00 MYT.
2. Nothing else: `useChat.js` notices the new columns on the next chat load (`chatKindsReady()`), and the + sheet
   shows the card rows. Before the migration the seller's + sheet shows only "Kereta daripada stok saya" and the
   buyer has no + button, so merging the code first is safe.

To undo, the migration file ends with the four statements that remove it.

## The loan check's price (LOAN-OTR, 20 Dec 2026)

The owner tried it and the check opened on another car of the lead's. Now the seller's loan check form has two
fields, the car's name and its OTR price, prefilled from the buyer's own OTR budget (their newest "Kemas kini
permintaan", else their Find me answer), else this chat's car. The seller can change both, or pick a car from stock.
The check then runs on exactly that (`loan_check_link_create(..., p_custom => true)`), and `loan_check_link_get`
keeps a custom price instead of re-reading the lead's car. The Find me form asks a loan buyer for the OTR budget too
(step `otr`), saved as `max_budget` beside `max_monthly`. Migration `20261222d_loan_check_otr.sql`, applied 20 Dec 2026
at 23:59 MYT.

## Card flows (CHAT-FLOWS, 21 Dec 2026)

The owner found the two sides "not connected": most cards went one way. Now every card has a next step on the other
side, a status line on the side that waits, and each step lands on the CRM lead. Changes after checking real deals:
the quote can be countered, a booking step follows an accepted quote, and the seller can ask for loan documents.

| Card | Other side's step | Back again | CRM lead |
|---|---|---|---|
| Loan check (seller) | buyer finishes the check | both cards read "Semakan selesai"; seller: Hantar sebut harga, Minta dokumen | result already on loan_checks; docs ask on the timeline |
| Quote (seller) | buyer: Terima, Buat tawaran (price), Tanya soalan (question in the message box) | after Terima: Saya mahu tempah; seller: Deposit diterima | accept or counter: stage negotiating; deposit: deposit_taken (forward only) |
| Car from stock (seller) | buyer: Semak loan, Minta sebut harga, Tempah masa melihat | seller gets a request card with one button | timeline line |
| Brand deal (seller) | buyer: Saya berminat | seller: Hantar sebut harga (deal's model picked) | timeline line |
| Trade-in (buyer) | seller: Hantar anggaran harga (a range) | buyer: Setuju, tempah pemeriksaan (opens the viewing form) or Tanya lagi | low figure fills the trade-in valuation if empty |
| Viewing time | unchanged: Terima, Cadang masa lain | | appointment, stage viewing_booked |
| Quote request (buyer) | seller: Hantar sebut harga | card reads "Sebut harga telah dihantar" | |
| Request update (buyer) | seller: Semak loan semula (new budget prefilled) | buyer sees "Penjual telah melihat" (read receipt) | |

How it is built:
- One new message kind, `card_reply` {to, act, ...}. Acts and who may send them: `chatKinds.js` (REPLY_ACTS) and
  `chat_message_kind_ok` in `supabase/migrations/20261223c_chat_card_flows.sql`. One answer per card and act.
- `ChatFlows.jsx`: the footer under each card, the reply cards and the buyer's buttons under a car.
  `flowForms.jsx`: counter offer, trade-in range, documents. `useChatFlows.js`: is the migration in, and the loan
  check's progress (`chat_loan_status`, which gives both sides sent / opened / done, never the answers).
- No money moves in the app. "Saya mahu tempah" only tells the seller; the seller taps "Deposit diterima" after
  taking the deposit outside. The buyer's card says to pay only into the seller's company account and keep the receipt.
- The documents card does not ask the buyer to upload anything; it says the seller will explain how to hand them over.
- Applied 21 Dec, 12:47 AM MYT. Before that, `useChatFlows` reports not ready and no flow button draws.

## Fixes after the two-agent test (21 Dec 2026)

- Live: `useChatFlows` re-reads `chat_loan_status` on each new message, when the chat comes back into view, and every
  15 s while a loan check is out; `liveTick` makes the seller's DSR box and the quote's "opened" line re-read too.
- Only the newest loan check and quote keep buttons (`latestCards` in chatKinds.js); older ones read "Diganti".
- Quote payload gains `deal` (brand deal rebate), `extra` (seller's own discount) and `counter` (the offer it answers).
- Viewing payload can carry `purpose: 'inspection'` (trade-in inspection); the card says so.
- `/semak-loan/<token>?dari=chat` shows "Kembali ke chat" in place of the WhatsApp button at the end.
- Database fixes (migration `20261223d_chat_db_fixes.sql`): finished loan check summaries are copied to
  `loan_check_history` (trigger `trg_loan_checks_keep_history`) before a new check resets the lead's row, purged
  with the 12-month rule; `chat_message_kind_ok` refuses accept, counter and book on a replaced quote;
  `chat_loan_status` returns the band once done; `chat_card_to_crm` refreshes the trade-in gearbox note and files a
  `purpose: 'inspection'` viewing as a trade-in inspection without moving the lead to viewing_booked;
  `create_quote_custom(label, price, ...)` quotes a car that is not in stock (QuoteForm: "Kereta tiada dalam stok?").

## For HANDOVER.md and DATABASE_MAP.md

When the handover guide and database map are merged, add:
- `chat_messages`: `kind` (text, default 'text') and `payload` (jsonb) for cards; restrictive insert policy
  `chat_messages_kind_check`; trigger `trg_chat_card_crm` writes to `lead_activities`, `trade_ins`,
  `appointments` and `leads.stage`.
- Functions: `chat_message_kind_ok`, `chat_link_lead` (seller, after the buyer has written), `chat_card_to_crm`.
