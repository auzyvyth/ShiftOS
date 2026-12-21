# Handover guide — start here

This file is for a person (not an AI tool) taking over Drevo. It says what the system is made of, how
the parts connect, what you need access to, how to run and release it, and where the important logic
lives. It names services and settings only: **no keys, passwords or customer data are in this repo, and
none may ever be added** (the repo is public).

Last checked against the live system: 20 Dec 2026. Keep it true: a change that adds a service, a table
family, a scheduled job, an edge function or an environment variable updates this file in the same PR.

---

## 1. What Drevo is, in one paragraph

Drevo (`drevo.my`, formerly XDrive at `xdrive.my`; the code and Supabase project are still called
ShiftOS) is a Malaysian car marketplace plus tools for the people who sell cars. Buyers browse cars and
contact sellers. Solo salesmen get a mini page (`/s/<slug>`), a phone-first panel (Lite = free, Premium =
paid) to list cars, go live, send quotes and loan checks, and track leads. Dealers get a storefront on a
subdomain (`<name>.drevo.my`) and a dashboard for stock, leads, team and after-sale. The owner runs
everything from the platform console (`/platform`).

## 2. The parts and how they connect

```
 Buyer / seller / dealer / owner
          │  (browser or installed app)
          ▼
 ┌──────────────────────────────┐        ┌───────────────────────────────────────────┐
 │ Vercel                       │        │ Supabase (project "ShiftOS")              │
 │  • the React app (src/)      │ ─────▶ │  • Auth (email, Google, guest)            │
 │  • middleware.js (rate limit)│  RLS   │  • Postgres: 117 tables, ~480 functions,  │
 │  • api/*.js small functions  │ ─────▶ │    ~150 triggers, ~240 access policies    │
 │    (WhatsApp redirect, forms,│        │  • Storage buckets (photos, documents)    │
 │    link previews, sitemap)   │        │  • Edge functions (supabase/functions/)   │
 └──────────────────────────────┘        │  • pg_cron: 19 scheduled jobs             │
                                         │  • Vault: secrets the database uses       │
                                         └───────────────────────────────────────────┘
                                                       │
            Outside services: Resend (email), Telegram (alerts), web push, Anthropic (AI),
            Upstash Redis (rate limits), Cloudflare Turnstile (bot check at sign-in),
            Sentry (error reports), data.gov.my (JPJ registrations), Zernio (Drevo's own
            social posts), Google (sign-in, Drive photo import), API Ninjas (car specs).
```

The full drawing, with the lead-to-sale flow, notifications and every scheduled job, is
`docs/ARCHITECTURE.md` (diagrams render on GitHub). The table-by-table view is `docs/DATABASE_MAP.md`.

**The one idea that explains most of the code:** the browser talks straight to the database with
`supabase-js`, and the database's row-level security (RLS) decides what each person may see or change.
Anything sensitive (money, plans, wins, payments) is a database function or trigger, not app code. So
much of the "business logic" lives in Postgres, not in `src/`.

| Part | Where it lives | Notes |
|---|---|---|
| Web app | `src/` (React 18 + Vite + Tailwind) | One app serves the marketplace, seller pages, dealer storefronts, panels and console. Routes are in `src/App.jsx`. |
| Server functions | `api/*.js` (Vercel) | Keep the count at 15 or fewer (Vercel plan limit). Run in Sydney, next to the database. |
| Edge middleware | `middleware.js` | Per-IP rate limits (Upstash) and the fast home page shell. |
| Database | Supabase project id `lemdkdizdlcirhbzqlos` (region ap-southeast-2) | See `docs/DATABASE_MAP.md`. |
| Database changes | `supabase/migrations/` (last 7 days only) | Older migration files were removed from the tip on purpose; see section 8. |
| Unapplied database work | `supabase/parked/` | SQL written but not run, with a README saying what it waits for. |
| Edge functions | `supabase/functions/` + `_shared/cors.ts` | The deployed copy can differ from the repo; see section 8. |
| Scheduled jobs | `cron.job` in the database | Listed in `docs/ARCHITECTURE.md` section 4. |
| Tests | `tests/*.test.mjs` (pure logic), `tests/smoke.spec.js` (Playwright) | `npm test` runs most of them; see `docs/HEALTH_CHECK.md`. |
| Android/iOS shells | `android/`, `ios/`, `capacitor.config.json` | Capacitor scaffold. Store work is paused. |
| Leftover demo server | `server/` | From the very first prototype. Not used by the live product. |

## 3. Accounts and access a new person needs

Ask the owner to add you to each of these. Without them you can read the code but not run or release it.

| Service | What it is used for | What you need |
|---|---|---|
| GitHub `auzyvyth/ShiftOS` | Code, pull requests | Write access |
| Vercel (project behind `drevo.my`) | Hosting, preview of `staging`, server functions, env variables | Team member. The repo must stay public while Vercel is on the Hobby plan. |
| Supabase (project "ShiftOS") | Database, auth, storage, edge functions, cron | Project member (Developer or Owner) |
| Domain registrar / DNS for `drevo.my` and `xdrive.my` | Domains, subdomains for dealer storefronts | Owner has the login |
| Resend | Sending email (sign-up, reminders, documents) | Account access to see delivery logs |
| Telegram | Ops alerts to the owner; booking/enquiry alerts | The platform bot (via BotFather) |
| Cloudflare (Turnstile) | Bot check on sign-in; the fixed staging host is on the allow list | Account access |
| Upstash | Redis used for rate limits | Account access |
| Sentry | Error reports from the app | Project member |
| Anthropic | AI features (assistant, captions) | API console access |
| Google Cloud | Google sign-in (OAuth client), Drive image import key | Project access |
| Zernio | Posting to Drevo's own Facebook, TikTok, Threads | Account access |
| API Ninjas | Car spec lookups | Account access |
| Google Play Console / Apple | Only if store work resumes | Paused |

Payments from sellers are **not** taken by a payment gateway. They are paid outside the app (for example a
bank QR) and logged by the owner in console > Accounts ("Log payment"), which calls
`record_subscription_payment`.

## 4. Settings and secrets (names only)

Values live in Vercel and Supabase settings, never in the repo. If you rebuild from scratch, these are the
names to fill.

**Browser (Vercel env, `VITE_` prefix, end up in the public bundle, so never put a secret here):**
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_JS_ORIGINS`,
`VITE_VAPID_PUBLIC_KEY`, `VITE_TURNSTILE_SITE_KEY`, `VITE_SUPERADMIN_ID`, `VITE_SENTRY_DSN`, `VITE_API_URL`
(optional).

**Vercel server functions and middleware:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (also read as `SUPABASE_SERVICE_KEY` in places), `ANTHROPIC_API_KEY`,
`API_NINJAS_KEY`, `TURNSTILE_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`,
`HONEYPOT_PATHS`, and for builds `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`.

**Supabase edge function secrets:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `TELEGRAM_BOT_TOKEN`, `VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_SHARED_SECRET`, `WEBHOOK_SECRET`, `CRON_SECRET`,
`GOOGLE_DRIVE_API_KEY`, `SITE_URL`, `ZERNIO_API_KEY`.

**Supabase Vault (secrets the database itself uses to call edge functions):** `cron_edge_key`,
`push_shared_secret`, `telegram_webhook_secret`, `ic_hmac_key`. Some must equal an edge secret of the same
purpose (for example `push_shared_secret` = `PUSH_SHARED_SECRET`, `telegram_webhook_secret` =
`WEBHOOK_SECRET`).

## 5. Run it on your computer

1. Install Node 22 and run `npm ci`.
2. Make a file `.env.local` (git ignores it) with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from
   Supabase > Project settings > API. Add the other `VITE_` names from section 4 as you need them.
3. `npm run dev` starts the app on port 3000. `npm test` runs the logic tests, `npm run lint` the linter,
   `npm run build` a production build.

**Warning: there is no separate test database.** Your local app and the `staging` preview both talk to the
live production database. Use your own test accounts, never touch real sellers' data, and never run
database changes outside the release window below.

The `api/*.js` functions only run on Vercel (or with `vercel dev` after `vercel link`).

## 6. How changes reach users

```
your branch ──PR──▶ staging ──(Vercel preview at the fixed staging address)──▶ owner checks
                       │
                       └──PR (squash)──▶ main ──▶ Vercel production (drevo.my)
```

- Vercel builds only two branches: `main` (production) and `staging` (the one preview). Other branches
  build nothing, on purpose.
- Every change goes to `staging` first and is checked there. Production only on the owner's word.
- **Never force-push `staging` or `main`.** Many sessions share `staging`; merge it into your branch
  instead.
- **Releases to production happen after midnight Malaysia time, when nobody is live.** Check
  `seller_live_state` first.
- **Database changes (migrations) run only between 00:00 and 09:00 Malaysia time**, one migration per
  change, because each one freezes the API for up to 45 seconds. Anything that drops something needs the
  owner's confirmation. Full rules: `CLAUDE.md` "DB migrations" and "Deployment pipeline".
- After a migration, run Supabase's security advisor (`get_advisors`), and update the view
  `public_car_listings` if you added a public column to `car_listings`.
- Edge functions: before you redeploy one, download the deployed version and compare it with the repo.
- Every PR adds a dated line to `docs/WORK_LOG.md`.

## 7. Where the important logic lives

| Question | Look here |
|---|---|
| Which seller owns a new buyer? | DB function `resolve_lead_salesman()`; every way in (`api/whatsapp-lead.js`, `api/enquiry.js`, `api/booking.js`, chat) calls it |
| What happens when a deal is won? | DB trigger `auto_create_customer_on_won` on `leads` (car sold, customer row, handover checklist). Undo only with `undo_car_sale` |
| Plans, listing caps, Premium ending | `plan_config` + triggers `enforce_listing_cap*`, job `sweep-premium-lapses`; app side `src/utils/plans.js`, `src/utils/planConfig.js` |
| Payments | `record_subscription_payment`, `void_subscription_payment` (console only) |
| Loan maths (monthly instalment) | `src/utils/financing.js` (one formula, used everywhere) |
| Brand deal offers (rebate, gifts) | Stored in `profiles.page_site.promos`, rules in `src/utils/pageSite.js`; public read `get_deals()` through `src/hooks/useLiveOffers.js`; the "Rebat sehingga" + price after rebate line beside a list price is `src/utils/offerPrice.js` (seller page price list, car page, model page); the urgency line ("Unit terhad: baki N unit", "Tamat dalam N hari") is `src/utils/offerUrgency.js`, fed by the offer row's `tag` (five labels, `OFFER_TAGS`) and `units` + `ua` (gates `DB_OFFER_UNITS`, `DB_OFFER_TAGS`, both on; migrations `20261224b`, `20261224c`, applied). Before a rebate above RM10,000 is saved (offer sheet, same for all or per variant, and the daily brand deals pop-up), the seller sees "Semak semula jumlah rebat ini" with the amount, the official price and the price after rebate, and must press Sahkan (`src/components/offers/RebateConfirm.jsx`, rule in `src/utils/rebateCheck.js`, `npm run test:rebatecheck`; client-side only, the DB still accepts RM 1 to 100,000). A same-for-all rebate above RM10,000 on a model with 2+ priced variants also leads that step with "Tetapkan ikut varian" (REBATE-PER-VARIANT), and on the buyer side a same-for-all rebate above 30% of a variant's price shows no "Serendah" price (`netAfter` in `src/utils/offerPrice.js`, also used by `src/pages/deals/DealsPage.jsx`). Details: `docs/FEATURES.md` (OFFERS-1, VARIANT-REBATES, OFFER-PRICE, OFFER-UNITS, REBATE-CONFIRM, REBATE-PER-VARIANT) |
| Model year on new-car cards ("Tahun model") | `src/components/newcar/ModelYearPick.jsx` inside `NewCarForm.jsx`: this year or last year, saved to `car_listings.year`. Trigger `new_car_card_fill` keeps a set year; price, variants and specs still come from `new_car_models` (no year column there). One card per model per seller (`car_listings_one_card_per_model`), so a seller picks one year per model. Not built yet: both years side by side (index + offers per year) and older-version specs in the price list |
| Car profit and costs | `src/utils/carPnl.js`, `src/hooks/useCarMoney.js`, `stock_units`, `car_costs` |
| Who may see what | RLS policies in the database; `getDealerIdFromProfile` in `src/hooks/useProfile.js` must match DB `get_my_dealer_id()` |
| Dealer subdomains | `src/hooks/useTenant.js`, `src/config/site.js` (the only place the domain is written) |
| Notifications and push | Insert into `dealer_notifications` / `salesman_notifications`; the trigger calls edge function `send-push` |
| Marketplace filters | `src/config/marketplaceConfig.js` (one copy of every filter rule) |
| Text a seller sees | `src/i18n/locales/ms.json` and `en.json` (Malay first) |
| Find me a car (buyer requests) | DB `find_me_posts` + functions `create_find_me_post` (the form; `max_budget` holds the cash budget, or the OTR budget beside `max_monthly` for a loan buyer), `find_me_my_matches`, `find_me_my_threads`, `chat_thread_pin`; app `src/pages/FindMePage.jsx`, `src/components/findme/` (the active icon is `FindMeActive.jsx`). On Premium the request list is the first section of the Assistant; on Lite it is a dashboard card. Details: `docs/FEATURES.md` (FINDME rows) |
| Link preview pictures (what WhatsApp / Facebook show for a shared link) | One list `src/config/ogImages.js`; WhatsApp reads the crawler page `api/og.js` (vercel.json sends bots there), not the app. Fixed pictures in `public/og-*.jpg`, built by `tools/og/compose.mjs` from saved screens in `tools/og/shots/`. Seller pages, dealer sites and car pages make their own (`api/card.js`). A changed picture needs a NEW filename (previews are cached per address) |
| Seller panels | `src/pages/SalesmanLite.jsx`, `src/pages/SalesmanPremium.jsx` (+ `src/pages/salesmanPremium/`, `src/components/premium/`, `src/components/salesman/`) |
| Linked salesman under a dealer (old) | `src/pages/Salesmanpanel.jsx`, being replaced by Premium linked mode (`src/components/linked/`) |
| Dealer dashboard | `src/pages/DashboardPage.jsx` and `src/pages/dashboard/` |
| Listing form | `src/components/CarForm.jsx` |
| Platform console | `src/pages/AdminPage.jsx` + `src/components/platform/` |
| Checking a new seller (Superadmin review queue: New sellers, ID checks) | `src/components/platform/UserApprovalsTab.jsx` (the card, Approve/Reject, ID photos deleted on decision) + `src/components/platform/SellerReviewDetails.jsx` (REVIEW-DETAILS: four groups under an opened card, Who they are, Where they sell, Activity, Plan and payments; empty fields read "Not given"). Reads `get_pending_approvals()`, `profiles` (superadmin read), `get_account_activity()`, `subscription_payments` and `get_seller_review_extra()` (migration `20261226b`: sign-in method, last sign-in, times gone live, showroom name). The showroom name is asked (optional) on salesman signup step 2 and kept private in `profiles.showroom_name`; the public name stays `profiles.dealership` (= page name, PUBLIC-NAME-1) |
| Marketplace numbers (visits per page, sources, share links, sellers reached, fix list) | Console > Marketplace > Overview: `src/components/platform/marketplace/` (start at `MarketplaceOverview.jsx`). Counting is in ONE database function, `get_marketplace_overview()` (migration `20261225a`); which page a path belongs to is `_mkt_page_group()` there plus `labels.js`. Events come in through `src/utils/analytics.js` -> `api/track.js` -> `analytics_events`; a post's share tag is `?c=` (`src/utils/refTracking.js`, rule in `src/utils/shareTag.js`) |

Feature by feature, with the files and the one rule that bites: `docs/FEATURES.md`.

## 8. What is NOT in the repo (read this if you ever have to rebuild)

The repo alone cannot rebuild Drevo today. These live elsewhere:

1. **The database structure.** Only the last 7 days of migration files are kept in `supabase/migrations/`
   (owner's decision, because the repo is public). The full list of what ran is in the live database
   (`supabase_migrations.schema_migrations`, over 600 entries since March 2026), and the older files are
   still in git history. To rebuild, take a schema dump of the live database
   (`supabase db dump --schema public` or `pg_dump --schema-only`), not the migration folder.
2. **Some edge functions.** The live project has functions that are not in `supabase/functions/`
   (at the last check: `bootstrap-superadmin-alias`, `import-model-photos`, `copy-stock-photos-once`),
   and deployed copies of others may differ from the repo. Download each with the Supabase CLI
   (`supabase functions download <name>`) before you rely on the repo copy.
3. **Secrets.** Only in Vercel, Supabase edge secrets and Supabase Vault (names in section 4).
4. **Data and uploaded photos.** In the Supabase database and storage buckets.
5. **Scheduled jobs.** In `cron.job` in the database.

**Backup checklist (owner, monthly or before any big change).** Keep these in a private place (not this
repo, not a public link):
- A schema dump and a data dump of the database (Supabase dashboard > Database > Backups, or
  `supabase db dump` for schema and `supabase db dump --data-only` for data).
- A download of every deployed edge function.
- A copy of the storage buckets (photos and documents).
- An export of the env variable names and values from Vercel and Supabase (in a password manager).
- The list of accounts in section 3 and who holds each login.

## 9. What to read, in order

1. This file.
2. `docs/ARCHITECTURE.md` — the drawings.
3. `docs/DATABASE_MAP.md` — every table.
4. `docs/FEATURES.md` — what shipped, feature by feature.
5. `CLAUDE.md` — the full rulebook. It is long (over 3,000 lines) because it records every lesson with its
   date. Search it by heading for the area you are changing; you do not need to read it end to end.
6. `TODO.md` — the work list (also very long; search by key, for example `SECURITY-NOW`).
7. `docs/HEALTH_CHECK.md` — known rough spots, worst first.
8. `docs/VOICE.md`, `DESIGN.md`, `docs/EMAIL_DESIGN.md` — how Drevo sounds and looks.
