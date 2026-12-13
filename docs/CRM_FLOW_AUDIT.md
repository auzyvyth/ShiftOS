# CRM flow audit: does a lead move 1-2-3 or 1-3-2? (CRM-FLOW-1, 2026-12-06)

Owner's question: does the CRM actually help a salesman track leads and tasks, does it follow a real
Malaysian dealership's process, and does it flow naturally?

Method: one buyer walked from first message to handover through the code (dealer `LeadDrawer.jsx`,
Salesman Premium), plus live DB counts. Not click-tested on a phone. Counts include the owner's test accounts.

**Verdict:** the stages are right, but the work inside a lead is out of order and several steps don't
hand off to the next one. A deal can be closed, but it runs more like 1-3-2-6-4-5.

## Already right
- Stages: New > Contacted > Viewing booked > Test drive > Negotiating > Deposit taken > Won
  (`src/lib/leadsHelpers.js:5`).
- After Won, the handover checklist follows the legal order (`src/utils/postSaleSteps.js`).
- Lost needs a reason; a discount over the limit needs dealer approval (`close_deal_at_price`).

## The breaks (each one a work item)

| # | Problem | Where | Evidence |
|---|---------|-------|----------|
| 1 | Lead panel sections run backwards: Handover, Deposit, Loan, JPJ, Add-ons/deal, Trade-in, Appointments last. Real order: viewing > trade-in > deal > deposit > loan | `src/components/leads/LeadDrawer.jsx` render, ~lines 1401-2048 | Code |
| 2 | Booking a viewing does not move the lead on the dealer side (Premium does it client-side). Nothing asks "how did the viewing go?" | `LeadDrawer.jsx:327` `handleAddAppt` vs `SalesmanPremium.jsx:2495` | 58 past appointments still open |
| 3 | Deposit box only appears after the stage is changed by hand to Deposit taken; typing a deposit should move the stage instead | `LeadDrawer.jsx:1419` | 28 of 34 won deals have no deposit |
| 4 | Won can be pressed with no deposit and no approved loan; the car flips sold and commission counts at once. A rejected loan needs Undo sale | `LeadDrawer.jsx:703` `handleStageChange` | Code |
| 5 | Two loan records that never meet: dealer Loan/HP + HP Board use `deal_financing`; linked salesman Loans tab uses `loan_applications`. Dealer cannot see the salesman's bank submissions | `HPBoard.jsx`, `LeadDrawer.jsx`, `LoanDesk.jsx`, `SalesmanPremium.jsx:1570` | 9 rows each |
| 6 | JPJ tracked twice: `leads.jpj_status` (lead panel box, only shown after the bank DISBURSED, which is backwards: banks pay after the transfer) and the handover `jpj_transfer` step. They never sync | `LeadDrawer.jsx:472`, `:1713`; `post_sale_tasks` | 4 vs 7 done |
| 7 | Follow-up dates go nowhere: no DB function reads `leads.follow_up_at`, no reminder push; the Premium agenda shows only the picked day, so a missed one disappears (missed appointments DO show); "This week" ignores follow-ups | `salesmanPremium/DashboardTab.jsx:82`, `src/utils/thisWeek.js` | 48 set, all 48 overdue. Re-counted 2026-12-11: 33 are on DELETED leads; of 15 live, 11 were kept (contact after the date), 4 truly missed. DONE 2026-12-11 (FOLLOWUP-1 in docs/FEATURES.md), push migration queued |

Minor: `leadsHelpers.js` calls `test_drive` a "legacy alias" in a comment, but it is a live stage in `STAGE_ORDER`.

## The target: a smooth 1-2-3 (doing the thing moves the stage)
1. Reply > Contacted
2. Book a viewing > Viewing booked; after the time passes, one question: showed up? test drove?
3. Trade-in value + deal sheet > Negotiating
4. Type the deposit > Deposit taken
5. Submit the loan (ONE loan record, dealer and salesman), approved > Won (cash buyers skip the loan)
6. Handover checklist, ONE JPJ step

Missed follow-ups land on "This week" with a reminder push.

## Suggested order
1. **#7 follow-ups** (small; it is the salesman's daily task list). Add overdue follow-ups to `thisWeek.js`
   and the dashboard's today view; a push for a due follow-up should insert a `salesman_notifications` row
   (that row IS the push) from a cron sweep on :00/:15/:30/:45 behind a `where exists` guard (IO-1/IO-5 rules).
2. **#2 + #3** stage moves on booking and deposit. Put them in a DB trigger, not per client (the
   "won = one trigger" lesson in CLAUDE.md), so the dealer panel, Premium and the linked panel agree.
3. **#1** reorder the lead panel to the target order (layout only, one session).
4. **#5 + #4** one loan record, and Won gated on deposit + approved loan or cash. Needs a migration:
   after midnight MYT, nobody live. Decide with the owner which table survives.
5. **#6** drop the lead-panel JPJ box; the handover step is the one record.

Open owner calls before #4: must Won require a deposit? Is a loan approval enough, or the LOU?
