# ShiftOS / Drevo — how the system fits together

The one picture of the whole system. Diagrams are Mermaid (GitHub draws them).
**Update this file in the same commit as any change that adds a surface, a table
family, a background job or an outside service.** If it drifts, it is worse than
nothing. Rules and gotchas live in `CLAUDE.md`; this file is the map, not the rules.

Last checked against the live system: 2026-10-16.

---

## 1. The whole thing on one page

```mermaid
flowchart TB
  subgraph People
    B[Buyer<br/>guest or signed in]
    SL[Solo salesman<br/>Lite / Premium]
    DT[Dealer team<br/>dealer, manager, accountant, F&I]
    OP[You<br/>platform admin]
  end

  subgraph Screens["Screens (one React app, src/)"]
    MK["Drevo marketplace<br/>the old domain /, /showroom, /cars/:slug,<br/>/used-cars, /new-cars/:brand,<br/>/new-cars/:brand/:model, /find-me,<br/>/kalkulator-loan/:brand"]
    MP["Seller mini page<br/>/s/:slug"]
    AH["Advisor hubs<br/>/sales-advisors/:brand/:state/:town<br/>(get_advisor_directory)"]
    SF["Dealer storefront<br/>sub.old-domain<br/>(section order: dashboard Storefront, Layout;<br/>handover photos: Storefront, Delivery photos;<br/>/stories = Drevo Stories, made in Leads/CRM, Stories,<br/>live only after the buyer says yes on /your-story)"]
    LITE["Salesman Lite<br/>/salesman-lite"]
    PREM["Salesman Premium<br/>/salesman-premium"]
    DASH["Dealer dashboard<br/>/dashboard (owner, manager, admin) + /accountant /fi"]
    PLAT["Platform console<br/>/platform"]
    MKT["ShiftOS marketing<br/>/shiftos, /for-salesmen, /articles"]
    SX["Sensus AI landing<br/>/sensus-ai (resold product,<br/>demo requests)"]
  end

  subgraph Vercel["Vercel (hosting)"]
    SPA[Static app build]
    API["/api/* small server functions<br/>wa, call-number, enquiry, booking,<br/>whatsapp-lead, track, og, sitemap"]
    SHELL["api/shell<br/>/ and /showroom HTML<br/>with the newest cars, CDN-cached 60s"]
    MW[middleware.js<br/>per-IP rate limits,<br/>routes / and /showroom to the shell]
  end

  subgraph Supabase["Supabase (the brain)"]
    AUTH[Sign-in<br/>email, Google, guest]
    DB[(Postgres<br/>tables + RLS + triggers)]
    EF[Edge functions<br/>supabase/functions/]
    CRON[pg_cron<br/>scheduled jobs]
    ST[Storage<br/>car photos, dealer handover photos]
  end

  subgraph Outside["Outside services"]
    WA[WhatsApp wa.me]
    PUSH[Browser push]
    TG[Telegram]
    MAIL[Resend email]
    AI[Anthropic AI]
    GOV[data.gov.my<br/>JPJ registrations]
    ZN[Zernio<br/>Drevo's own Facebook Page + TikTok + Threads]
    R2[Cloudflare R2<br/>car video files CAR-VIDEO]
  end

  B --> MK & MP & SF & AH
  AH --> MP
  DT --> SX
  SL --> LITE & PREM
  DT --> DASH
  OP --> PLAT
  MK & MP & AH & SF & LITE & PREM & DASH & PLAT & MKT & SX --> SPA
  SPA --> MW --> API
  B -->|first visit to / or /showroom| MW --> SHELL --> DB
  SPA -->|supabase-js, RLS decides what you see| DB
  SPA --> AUTH
  API --> DB
  API -->|302 redirect, number never sent to browser| WA
  DB -->|triggers call| EF
  CRON --> EF & DB
  EF --> PUSH & TG & MAIL & AI
  EF -->|zernio-post superadmin only SOCIAL-1| ZN
  EF -->|zernio-marketing superadmin only MARKETING-1| ZN
  EF -->|zernio-seller pilot sellers SELLER-SOCIAL: own accounts, own profile; read + reply OMNICHAT| ZN
  ZN -->|zernio-webhook signed: account.disconnected, comments and DMs SOCIAL-INBOX| EF
  CRON -->|weekly| GOV
  EF -->|car-video-upload signs a 10 min upload link| SPA
  SPA -->|phone uploads the shrunk MP4 straight| R2
  ZN -->|fetches the clip for a video post| R2
```

**Who actually uses each part** (accounts signed in during the last 30 days, 2026-10-16;
may include the owner's own test accounts):

| Part | Code size | Signed in, 30 days |
|---|---|---|
| Salesman Premium | `SalesmanPremium.jsx` 7,539 lines + `salesmanPremium/` | 6 |
| Salesman Lite | `SalesmanLite.jsx` 8,353 lines | 3 |
| Salesman under a dealer | `Salesmanpanel.jsx` 9,111 lines; being replaced by Premium linked mode (`components/linked/`, LINKED-PREMIUM) | 1 |
| Dealer dashboard | `DashboardPage.jsx` 12,161 lines | 1 dealer |
| Manager / accountant / F&I / admin panels | separate pages | 0 |
| Buyers (signed in + guests) | marketplace pages | 3 |
| Platform console | `AdminPage.jsx` + `components/platform/` | you |

Activity, same 30 days: 53 live cars, 36 leads, 5 chats, 4 cars sold, 0 subscription
payments logged (ever).

---

## 2. A buyer becomes a lead, a lead becomes a sale

The most important flow. Every way in ends at the same table (`leads`) and the same
salesman resolver; every win runs through the same database trigger.

```mermaid
flowchart TD
  subgraph In["Ways a buyer reaches a seller"]
    W["Taps WhatsApp<br/>api/whatsapp-lead.js"]
    E["Sends enquiry form, dealer-site trade-in<br/>or loan check<br/>api/enquiry.js"]
    BK["Books a viewing<br/>api/booking.js"]
    CH["Chats in the app<br/>start_chat_thread + chat_after_message"]
    FM["Find me post reply<br/>find_me_reply"]
    MAN["Seller adds by hand<br/>AddLeadModal"]
  end

  R{{"resolve_lead_salesman()<br/>which rep owns this buyer?"}}
  L[("leads<br/>stage: new → contacted → … → won / lost")]

  W & E & BK & CH & FM --> R --> L
  MAN --> L
  E -.->|"message ends Found on Drevo + car link ?e=ref;<br/>the seller taps it signed in"| OE{{"open_enquiry_ref()<br/>opens the lead in their CRM,<br/>new → contacted"}}
  OE --> L

  L -->|dealer-side win at a price<br/>close_deal_at_price| G{{"over the dealer's<br/>discount limit?"}}
  G -->|yes| PA[("deal_price_approvals<br/>pending → dealer / manager<br/>decide_deal_price")]
  PA -->|approved| L
  L -->|seller moves stage to won,<br/>from any screen| T["DB trigger<br/>auto_create_customer_on_won"]
  T --> S1["car_listings.status = sold<br/>+ sold_at + sold_price = agreed_price<br/>+ assigned_to"]
  T --> S2["customers row"]
  T --> S3["post_sale_tasks<br/>8-step handover checklist"]
  S3 -->|insurance / road tax step ticked| X["trg_sync_customer_expiry<br/>→ customers expiry dates"]
  X --> RM["expiry-reminders (daily)<br/>→ notifications 30 / 7 days before"]

  S1 --> REP["Sold counts, commission,<br/>RevOps, Performance"]
```

Undoing a sale: only `undo_car_sale(listing_id)`; `trg_guard_sold_car` blocks anything else.

The price a deal closed at is `leads.agreed_price` (the asking price if nobody typed one). On a dealer
car, `trg_ab_lead_win_price` refuses a win over the dealer's discount limit unless the dealer or a
manager closes it or approved it; solo sellers and new-car model cards have no limit.

---

## 3. How someone gets told something happened

One rule: **insert a row into a notifications table and the push happens by itself.**

```mermaid
flowchart LR
  EV["Something happens<br/>new lead, chat, booking,<br/>overdue step, due nudge,<br/>car question, review, first save"] --> N[("dealer_notifications /<br/>salesman_notifications")]
  N -->|trigger| P["push_to_users()"]
  P --> SP["send-push<br/>edge function"] --> DEV["Phone / browser<br/>push_subscriptions"]

  N -.->|unread 15 min, no device| SU["notify-seller-unread<br/>(every 15 min)"] --> M1[Email to seller]
  CR["Seller replies in chat"] --> P
  CR -.->|buyer unread 30 min| CU["notify-chat-unread<br/>(every 30 min)"] --> M2[Email to buyer]

  OPS["Errors, signups,<br/>pending listings, JPJ failure,<br/>Sensus demo requests"] --> NO["notify_ops()"] --> TG[Telegram ops channel] & AP[Your phone push]
```

**Assistant feed (ASSIST-1, Premium only):** a second screen beside the bell (`src/components/assistant/`), built on the
page's own state: pending bookings, unread `salesman_notifications`, the coach's silent car and "This week". It writes nothing
new to the database except a booking's Confirm (`appointments.status`); Keep it / Snooze live on the device only.

**Seller survey pop-up (SURVEY-1, migration `20261129c`, queued):** the owner writes a survey in Console > Marketplace > Surveys
(`SellerSurveysTab.jsx`, rules `src/utils/sellerSurvey.js`) and presses Send. `get_my_pending_survey()` hands it to a sole salesman
(Lite or Premium, by the DB's plan) once; `SurveyHost.jsx` shows it on their own panel, never over a Live. Answers go through
`submit_survey_answer`, named or anonymous (an anonymous answer row has no user id). Tables have RLS and no policy: functions only.

---

## 4. Scheduled jobs (pg_cron, live list)

| Job | When (UTC) | What it does |
|---|---|---|
| 3 notify-price-alerts | every 3 hours | emails buyers when a new car matches a search they saved |
| notify-saved-sold (queued, off) | hourly :45 | emails a buyer once when a car they saved has sold (migration `20270115a`) |
| 4 warm-leads-push | 09:00 daily | pushes dealers about leads idle 3+ days |
| 5 expiry-reminders-daily | 00:00 daily | road tax / insurance / overdue handover alerts |
| 6 cleanup-cron-logs | 03:00 daily | deletes cron run logs older than 24h |
| 7 appointment-reminders | every 5 min | Telegram reminder + nag for unconfirmed bookings |
| 8 expire-trial-subscriptions | 01:00 daily | marks old trials expired |
| 9 refresh-market-price-stats | hourly :07 | rebuilds `market_price_stats` |
| 10 purge-deleted-accounts-daily | 02:30 daily | hard-deletes accounts 30 days after deletion |
| 12 fire-due-nudges | every 5 min | turns due follow-up nudges into notifications |
| seller-social-sweep (migration `20261228a`, NOT applied yet) | :00/:15/:30/:45 | calls edge function `zernio-seller` {action:'sweep'} only when `seller_social_queue` has a queued row: posts sellers' cars to their own Facebook Page + Instagram, takes sold cars' Facebook posts down |
| 13 notify-chat-unread | every 30 min | email buyers about unread seller replies |
| 14 jpj-refresh-fetch | Mon 02:00 | asks data.gov.my for this year's registrations file |
| 15 jpj-refresh-parse | Mon 02:20 | loads it into `reg_car_month`; alerts you on failure |
| 16 ask-viewing-outcomes | hourly :17, 01-13 | asks sellers how a past viewing went |
| 17 notify-seller-unread | every 15 min | email sellers about unseen leads |
| follow-up-due-push | :00/:15/:30/:45 | `notify_follow_ups_due()` (QUEUED, migration `20261211b`): a push + bell row (`follow_up_due`, ref = lead) to the seller when a follow-up date they set comes due with no contact since; only dates due in the last 35 min, one per lead per date |
| like-digest | 04:00 daily | one push per seller: how many buyers saved their cars since the last digest (the first save on a car pushes at once, `notify_seller_on_like`) |
| team-health-daily | 01:00 daily | `notify_team_health()`: one push per dealer when a linked salesman went inactive (14d+), never started, or has leads with no follow-up; repeats an issue at most weekly (`team_health_alerts`) |
| ops-daily-checkup | 23:30 UTC daily (07:30 MYT) | `ops_daily_checkup()` (QUEUED, migration `20261128b`): one Telegram + phone push to the owner via `notify_ops`: failed jobs, failed server calls, app errors, DB memory hit + slowest query, new sign-ups / cars / leads, cars awaiting review. Counts only |
| sweep-premium-lapses | hourly :41 | Premium ending in 3 days / ended pushes; hides cars over the Lite cap when Premium lapses (renewal unhides them) |

### JPJ data, end to end

```mermaid
flowchart LR
  G["data.gov.my<br/>cars_YEAR.csv (~37 MB)"] -->|job 14, Mon 02:00| Q[reg_refresh_queue]
  Q -->|job 15, Mon 02:20<br/>reg_refresh_finish| C{"same file as last week?<br/>under 90% of last size?"}
  C -->|unchanged| LOG[(reg_ingest_log)]
  C -->|too small / http error| LOG
  C -->|new data| R[(reg_car_month<br/>~52k rows)]
  R --> LOG
  LOG -->|failure or 6 days stale| ALERT["notify_ops → Telegram + your phone"]
  R --> RPC["get_market_summary / makers /<br/>models / model_detail"] --> UI["Dealer dashboard<br/>Market Demand tab<br/>MarketDemandTab.jsx"]
```

---

## 5. Signing in and where you land

```mermaid
flowchart TD
  S[Sign in] --> RR{"role (profiles.role)"}
  RR -->|dealer / owner| D["/dashboard"]
  RR -->|salesman with dealer| SM["/salesman<br/>(old panel; Premium linked mode<br/>/salesman-premium?linked=1 is opt-in)"]
  RR -->|solo, plan salesman_full| SP["/salesman-premium"]
  RR -->|solo, otherwise| SLt["/salesman-lite"]
  RR -->|manager / admin| D2["/dashboard, tabs the owner opens"]
  RR -->|accountant / fi_officer| O["/accountant /fi"]
  RR -->|buyer| BA[back to the car, or /account]
  PA["/platform has its OWN sign-in<br/>(platformClient)"] --> PC[Platform console]
```

**Signing UP (SIGNUP-1, 2026-12-10): everyone starts as a buyer.** A sign-up that does not say what it is
(Google on /login, One Tap) is a `buyer` (`handle_new_user`). A buyer becomes a salesman in the salesman
wizard (approval goes to pending, the panel stays open) and a dealer ONLY through `become_dealer(phone)`,
called at the dealer wizard's phone step; the dealer door is `/shiftos` and the wizard's "Is this for a
dealership?" screen, never `/plans`. An unfinished dealer is sent back to the wizard by DashboardPage.

```mermaid
flowchart TD
  G["Google / One Tap / email<br/>no type"] --> B[buyer]
  B -->|salesman wizard| SL["salesman<br/>approval pending, panel open"]
  B -->|"/shiftos -> dealer wizard -><br/>become_dealer(phone)"| DL["dealer<br/>pending, off until submitted"]
  E["dealer email sign-up<br/>(account_type dealer)"] --> DL
```

Data scoping: every dealer-side read/write uses `getDealerIdFromProfile(profile)`,
which must match the database's `get_my_dealer_id()`. RLS enforces it server side.

---

## 6. From code to production

```mermaid
flowchart LR
  BR["session branch<br/>(builds nothing)"] --> STG["staging branch<br/>Vercel preview"]
  STG -->|owner says go live| PR["temp branch → PR → squash merge"] --> MAIN["main = the old domain"]
  MIG["supabase/migrations/*.sql"] -->|apply_migration,<br/>only 22:00-09:00 MYT| LIVE[(Live database)]
  FN["supabase/functions/*"] -->|deploy_edge_function,<br/>diff against deployed first| LIVEF[Live edge functions]
```

The database and edge functions do not deploy with the app. A merged PR does not
change them; each is applied on its own.

---

## 7. Where to look

New since the last map: `docs/FEATURES.md` indexes the 22-29 Nov features (Assistant, seller surveys, posters, costs, chassis rule, signup, LANG-1).

| Question | Start here |
|---|---|
| Why didn't a lead reach a rep? | `resolve_lead_salesman` (DB) |
| Why isn't a sale counted? | `auto_create_customer_on_won` trigger on `leads` |
| Why is a win waiting / refused for price? | `close_deal_at_price`, `trg_ab_lead_win_price`, `deal_price_approvals`, limit in `dealer_cost_settings.discount_limit_*` |
| Why no push? | `push_subscriptions`, `push_to_users`, `send-push` |
| Who is live right now, by name? | `get_live_sellers()` (superadmin, reads `seller_live_state`), `src/hooks/useLiveSellers.js` (console Home) |
| Who has gone Live, how often, how long? | `live_sessions` (one row per live, written only by `set_live_listing`; a live with no heartbeat for 10 min is closed as `timeout`), read by `get_live_history(days)` (superadmin) |
| Why didn't a screen update live? | `rt_notify` triggers -> private topics `rt:<table>:<col>:<value>` -> `src/lib/liveChannel.js` (re-reads the row through RLS; falls back to postgres_changes if a topic is refused). Topic rights: `rt_topic_allowed` |
| Who is online right now? | `online-now` Realtime presence channel: `src/components/OnlineBeacon.jsx` (every tab), `src/hooks/useOnlineNow.js` (console Home) |
| Which sellers have alerts on / the app on their home screen? | `get_account_reach`, `app_home_screen` (stamped by `src/hooks/useHomeScreenMark.js`), console > Accounts |
| Why is the marketplace blank? | `public_car_listings` view, `src/config/marketplaceConfig.js` |
| Why does Google show a generic page? | `api/og.js` |
| Why does / or /showroom paint cars before the app loads? | `api/shell.js` + `src/utils/serverSeed.js` |
| Loan / instalment numbers | `src/utils/financing.js` (the only formula) |
| Why do two dealer screens show different numbers? | Section 8 below + `docs/DEALER_NUMBERS_AUDIT.md`; car profit = `src/utils/carPnl.js` |
| What to fix before a loan goes to a bank (Premium) | `loan_checks` (one row per lead), `src/utils/loanReadiness.js`, `src/components/loans/LoanCheck.jsx` |
| The buyer fills the loan check from a link (LOANCHECK-1 v2) | public page `/semak-loan/:token` (`src/pages/LoanCheckLinkPage.jsx`), `loan_check_link_create / _get / _progress / _submit` (token hashed), saved by `api/enquiry.js` `kind: loan_link`; lead card + panel `src/components/loans/LoanLinkBlocks.jsx`, rules `src/utils/loanLinkState.js`; push `loan_check_done`; 12-month purge in cron job 18 (migration `20261212a`) |
| Monthly payment quote link (QUOTE-1, Premium) | advisor tab `src/pages/salesmanPremium/QuoteTab.jsx`; public page `/q/:token` (`src/pages/QuotePage.jsx`); table `quotes` + `create_quote / quote_open / quote_tap` (token hashed; migration `20261216c`, behind `DB_QUOTES` in `src/utils/quoteMaths.js`); alert `quote_opened` in `salesman_notifications` |
| What a buyer can see about a seller | `get_salesman_by_slug`, `sellerWaUrl` (`src/utils/sellerWhatsApp.js`) |
| What a Premium page shows beyond the cars (promos, handover day, buying steps, FAQ, rankings) | `profiles.page_site` via `set_my_page_site` / `get_agent_site` (`src/utils/pageSite.js`, migration `20261125b`, queued); handover photos `agent_handover_photos` via `get_agent_handover_photos` (consent stamped by the DB, migration `20261126a`, queued); a page booking goes through `api/booking.js` like a car page, on the seller's Availability (`get_booking_slots`, `src/utils/pageBooking.js`) |
| Plans and caps | `plan_config`, `enforce_listing_cap`, `src/utils/planConfig.js` |
| Why can a broker (not) see / sell a dealer's car? | `dealer_brokers` (connection), `broker_registrations` (14-day buyer hold, identity columns locked), `_broker_ok`, `broker_*` RPCs, `get_salesman_featured_listings` (page shows a dealer car only while active + Premium); `src/lib/brokerApi.js`, `src/components/brokers/` (migration `20261115a`, queued) |

---

## 8. Dealer numbers: every number flows up into Overview

Owner, 2026-11-12: "the numbers in each tab need to be totalled in Overview, like a commit tree,
every source must go to one". The rule: **a number is computed ONCE, at the lowest level (one car,
one lead), by one engine. Every tab shows those per-car numbers or a sum of them. Overview is the
sum of everything.** No tab and no SQL function may recompute a number with its own formula.
What drifts today, and the fix for each: `docs/DEALER_NUMBERS_AUDIT.md` (#1-#8 below).

```mermaid
flowchart LR
  subgraph SRC["Sources (tables)"]
    SU["stock_units<br/>buy price, purchase date, recon est."]
    CC["car_costs (COSTS-1)<br/>repairs, transport, inspection,<br/>ads, other; estimate / owed / paid"]
    RJ["recon_jobs + ad_spend<br/>(older, still read; retiring)"]
    CL["car_listings<br/>asking, status, sold_at, sold_price,<br/>commission, services cost"]
    PST["post_sale_tasks<br/>transfer step costs"]
    DP["deal_products<br/>add-ons sold"]
    DCS["dealer_cost_settings<br/>floor plan, overhead, runner,<br/>admin, warranty %"]
    AE["analytics_events<br/>views, WA / call / booking taps"]
    LD["leads + lead_activities"]
  end

  subgraph ENG["Engines (one formula each)"]
    PNL["carPnl()<br/>src/utils/carPnl.js<br/>profit, cost/day, break-even"]
    DAYS["daysHeld()<br/>(in carPnl.js)<br/>days on lot"]
    TRAF["get_dealer_car_analytics(p_days)<br/>views + taps per car"]
    SOLD["won trigger<br/>auto_create_customer_on_won<br/>sold = car_listings.status + sold_at"]
    TEAM["_team_health()<br/>per salesman"]
  end

  SU --> PNL
  CC --> LCC["loadCarCosts()<br/>src/lib/carCosts.js<br/>one read, rules in utils/carCosts.js"]
  RJ --> LCC
  LCC --> PNL
  CL --> PNL
  PST --> PNL
  DP --> PNL
  DCS --> PNL
  SU --> DAYS
  AE --> TRAF
  LD --> SOLD
  SOLD --> CL
  LD --> TEAM

  subgraph CAR["One car (the leaf)"]
    POP["Car pop-up<br/>Details | Owner | Analytics"]
    ROW["Inventory row<br/>5 buyer numbers, age badge"]
  end

  PNL --> POP
  DAYS --> POP
  TRAF --> POP
  TRAF --> ROW
  DAYS --> ROW

  subgraph TABS["Tabs (sums of the leaves)"]
    INV["Inventory / Stock strip<br/>asking value, money tied up,<br/>avg days, over 60, profit this month"]
    REV["Reports > Revenue<br/>revenue, gross, per-car drill-down"]
    PERF["Reports > Performance<br/>per salesman, traffic"]
    SOLDT["Sold<br/>handover, customers"]
  end

  POP --> INV
  ROW --> INV
  PNL --> REV
  SOLD --> REV
  TEAM --> PERF
  TRAF --> PERF
  SOLD --> SOLDT

  OV["OVERVIEW<br/>gross this month = sum of carPnl of cars sold this month<br/>units sold, revenue, money tied up,<br/>avg days, ageing count, views 30d, pipeline"]
  INV --> OV
  REV --> OV
  PERF --> OV
  SOLDT --> OV
```

| Number | ONE source | Shown in | Today |
|---|---|---|---|
| Profit of one car | `carPnl()`; costs after buying through `loadCarCosts()` (COSTS-1, 2026-11-27) | Car pop-up Owner, Stock row + P&L, Reports drill-down | OK (2026-11-12) |
| Gross this month | sum of `carPnl()` over cars sold this month | Overview, Reports > Revenue, Stock strip | DRIFT #1: `gm_pnl_snapshot` sums `stock_units.gross_profit` (no holding, ads, transfer, admin, warranty) |
| Profit when buy price missing | none: say "Add the buy price", leave the car out of totals and say how many | everywhere | DRIFT #2: 100 of 142 cars show a fake profit |
| Days on lot | `daysHeld()`: purchase date, else stock created, else listing created | row badge, Stock, Overview, Performance, AI Manager | DRIFT #3: four clocks; stored `days_in_stock` stale for 125 cars |
| Ageing | one pair of thresholds (watch 30, ageing 60) | every badge and count | DRIFT #4: 30 / 45 / 60 |
| Sold, units, revenue | `car_listings.status='sold'` + `sold_at` + `sold_price` (won trigger) | Overview, Revenue, Inventory Sold pill | DRIFT #5: Overview reads `stock_units` (32 vs 34) |
| Views, taps | `get_dealer_car_analytics(p_days)`, default 30 days, label the window | row, pop-up, Performance, Overview | DRIFT #6: all-time in Performance / Reports > Listings |
| Asking value / money tied up | sum of asking / sum of buy + recon, unsold cars | Stock strip, Overview | DRIFT #7: wording looks alike |
| Salesman health | `_team_health()` | Performance, daily push | OK |
| Broker commission | an approved broker sale owes commission on the car sold: `dealer_broker_commission_by_car()` -> `carPnl({ brokerCommission })`, ONE commission line with the team's (`src/lib/brokerCommission.js` feeds every `carPnl()` caller) | inside Cars sold / Sales / Commission / Gross on Overview, the car pop-up, Stock P&L, Reports | OK once migration `20261116a` is applied (before that: none, never an error). Broker rows on Team > Brokers (`dealer_my_brokers()`) stay the dealer's working screen; Overview has NO separate broker block, only the "broker sales to approve" alert in the one needs-you list |
| Week / Month / Year | one function, `ownerMoney()` totals any date window (`periodWindow`, Malaysia time, Monday weeks); compared with the same day of the period before, and the same window last year ONLY when a car really sold then | Overview (one switch for the tab) | OK (2026-11-15). No history table: Drevo is new, nothing is invented |
| Where a number comes from | `explain()` (`src/utils/moneyExplain.js`) over the same per-car rows; every list adds to 100.0% | pop-up (`MoneyDetailSheet`) behind every Overview money number | OK (`npm run test:moneyexplain`) |

