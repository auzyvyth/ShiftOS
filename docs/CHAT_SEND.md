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
(step `otr`), saved as `max_budget` beside `max_monthly`. Migration `20261222d_loan_check_otr.sql`. Until it runs, the
form falls back to the old call (the lead's own car).

## For HANDOVER.md and DATABASE_MAP.md

When the handover guide and database map are merged, add:
- `chat_messages`: `kind` (text, default 'text') and `payload` (jsonb) for cards; restrictive insert policy
  `chat_messages_kind_check`; trigger `trg_chat_card_crm` writes to `lead_activities`, `trade_ins`,
  `appointments` and `leads.stage`.
- Functions: `chat_message_kind_ok`, `chat_link_lead` (seller, after the buyer has written), `chat_card_to_crm`.
