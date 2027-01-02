# Handover guide — start here

This file is for a person (not an AI tool) taking over Drevo. It says what the system is made of, how
the parts connect, what you need access to, how to run and release it, and where the important logic
lives. It names services and settings only: **no keys, passwords or customer data are in this repo, and
none may ever be added** (the repo is public).

Last checked against the live system: 20 Dec 2026. Keep it true: a change that adds a service, a table
family, a scheduled job, an edge function or an environment variable updates this file in the same PR.

---

## 1. What Drevo is, in one paragraph

Drevo (`drevo.my`, renamed from the old domain; the code and Supabase project are still called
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
            social posts), Google (sign-in, Drive photo import), API Ninjas (car specs),
            Cloudflare R2 (sellers' car video files, CAR-VIDEO; see docs/CAR_VIDEO.md).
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
| Domain registrar / DNS for `drevo.my` and `old-domain` | Domains, subdomains for dealer storefronts | Owner has the login |
| Resend | Sending email (sign-up, reminders, documents) | Account access to see delivery logs |
| Telegram | Ops alerts to the owner; booking/enquiry alerts | The platform bot (via BotFather) |
| Cloudflare (Turnstile) | Bot check on sign-in; the fixed staging host is on the allow list | Account access |
| Upstash | Redis used for rate limits | Account access |
| Sentry | Error reports from the app | Project member |
| Anthropic | AI features (assistant, captions) | API console access |
| Google Cloud | Google sign-in (OAuth client), Drive image import key | Project access |
| Zernio | Posting to Drevo's own Facebook, TikTok, Threads; and (SELLER-SOCIAL) to sellers' own Facebook Page, Instagram, TikTok, one Zernio profile per seller (externalId = their user id). Facebook and Instagram take a feed post, a Story or both (a Story = the account listed again with `contentType: "story"` and the tall photo from `api/_cards/post.js?story=1`). Billed per connected account. A seller's saved post design (POST-DESIGN) only changes which `api/post-photo?d=` pictures are sent | Account access |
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
`GOOGLE_DRIVE_API_KEY`, `SITE_URL`, `ZERNIO_API_KEY`, `ZERNIO_OWNER_PROFILE_ID` (optional: Drevo's
own Zernio profile; when empty, every profile with no externalId counts as Drevo's own), `ZERNIO_WEBHOOK_SECRET` (the signing
secret of the Zernio webhook endpoint for `zernio-webhook`, which is deployed with `--no-verify-jwt` because Zernio sends no login). Pro goes on sale by flipping
`PLAN_CONFIG.salesman_full.proOpen` to true, only after `zernio-seller`, migrations `20261228a`/`20261228b` and the webhook are live.
Car videos (CAR-VIDEO, `car-video-upload` and `zernio-seller`): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
`R2_BUCKET`, `CAR_VIDEO_PUBLIC_BASE` (the bucket's public https address, no slash at the end). Setup steps: `docs/CAR_VIDEO.md`.
Pro's price and included accounts are `proPrice` / `proAccountsIncluded` in the same place; the console's "Log Pro payment" row reads both.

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

**`overrides` in `package.json` (23 Dec 2026).** Three libraries we do not use directly are forced to a
newer major version to close security warnings: `plist` 5 (read by the Capacitor command-line tool) and
`glob` 14 (read by the PWA and Sentry build plugins). Remove an override once that parent library asks for
the patched version itself. After changing them, check that `npm run build` still lists the same
precache files and `npx cap --version` still runs.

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
  `seller_live_state` first. A release makes open pages reload themselves; since LIVE-HOLD (31 Dec 2026,
  `src/utils/reloadAfterLive.js`) a page with a Live open waits until the seller closes it. Pages opened
  before that change was released still reload at once.
- **Database changes (migrations) run only between 00:00 and 09:00 Malaysia time**, one migration per
  change, because each one freezes the API for up to 45 seconds. Anything that drops something needs the
  owner's confirmation. Full rules: `CLAUDE.md` "DB migrations" and "Deployment pipeline".
- After a migration, run Supabase's security advisor (`get_advisors`), and update the view
  `public_car_listings` if you added a public column to `car_listings`.
- Edge functions: before you redeploy one, download the deployed version and compare it with the repo.
- Every PR adds a dated line to `docs/WORK_LOG.md`.
- Dependabot opens its PRs against `main`. Do not merge them there: bring a security update into `staging`
  (`npm audit fix --package-lock-only` updates the lockfile without installing) and let it go out with a release.
- **Release from a `temp/release-...` branch, never a PR whose head is `staging`.** The repo deletes a PR's
  branch after merge, so merging `staging` into `main` deletes `staging` and moves its open PRs to `main`.

## 6a. When something breaks (HARDEN, 24 Dec 2026)

**One part of a page crashes.** `src/components/SectionBoundary.jsx` keeps the crash inside that part
(a tab, a chat, one message, a dashboard card, a pop-up) and saves it to `error_logs` with code
`section_boundary` and the part's name. Only a crash outside every boundary shows the full crash screen
(`src/main.jsx`). Wrap new parts the same way. A plain `renderX()` function needs `<Deferred>`.

**A crash alert that may be a bot.** Before treating it as a buyer's problem, open the row in `error_logs` and
read the stack and browser. A stack naming `<obscura:bootstrap>` is an automated headless browser that copies
a Chrome user agent; old versions of it miss some standard page functions.

**A bad website release.** Quickest: Vercel > Deployments > Instant Rollback (on the free Hobby plan it
goes back ONE release only). Older: revert the release PR on GitHub and merge the revert.

**A bad server function.** No rollback button. Deploy the previous commit again.

**Bad or deleted data.** Supabase (Pro plan) keeps one backup a day for 7 days: Database > Backups.
Restoring replaces the whole database, takes the site down while it runs, and loses everything since that
backup. To get a few rows back, restore into a NEW project and copy them across. Uploaded photos and
documents (Storage) are NOT in these backups.

## 7. Where the important logic lives

| Question | Look here |
|---|---|
| Buyer sign-in and sign-up (BUYER-ENTRY) | Doors: header "Log Masuk" (`MarketplaceHeader.jsx`) -> `/login` (`LoginPage.jsx`, buyer card at the top) -> `/buyer-signup` (`BuyerAuthPage.jsx`, consent tick + Google or email); chat / save -> `auth/SignInSheet.jsx`; Google One Tap -> `GoogleOneTap.jsx`, mounted once by `OneTapGate` in `App.jsx` on the home page, car list and car pages (`/`, `/showroom`, `/cars`); closed by `closeOneTap` (`lib/googleIdentity.js`) when the visitor leaves those pages or the sign-in sheet opens, which does not count as a dismissal (a real dismissal pauses it 24h). Only on origins in `ID_TOKEN_ORIGINS`, so not on staging; not in in-app browsers or dealer storefronts. Who is a buyer: DB trigger `handle_new_user` makes every new account `buyer` unless sign-up metadata says salesman or dealer, then `ensureBuyerProfile` (`src/lib/buyerAuth.js`). Agreement to the Terms: see the BUYER-CONSENT row below. Words: i18n `login.*`, `buyerAuth.*`, `signInSheet.*` |
| Has this buyer agreed to the Terms and Privacy Policy? (BUYER-CONSENT) | `profiles.pdpa_consent` + `pdpa_consent_at`. Saved by the sign-up tick (`BuyerAuthPage.jsx`), the chat / save sign-in box (`auth/SignInSheet.jsx`, agreement line) and, for everyone else (One Tap, Google on /login, older accounts), by `auth/BuyerConsentHost.jsx` -> `BuyerConsentSheet.jsx`, which asks once on the buyer pages. A half-finished seller sign-up is never turned into a buyer: `src/utils/sellerStub.js` |
| Is a booking from a real person? | `api/booking.js` checks a Cloudflare Turnstile token (`lib/turnstile.js`); the car page and `agent/site/BookBlock.jsx` get it from `src/hooks/useAuthCaptcha.js` |
| Where a seller's "WhatsApp taps" number comes from | Two parts added together on Spark and Drive: taps about a car (`get_salesman_analytics` / `get_salesman_slug_analytics`, which need a `car_id`) plus taps with no car, the seller page's own buttons (`src/utils/pageTaps.js`). Apex's chart (`get_seller_pro_traffic`) counts both itself. A new event type must be added in `lib/analyticsEvent.js` AND the table's CHECK, or it is dropped without an error on screen |
| Which seller owns a new buyer? | DB function `resolve_lead_salesman()`; every way in (`api/whatsapp-lead.js`, `api/enquiry.js`, `api/booking.js`, chat) calls it |
| What happens when a deal is won? | DB trigger `auto_create_customer_on_won` on `leads` (car sold, customer row, handover checklist). Undo only with `undo_car_sale` |
| Drevo Live screen and controller layout (LIVE-LEAN) | `src/components/live/LiveStudio.jsx`: what viewers see and the seller's controls. Positions are board pixels in the `LIVE-LEAN` block at the end of its `CSS`; the car's space comes from `phoneCarArea` / `deskCarArea` (with and without gifts). Figures and the loan maths come from `LivePresenter.jsx` (`working`, `fin`); words from `STUDIO_COPY` in `liveCopy.js`. The (i) by the total shows interest and insurance; insurance, rate, rebate and gifts are edited from the four boxes in the controller. The contact card (`sellerPhoto` from `SalesmanProfilePage.jsx`) sits under the car name on a computer; on a phone it sits at the top right beside the model name (`.ls-contact.side`), the name shrinking or breaking onto two lines to make room (`sideTitle`). The controller's four boxes open pop-ups (`.ls-pop`) so nothing under them moves. LIVE-QUICK (31 Dec 2026), phone only: insurance, deposit and rebate are also typed straight on the stage, in the three boxes at its foot (`quickRow` in `LiveStudio.jsx`). They call the same handlers as the controller fields (`typeDeposit` / `closeDeposit`, `fin.ins.onChange`, `onRebate` and its big-rebate question), so there is one source for each figure. Everything under the car sits `QUICK_LIFT` higher: change that number and the `.ls-quickon` rules together. Where a phone browser shortens the window for the keyboard, the stage keeps its size and slides up. The desktop board is 718 high and 1080 to 1440 wide, following the window (`deskBoard`). Colour and dark / light come from `LivePresenter.jsx` (`theme`, `classicTheme`); the default Drevo Live colour is `STUDIO_ACCENT` in `src/utils/liveAccent.js` |
| Classic Live on a computer (CLASSIC-DESK) | `src/components/live/ClassicDesk.jsx`: a viewer card and the seller's controller, arranged like Drevo Live in Classic colours, on a 700-high board zoomed to the window. It holds layout only; `LivePresenter.jsx` hands it every figure and block (`deskEl`), and the same blocks (`carHead` … `carBank`, `budgetResults`, `topTools`) make the phone's one column, so change a figure there once. Its `CD_CSS` also styles the computer end-of-Live report. The car list is a sheet opened from the car's name (no side column). Dark / light is the class `lp-th-{dark,light}` |
| New-car compare and advisor pop-up (NEWCAR-CMP) | A new model sits in the compare tray (`useCompare`) as one of its model cards (`hooks/useModelCards.js`, button `components/CompareToggle.jsx`). `pages/ComparePage.jsx` swaps in the model's data (`hooks/useNewCarCompare.js`; rules in `utils/newCarCompare.js`, `npm run test:newcarcompare`): specs are read from the short lines in `new_car_models.specs`, and a feature not listed shows "—", never "no". "Ask for price" (model page) and the rebate row (compare) open `components/offers/AdvisorSheet.jsx` (`get_new_model_advisors` + `get_deals`, so only paying sellers have a rebate), then `OfferDetails` from `pages/deals/DealsPage.jsx`, then `ContactGate` |
| Comparison pages for search (CMP-PAIRS) | `/compare/<pair>`. The list of pairs is `config/comparePairs.js`; add a line there and the page (`pages/ComparePairPage.jsx`), the bot page (`api/og.js`), the sitemap and the links on `/compare` follow. Words and figures: `utils/comparePairs.js` (`npm run test:comparepairs`). Both models need an entry in `config/newCarSeo(More).js`. Rebates are the advisors' own offers, added by the page only. |
| The Assistant / concierge (CONCIERGE-1, Drive sellers) | A floating square (`assistant/AssistantFab.jsx`, draggable, place kept on the device, hidden in chats, forms and pop-ups) opens a full dark screen (`assistant/Concierge.jsx`). What goes in each group: `assistantRules.js` (`buildAssistantCards`, `buildFollowUps`); loan banks and missing documents: `assistantLoan.js` (ticks only, no files, same document sets as the Loan desk via `utils/loanDocSets.js`); Malay WhatsApp drafts: `assistantDrafts.js`; words: `assistantCopy.js`. `SalesmanPremium.jsx` feeds it and carries out every tap (`assistantOn`). It sends nothing: WhatsApp buttons only open WhatsApp. The last-Live card reads `utils/lastLive.js`, which `LivePresenter.jsx` writes on the same device; showing it across devices needs a per-car time column on `live_sessions` (not built). Posters: `ConciergePosters.jsx` draws the real templates. `npm run test:assistant` |
| Variant comparison on Live (LIVE-COMPARE) | `src/components/live/LiveCompare.jsx` (one screen for both looks: every variant of the model on screen side by side, words only, only what differs first, tabs for features and engine, follows the Live's white / dark switch) + `src/utils/variantCompare.js` (which variants and rows; `npm run test:variantcompare`) + `src/data/protonEquipment.js` (equipment per variant, typed from Proton's brochures, **not** from `new_car_models.specs`, which holds short highlight lists). Every other brand is built from the saved spec lists by `src/utils/variantSpecs.js`: those lists are highlights, so a gap shows "—" (not listed), never a cross, a row a dearer variant drops is hidden, and a brand with no lists shows figures only. Proton models with a brochure list only (no fallback); a variant the brochure lacks is left out and named; brochure variants switched off in `new_car_models` carry their price in `extraPrices` and are marked to confirm. Money comes from `quoteVariant` in `LivePresenter.jsx`, so it matches the Cars screen. Classic: the "Compare variants" button under the car name; Drevo Live: the Variants tile. Not Lite. Words: `COMPARE_COPY` in `liveCopy.js`. When a brochure changes, edit the data file and run the test |
| Free gifts on Live (LIVE-GIFTS) | `src/components/live/liveGifts.jsx` (the row viewers see, the seller's tick list, storage `xd_live_gifts` on the device; max 8). The key is `carId:variantId`, the same as the rebate key; a variant with no list of its own shows the car's list (`giftsFor`), and "use for every variant" writes them all (`giftsToAll`). Gift list and icons: `src/components/offers/offerIcons.jsx`. Used by `LivePresenter.jsx` (also Settings > Offers: brand, model, variant) and `LiveStudio.jsx`. Drive only, never saved to the listing or server |
| Live QR on the Live presenter (LIVE-QR) | `src/components/live/LiveQr.jsx` (the QR and its scanner pop-up) + `src/components/live/liveQr.js` (link `/s/<slug>?src=live`, words under it picked by `liveQrHasOffer`: the offer words need a running offer on the page (`page_site.promos`, passed as `pageOffers` by `SalesmanProfilePage.jsx`) or a rebate / free extra typed in Live, `LIVE_QR_DEFAULT_ON` = on, pop-up replay `LIVE_QR_REPLAY_MS` = 2 min). Counted through `metadata.channel = 'live'` on `analytics_events` (no new table): seller dashboard via `get_salesman_minipage_stats()`, console via `platform_traffic_by_seller()` (migration `20261227c`, applied 2026-12-23). Lite and Premium |
| Comment-to-DM on seller car posts (COMMENT-DM) | Flow: a feed post is sent (`zernio-seller/publish.ts`) -> `zernio-seller/comments.ts` `addCommentDm()` makes one Zernio comment automation per Facebook / Instagram account (words, keywords and link: `_shared/commentDm.js`) -> ids in `seller_comment_automations` -> the 15-minute sweep pauses / resumes / deletes them (`seller_comment_dm_due()`). Switch: `CommentDmCard.jsx` -> `set_seller_comment_dm()` -> `seller_autopost_settings.comment_dm`. The account sign-in must grant comments and messages (`connectScopes()`); an account connected for posting only shows a "Benarkan" button. Migration `20261230a` (applied 23 Dec 2026), `zernio-seller` v6 deployed. Zernio bills each automation run after 2,000 a month. Pro lapsing does not pause existing automations (not built). Test `npm run test:commentdm` |
| Inbox to Leads (SOCIAL-INBOX) | Flow: Zernio webhook -> `supabase/functions/zernio-webhook` -> words checked in `_shared/socialInbox.js` (anything without a buying word is dropped before the database, never logged) -> seller may use Pro (`sellerAccess`) and switch on -> `social_lead_ingest()` -> `leads` (`lead_source` facebook / instagram) + `social_leads` + bell + push. The seller answers in Instagram / Facebook or inside Drevo (next row); a `message.sent` or own comment reply stamps the contact (`social_lead_replied()`). Daily cron `social-leads-purge` deletes deleted and 90-day unanswered ones. Screens: `SocialInboxCard.jsx` (switch, default off), the lead drawer's Chat button (`chat/social/useSocialThread.js`). Released 23 Dec 2026 (migration applied, `zernio-webhook` deployed with `--no-verify-jwt`). In Zernio, `comment.received`, `message.received`, `message.sent` must be ticked on the webhook or nothing arrives. Needs the comment + message permission from COMMENT-DM's sign-in. The lead's car: from the post, else from the buyer's words (`_shared/carFromText.js`), blank unless exactly one car fits. |
| Reply inside Drevo (OMNICHAT) | No screen of its own (owner: use the existing Chat and CRM). The lead is a normal row in `leads`; Salesman Premium's Chat tab lists it with the other chats (`SellerInbox.jsx` + `social/useSocialChats.js`), the lead drawer's usual Chat button opens it (`ChatSheet.jsx`; `useHasSocialChat` shows the button only when the lead has a `social_leads` row, so nothing changes on screen before the migration), and `ChatThread.jsx` draws it, with its messages from `social/useSocialThread.js` (thread id `social:<social_leads id>`). Read and send: `zernio-seller` actions `inbox_thread` / `inbox_send` (`zernio-seller/inbox.ts`; rules in `_shared/inboxReply.js`: 24 hours free, a typed reply to 7 days, one DM per comment). The browser sends only the `social_leads` id; the function checks the row, the switch and that the account is on the caller's own Zernio profile. Messages are read from Zernio on each open and never stored or logged. A later DM with no buying word from an existing lead: `zernio-webhook` -> `social_lead_followup()`. Released 23 Dec 2026: both migrations applied, `zernio-webhook` (`--no-verify-jwt`) and `zernio-seller` deployed. Left: the three inbox events ticked in Zernio and a test with a real Facebook and Instagram message. Network logo: `social/NetworkLogo.jsx` (list row, chat header, lead card, lead drawer). CHAT-INSTANT (23 Dec): a sent message is drawn at once (`outbox` in `useSocialThread.js`, sends run in order); the open chat looks at `social_leads.last_at` every 3 seconds and reads Zernio only when it moves (30 seconds backstop); the chat list refreshes every 10 seconds. CHAT-QUIET (23 Dec): the chat on screen raises no alert for its own messages: `chat/openChat.js` is told by `ChatThread.jsx` which chat is open; the Premium and Lite pop-ups ask it (`quietForOpenChat`), and `public/push-sw.js` asks the focused window before showing a phone alert (never skipped on Apple, which drops the permission for a silent push). Photos and voice notes (23 Dec): in an open DM the box has the photo button (same tray as Drevo chats) and a mic (`chat/voiceNote.jsx`, at most 1 minute, turned into WAV) -> `useSocialThread.sendFile` -> `zernio-seller` action `inbox_media` (type read from the first bytes, 4 MB cap, same owner check and reply window) -> Zernio `/media/presign` -> send `attachmentUrl`. Buyers' photos and voice notes show from Meta's short-lived links. The buttons appear only once the deployed `zernio-seller` answers `can_media`. Every voice message, Drevo or social, is drawn by `chat/VoicePlayer.jsx` (bars: `chat/voiceWave.js`, `npm run test:voicewave`). It reads the sound only for Drevo recordings and your own unsent one; Meta's links are not in `vercel.json` `connect-src`, so those draw stand-in bars and play through the audio element. `vercel.json` now allows the microphone on our own pages. SEEN-TICKS (25 Dec): `_shared/inboxReply.js` `shapeMessages` passes Zernio's `deliveryStatus` / `deliveredAt` / `readAt` of our own messages as `delivered_at` / `read_at` / `send_failed`; `ChatThread.jsx` draws clock, tick, two ticks, two blue ticks (`tickState` in `hooks/useChat.js`), no faded pending bubble. `useSocialThread.markRead` calls `zernio-seller` `inbox_read` (Zernio `POST /inbox/conversations/{id}/read` = Meta mark_seen) once per new buyer message while the chat is on screen, marks that lead's `social_lead` alerts read and fires `drevo:notifs-read` (SalesmanPremium clears them on screen). `social_lead` alerts are a chat card in the Assistant (`assistantRules.js`) and open the chat (`openNotif`). Migration `20270106a` (queued): every buyer message pings, 2-minute burst hold. |
| A seller's post failed (POST-ALERT) | One rules file, `_shared/postFailures.js`. Three ways in: a hand post (`zernio-seller/index.ts`), the queue run (`zernio-seller/sweep.ts`: the `seller_social_queue` row ends `failed`, error `partial:<networks>`, `platform_failed:<networks>`, `takedown_failed` or the publish error) and `zernio-webhook` on `post.failed` / `post.partial` (tick both on the Zernio webhook). Out: one `salesman_notifications` row `social_post_failed` (once per car per day, 3 a day), which pushes and opens Settings > Social media. Test `npm run test:postfail` |
| Apex ends (APEX-END) | Rule in `_shared/apexEnd.js` (7 days). `zernio-seller/ended.ts`: lapsed sellers may only read `status` and `disconnect`; daily cron `seller-social-cleanup` (migration `20270122a`) disconnects ended or deleted sellers. Screen: `components/autopost/ApexEnded.jsx`. Terms section 3A promises the same, change them together. Go live: migration + `zernio-seller` deploy + release. |
| Sold car's posts come down | `trg_seller_social_queue` queues `sold` -> `sweep.ts` -> `context.ts` `postsOfCar()` (every Facebook post of that car, any age) -> Zernio unpublish, 3 tries, then `takedown_failed` + alert. Facebook only: Zernio cannot remove Instagram or TikTok posts. Only for sellers with auto-post on and paid; a car sold, relisted and sold again is queued once only (unique key) |
| Did the auto DM go? (DM-LOG) | `components/autopost/DmLog.jsx` (inside `CommentDmCard.jsx`) -> `zernio-seller` action `dm_log` (`dmlog.ts`, shaping in `_shared/dmLog.js`) -> Zernio `GET /comment-automations` + `/{id}/logs`, only ids in the seller's own `seller_comment_automations` rows. Read on demand, nothing stored; the comment text is not sent to the browser. Test `npm run test:dmlog` |
| Post views and likes (POST-STATS) | No database. Flow: `components/pro/PostStatsCard.jsx` (Analytics > Listings, Seller Pro only) -> `zernio-seller` action `post_stats` (`zernio-seller/stats.ts`): the seller's own Zernio profile (from the login) + only posts carrying their tag (`context.ts` `allMine`) -> Zernio `GET /v1/analytics` -> matched in `_shared/postStats.js` (`NET_METRICS`: which numbers each network really reports: comments, shares, saves, reach, link clicks; anything else is dropped, not shown as 0). Needs the `analytics` scope on the account (`connectScopes()`); an older connection shows an "allow" button. Zernio includes analytics with each connected account and refreshes about every 90 minutes. The card stays hidden until the deployed `zernio-seller` sends `stats` in its status. Released 23 Dec 2026. Accounts connected before that sign in again once. Test `npm run test:poststats` |
| Numbers on listing cards (CARD-NUMBERS) | Own car: `get_salesman_analytics`. Car that is not the seller's: `utils/carTraffic.js` reads `analytics_events` rows carrying their page name (existing RLS). Posts: the same `zernio-seller` `post_stats` answer as Analytics (`hooks/usePostStats.js`, kept 10 minutes). Saves: `get_my_car_likes`. Drawn by `components/listing/CarTraffic.jsx` in both Listings tabs. Migration `20270120a` (a car with taps but no views keeps its taps) APPLIED 2026-12-31 ~17:45 MYT (owner: "Run all migrations now") |
| Seller Pro dashboard (PRO-DASH) | `SalesmanPremium.jsx` draws `salesmanPremium/ProDashboardTab.jsx` instead of `DashboardTab.jsx` when `zernio-seller` status says `allowed` (last answer kept in `localStorage` `sp_pro:<user id>`). Data: what the panel already loads, plus `get_seller_pro_traffic()` (own visits and taps per day and channel: events with the seller's page name, plus name-less events on their own cars (`20270119a_tap_and_visit_counts.sql`, APPLIED 2026-12-31 ~17:45 MYT (owner: "Run all migrations now"))). Released 23 Dec 2026 (migration `20270102a` applied). No edge function change. The same flag adds the `sp-pro` class (warm colours on every tab, `theme/proSkin.css`) and swaps in `components/pro/ProSidebar.jsx`. |
| Who is Premium, who is Lite, and what each may do | Section 7a below (the full gate list). One rule: DB `_salesman_is_premium(id)` = app `isPremiumSalesman` / `salesmanPlanState` (`src/utils/salesmanPlan.js`) |
| Listings search and filters (LIST-SEARCH) | `src/components/listing/ListingSearch.jsx` (field + Filters panel) and `src/utils/listingSearch.js` (the matching rules), used by both `ListingsTab.jsx` files (`salesmanLite/`, `salesmanPremium/`). Filters the cars the tab already holds: no query, no table. "Dealer cars only" = rows with `isDealerStock` (`hooks/useDealerStockCars.js`), offered to Premium brokers only. Test `npm run test:listingsearch` |
| Plans, listing caps, Premium ending | `plan_config` + triggers `enforce_listing_cap*`, job `sweep-premium-lapses`; app side `src/utils/plans.js`, `src/utils/planConfig.js` |
| Payments | `record_subscription_payment`, `void_subscription_payment` (console only) |
| Loan maths (monthly instalment) | `src/utils/financing.js` (one formula, used everywhere) |
| Settings > Public Profile: the six steps (PROFILE-STEPS) | `SalesmanPremium.jsx` (steps 1 to 3, `nav === "profile"`) + `components/premium/PageSiteCard.jsx` (steps 4 to 6). Shared heading, step list and "Next": `ProfileSteps.jsx`. Link picture: `LinkPicturePreview.jsx` (the real `/api/agent-card` image). Step 5 preview: `HandoverPreview.jsx`. Layout with no photo is saved in `page_site.heroStart` / `ringBrand` by PageSiteCard's `saveLayout`; with a photo, also on the hero link, which wins. The sample car is posted to the preview frame only (`PagePreviewFrame` `sample`, `PREVIEW_SAMPLE` in `SalesmanProfilePage.jsx`) |
| Seller page top (hero): which look, and what the Showroom shows | Look per page: `profiles.page_site` (`heroStart`, `style`) + the hero photo link (`hl=`), rules in `src/utils/pageSite.js` and `src/utils/heroFrame.js`; drawn by `src/pages/SalesmanProfilePage.jsx`. New Premium pages start on the Showroom (START-LOOK: `startSiteFor`, applied by `src/lib/startLook.js`; the `create-salesman` edge function keeps its OWN copy, change both). The cars in the Showroom and the Business card ring come from `useRingCars` (`src/components/agent/site/CarRing.jsx`): a cut-out when the car has one, else its first photo in a uniform 4:3 frame (PHOTO-FRAME, `box.full`), drawn by `ShowroomHero.jsx` / `CarRing` |
| Brand deal offers (rebate, gifts) | Stored in `profiles.page_site.promos`, rules in `src/utils/pageSite.js`; public read `get_deals()` through `src/hooks/useLiveOffers.js`; the "Rebat sehingga" + price after rebate line beside a list price is `src/utils/offerPrice.js` (seller page price list, car page, model page); the urgency line ("Unit terhad: baki N unit", "Tamat dalam N hari") is `src/utils/offerUrgency.js`, fed by the offer row's `tag` (five labels, `OFFER_TAGS`) and `units` + `ua` (gates `DB_OFFER_UNITS`, `DB_OFFER_TAGS`, both on; migrations `20261224b`, `20261224c`, applied). Before a rebate above RM10,000 is saved (offer sheet, same for all or per variant, and the daily brand deals pop-up), the seller sees "Semak semula jumlah rebat ini" with the amount, the official price and the price after rebate, and must press Sahkan (`src/components/offers/RebateConfirm.jsx`, rule in `src/utils/rebateCheck.js`, `npm run test:rebatecheck`; client-side only, the DB still accepts RM 1 to 100,000). A same-for-all rebate above RM10,000 on a model with 2+ priced variants also leads that step with "Tetapkan ikut varian" (REBATE-PER-VARIANT), and on the buyer side a same-for-all rebate above 30% of a variant's price shows no "Serendah" price (`netAfter` in `src/utils/offerPrice.js`, also used by `src/pages/deals/DealsPage.jsx`). Details: `docs/FEATURES.md` (OFFERS-1, VARIANT-REBATES, OFFER-PRICE, OFFER-UNITS, REBATE-CONFIRM, REBATE-PER-VARIANT) |
| Festive looks and finding offers (FESTIVE) | Switch: the two tick boxes in console > Marketplace > Settings (`components/platform/FestiveTicksCard.jsx`), saved in `marketplace_settings.home_hero.festive`; rule and last days in `src/config/seasons.js`, read by `hooks/useSeason.js`. Drawings, words and screens: `src/components/season/`. Used by `MarketplacePage.jsx` (home hero), `pages/deals/DealsPage.jsx` (/deals and the brand/model banners) and `MarketplaceHeader.jsx` (link name). Filters shared with the everyday page: `pages/deals/dealFilters.js` |
| Offer precaution line (OFFER-NOTE) | Words and which ended offers stay public: `src/utils/offerNote.js` (`GRACE_UNTIL`, `GRACE_LAST_DAY`). Drawn by `src/components/offers/OfferNote.jsx`. The same date rule is inside `get_deals()` (`20270121a_offers_grace.sql`): change both together. Released 1 Jan 2027 WITHOUT that migration: until it runs (00:00-09:00 MYT, owner's yes), `/deals`, car and model pages drop ended year-end offers. Visitor pages use `publicPromos` / `findPublicOffer` (`utils/pageSite.js`); the seller dashboard keeps `activePromos` / `findOffer`. Test `node tests/offerNote.test.mjs` |
| Which brands a new-car seller sells, and which model pages list them | `profiles.new_car_brands` (up to 4) with `new_car_brand` = the main brand, the first of the list (DB trigger `trg_profile_brands_sync`). The model page list is DB `get_new_model_advisors` (every seller of that brand; their card for the model is optional). Sellers set brands at signup (`src/pages/SalesmanOnboarding.jsx` via `src/utils/sellsHow.js`), in Settings > New cars (`src/components/newcar/MyNewModels.jsx`) and in Add car > New (`CarKindChooser.jsx`); all read the list through `src/hooks/useSellerBrands.js`, which falls back to the main brand when the column is missing. Migration `20261227a` (MULTI-BRAND, applied 22 Dec 2026). Test `npm run test:sellerbrands` |
| Model year on new-car cards ("Tahun model") | `src/components/newcar/ModelYearPick.jsx` inside `NewCarForm.jsx`: this year or last year, saved to `car_listings.year`. Trigger `new_car_card_fill` keeps a set year; price, variants and specs still come from `new_car_models` (no year column there). One card per model per seller (`car_listings_one_card_per_model`), so a seller picks one year per model. Not built yet: both years side by side (index + offers per year) and older-version specs in the price list |
| Car profit and costs | `src/utils/carPnl.js`, `src/hooks/useCarMoney.js`, `stock_units`, `car_costs` |
| Who may see what | RLS policies in the database; `getDealerIdFromProfile` in `src/hooks/useProfile.js` must match DB `get_my_dealer_id()` |
| Dealer subdomains | `src/hooks/useTenant.js`, `src/config/site.js` (the only place the domain is written) |
| Notifications and push | Insert into `dealer_notifications` / `salesman_notifications`; the trigger calls edge function `send-push` |
| Getting a seller onto push and the home-screen app | Browser side: `src/hooks/usePushNotifications.js` (asks, saves the device through DB `push_register_device`), `public/push-sw.js` (pulled into the generated `sw.js` by `vite.config.js`). Asking: the last sign-up screen `src/components/onboarding/LeadAlertsStep.jsx` (required, one red button, no skip), the same screen over the dashboard for a NEW seller with no device (`src/components/onboarding/SellerAlertsGate.jsx` in `App.jsx`; who: `src/utils/alertsGate.js`, `GATE_FROM`), the dashboard strip `src/components/chat/PushPromptStrip.jsx`, the install card `src/components/InstallPrompt.jsx` + `InstallPromptCard.jsx` (rules in `src/utils/installPrompt.js`). Which app's own browser a page is inside (Threads, Instagram, TikTok...) is ONE list, `src/utils/inAppBrowser.js`; Google sign-in uses its narrower list. iPhone needs the home-screen app before push (Safari, or Chrome from iOS 16.4). Who has them: `push_subscriptions`, `app_home_screen`; what each seller did on the alerts screen: `profiles.starter_tasks.news_log.lead_alerts` (`src/utils/leadAlertsLog.js`, Console > Marketplace > Pop-ups > Lead alerts) |
| Marketplace filters | `src/config/marketplaceConfig.js` (one copy of every filter rule) |
| Min/Max and From/To pickers (RANGE-PICK) | The high end opens by itself after a pick on the low end. Tabbed popup: `components/listing/showroom/FilterChips.jsx` (`Range`, rules in `utils/rangePick.js`, test `npm run test:rangepick`). Two separate dropdowns: give the first `thenOpen={ref of the second}` (`components/popups/Select.jsx`), as in the advanced search, `FiltersPanel` (year) and Find me (year) |
| Marketplace home sizing (hero, brand cards, quick filters) | `src/components/marketplace/home.css`: under 600px is the proportional phone mockup (`--u`), from 600px is one fluid layout. Hero car box is cropped to the car inside the photo (four numbers on `.hh-car`; re-measure for a new photo; the photo is `HERO_CAR` in `MarketplacePage.jsx`, currently `public/home/seal-hero.webp`). Brand card wrap is in `BrandFeature.jsx` (`.bf2--home`, `/deals` keeps its swipe row). Home card cars are cropped to their outline by `FittedCar` (uses `utils/seeThrough.js`), so a new photo needs no margin tuning |
| Text a seller sees | `src/i18n/locales/ms.json` and `en.json` (Malay first) |
| Find me a car (buyer requests) | DB `find_me_posts` + functions `create_find_me_post` (the form; `max_budget` holds the cash budget, or the OTR budget beside `max_monthly` for a loan buyer), `find_me_my_matches`, `find_me_my_threads`, `chat_thread_pin`; app `src/pages/FindMePage.jsx`, `src/components/findme/` (the active icon is `FindMeActive.jsx`). FINDME-ALERTS: posting first opens `src/components/findme/BuyerAlertsGate.jsx` (turn on notifications, unblock steps, iPhone Home Screen steps, or a WhatsApp number instead); the number is `find_me_posts.alert_whatsapp`, shown only to the buyer and sellers who answered (migration `20270107a`, QUEUED). On Premium the request list is the first section of the Assistant (row below); on Lite it is a dashboard card. Details: `docs/FEATURES.md` (FINDME rows) |
| Which social networks Apex is sold with, and what it does on each | What a seller can connect: `PLATFORMS` in `supabase/functions/zernio-seller/publish.ts` (same list as `SOCIAL_PLATFORMS` in `components/autopost/sellerZernioApi.js`). What the public page says: `short.apex.post.nets` in `config/salesmanLandingCopy.js`, drawn by `components/salesmanLanding/apex/ApexSections.jsx` and written for crawlers by `api/og.js`. Change a feature, change the words |
| Link preview pictures (what WhatsApp / Facebook show for a shared link) | One list `src/config/ogImages.js`; WhatsApp reads the crawler page `api/og.js` (vercel.json sends bots there), not the app. Fixed pictures in `public/og-*.jpg`, built by `tools/og/compose.mjs` from saved screens in `tools/og/shots/`. Seller pages, dealer sites and car pages make their own (`api/card.js`). A changed picture needs a NEW filename (previews are cached per address) |
| Who gets the crawler page instead of the app | One list `src/config/crawlers.js`, used by `middleware.js` (home page) and `api/og.js`. `vercel.json` keeps its own copy for the other pages; a name added there must be added here too, or that visitor loops (`npm run test:crawlers` checks it) |
| Seller panels | `src/pages/SalesmanLite.jsx`, `src/pages/SalesmanPremium.jsx` (+ `src/pages/salesmanPremium/`, `src/components/premium/`, `src/components/salesman/`) |
| Linked salesman under a dealer (old) | `src/pages/Salesmanpanel.jsx`, being replaced by Premium linked mode (`src/components/linked/`) |
| Dealer dashboard | `src/pages/DashboardPage.jsx` and `src/pages/dashboard/` |
| Listing form | `src/components/CarForm.jsx` |
| Platform console | `src/pages/AdminPage.jsx` + `src/components/platform/` |
| Checking a new seller (Superadmin review queue: New sellers, ID checks) | `src/components/platform/UserApprovalsTab.jsx` (the card, Approve/Reject, ID photos deleted on decision) + `src/components/platform/SellerReviewDetails.jsx` (REVIEW-DETAILS: four groups under an opened card, Who they are, Where they sell, Activity, Plan and payments; empty fields read "Not given"). Reads `get_pending_approvals()`, `profiles` (superadmin read), `get_account_activity()`, `subscription_payments` and `get_seller_review_extra()` (migration `20261226b`: sign-in method, last sign-in, times gone live, showroom name). The showroom name is asked (optional) on salesman signup step 2 and kept private in `profiles.showroom_name`; the public name stays `profiles.dealership` (= page name, PUBLIC-NAME-1) |
| Articles: text, sources, what crawlers and AI search read | Each article is one file in `src/pages/articles/` (its words, FAQ and JSON-LD). `tools/generate-article-pages.mjs` renders them to plain HTML in `src/config/articlePages.generated.js`, which `api/og.js` serves to crawlers (run `npm run articles:build` after an edit; `npm test` fails if it is stale). Every imported component renders as NOTHING for crawlers unless the generator has a stand-in of the same name. Official source links at the end of an article: `src/components/articles/ArticleSources.jsx`, fed by a `const SOURCES` list kept inside each article file (stand-in `KIT_STANDINS.ArticleSources`). Articles open with a "Jawapan ringkas:" line so AI search can lift the answer (SEO-SOURCES, 2026-12-22) |
| Marketplace numbers (visits per page, sources, share links, sellers reached, fix list) | Console > Marketplace > Overview: `src/components/platform/marketplace/` (start at `MarketplaceOverview.jsx`). Counting is in ONE database function, `get_marketplace_overview()` (migration `20261225a`); which page a path belongs to is `_mkt_page_group()` there plus `labels.js`. Events come in through `src/utils/analytics.js` -> `api/track.js` -> `analytics_events`; a post's share tag is `?c=` (`src/utils/refTracking.js`, rule in `src/utils/shareTag.js`) |
| Pictures for sellers' social posts (original look, 5 white designs, the app's posters) | `api/_cards/post.js` (one public URL, `?d=` picks the design) -> `api/_cards/designs.js` (white designs) or `api/_cards/poster.js` (runs `src/components/poster/renderCarPoster.js` on the server). That poster code is shared by the app and the server: keep its imports with `.js` endings, add no browser-only call at load time, and run `npm run test:postdesign` after any change |
| Who is named on those pictures and on dealer-stock posters ("seller • dealership") | `src/utils/signLine.js` makes the line. Server: `post.js` `signerOf` = broker (`?s=`, set by `_shared/zernio.ts` `postPhotoUrl` for covers and designs) or the car's own seller, plus the dealer account that owns the car (`get_dealer_profile_by_id`), else the dealership on the seller's profile. App: `LoanPosterSheet.jsx` and `MotionPosterSheet.jsx` for `isDealerStock` cars. A change in `zernio.ts` needs `zernio-seller` redeployed |

Feature by feature, with the files and the one rule that bites: `docs/FEATURES.md`.

### Usage counting (USAGE-PAGE, 2027-01-01): Console > Usage

```
public page or tagged button -> src/hooks/useUsageRecorder.js -> /api/track -> analytics_events
dashboard tab or button      -> src/hooks/useUsageRecorder.js -> record_usage() -> usage_daily
Console > Usage              -> src/components/platform/usage/UsagePage.jsx -> get_usage_metrics()
```

- Count a new button: add `data-usage="name"` to it, and the name in `usage/pages.js`.
- New public route: a line in `usage/pages.js` AND in the SQL function `_usage_page()` (migration `20270123a`).
- Sellers and dealers are counted only if they said yes to usage counting. The database checks that.

### Dealer sign-up (DEALER-SIGNUP, 2026-12-23)

`src/pages/DealerOnboarding.jsx`, white theme. What each step talks to:

```
Terms          -> nothing saved (flag in the tab, and on the account at sign-up)
Account        -> Supabase auth sign-up -> "Check your email" -> link -> /auth/callback -> back here
                  (no session until the email is confirmed, so nothing can be saved before that)
Identity       -> profiles (name) + rpc set_my_ic (keeps last 4 and a one-way code only)
Phone          -> rpc become_dealer (the only way an account becomes a dealer)
Business, Location, Subdomain -> kept in the page
Send           -> profiles (everything) -> "Application sent" -> /dashboard
```

Approval is by hand: platform console -> `decide_user_approval`. To reach the owner, the "Stuck?" link,
"Application sent", the dashboard trial bar and `DealerPendingApproval.jsx` all open the support WhatsApp
(`waLink` in `src/utils/plans.js`, number in `src/utils/planConfig.js`).

## 7a. Lite vs Premium: every gate (LITE-TASTE, 2026-12-21)

**Read this before touching plans.** `profiles.plan` is what a salesman CHOSE, not what they HAVE. When a trial or paid
month ends nothing rewrites the row: it keeps `plan = 'salesman_full'` and only `plan_expires_at` is in the past. That
seller is **Lite**. Premium = `plan = 'salesman_full'` AND (`dealer_id` set OR `plan_expires_at` ahead OR
`payment_status = 'received'`). The rule lives in ONE DB function, `_salesman_is_premium(id)` (definer-only;
`is_salesman_premium()` is the same for the caller, used by RLS), and ONE app function, `isPremiumSalesman(profile)`
(`salesmanPlanState(profile)` also says why: dealer / paid / comped / ended / lite; test `npm run test:plan`).
Rows are never rewritten on lapse; `sweep_premium_lapses()` only locks cars over the Lite cap. Dealers, owners and
dealer-linked salesmen are not on these plans.

| Feature | Lite | Premium | Enforced where |
|---|---|---|---|
| Which panel opens | `/salesman-lite` | `/salesman-premium` | `useRoleRedirect.js`, `SalesmanPremium.jsx` sends a non-Premium back to Lite |
| Live cars (listing cap) | 10 | 30 | `plan_config.listing_cap`; triggers `enforce_listing_cap`, `enforce_listing_cap_on_publish` (an expired `salesman_full` gets the Lite cap); app mirror `src/utils/listingCap.js` |
| Cars over the cap when Premium ends | locked (`plan_locked_at`), shown blacked out | unlocked again on renew | `sweep_premium_lapses()` (daily), `apply_my_premium_lapse()` (on Lite load), trigger `trg_zz_unlock_plan_cars` |
| Seller page | basic | full (banner, bio, colours, about me, pins, hero, handover photos) | `salesman_has_full_page(id)` inside `get_salesman_by_slug/_by_id`, `get_agent_*`, `set_my_page_site` |
| Live presentation | basic presenter (one car, monthly, rebate, insurance); **one Live a calendar month (Malaysia time) can open the Budget tab with its Viewer view for that whole Live** (LITE-FULL-LIVE). The seller is asked on their own page before the Live opens ("Guna Live penuh" / "Live biasa"); only a Live they said yes to counts, and only once it has run 5 minutes (under 5 minutes it stays unused). While it is on: a toast at the start and a line in Adjust. Docs, totals, salary guide, car list, offer and colours stay Premium. The seller reads what is left under the WhatsApp button on their own page and on the Live report, never on the stage | full (Budget + Viewer, Docs, car list, offer, colours) | `LivePresenter basic` from `SalesmanProfilePage.jsx` (`profile.page_basic`); `set_live_listing` has no plan check. Full Live: the question is `goLive` / FullLiveAsk in `SalesmanProfilePage.jsx` (`my_plan_allowances().full_live_offer`); a yes reaches the presenter as `fullLiveChosen`, which calls `claim_full_live()` to mark the running Live (`live_sessions.full_live`, `20261227d`); `full_live_now` reopens a rejoin full; read by `src/utils/liteFullLive.js`; `liteFull` / `budgetOk` in `LivePresenter.jsx` (app-side only: Budget is maths on the seller's screen) |
| Save a Live viewer as a lead | only through a Live quote: once a Lite seller makes a quote on Live, that viewer is saved to Leads with the car and figures (LITE-QUOTE-LEAD, owner 2026-12-22: "it should save to leads once it's made"); no Save lead button (owner 2026-12-20: Premium only) | yes, Save lead button | `canSaveLead` in `LivePresenter.jsx`; both go through `saveViewerLead` there (plain `leads` insert, no DB change); Lite's call is `onSaveLead` in `LiteLiveQuote.jsx` |
| Quotes (Live Quote, Quote tab, chat quote card) | **3 a calendar month (Malaysia time)**, from the lead drawer ("Sebut harga"), the chat + sheet and a Receipt button always on the Lite Live presenter's bottom bar (`LiteLiveQuote.jsx`); a one-time hint after 5 minutes of Live and a card on the Live report after a Live of 5+ minutes (`LITE_QUOTE_HINT_MS`); a one-time "Baharu untuk Lite" dashboard card (`LiteTasteCard.jsx`) | no monthly limit (200 a day guard) | `_quote_gate()` inside `create_quote` / `create_quote_custom` (error `lite_quote_limit`); number in `lite_quote_monthly_limit()`; what is left: `my_plan_allowances()` |
| Find me: answer a buyer's request | after a **60 minute Premium head start** on each new request | at once | `find_me_reply` (error `premium_first`); number in `find_me_premium_head_start()`. Alerts still go to every active seller. Dealers / owners not affected |
| Lead list, stages, chat, WhatsApp, bookings, lead alerts | yes | yes | never gate a buyer's way to reach a Lite seller |
| Reminders + call log, loan check link, "WhatsApp all", Performance, commission + goal, add-ons catalogue | locked rows that open Settings > Premium | yes | `SalesmanLite.jsx` (`PremiumRow`, `renderPremiumPanel`, `goPremium`) |
| Telegram booking reminders | no | yes | trigger `trg_zz_lite_no_booking_reminder` |
| AI captions / follow-ups / WhatsApp replies | no | yes | RLS insert policies on `ai_caption_logs`, `ai_followup_suggestions`, `ai_wa_reply_logs` (`is_salesman_premium()`); `salesman_ai_quota_ok` |
| Studio backdrops behind a cut-out | no | yes | see CLAUDE.md BACKDROP-1 |
| Loan posters | monthly quota | more | `loan_poster_quota()`, `claim_loan_poster()` (both use `salesman_has_full_page`) |
| Brokers (sell a dealer's stock) | no | yes | `_broker_ok()` |

The allowance numbers live in the database only (`lite_quote_monthly_limit()`, `find_me_premium_head_start()`, and for the full Live `lite_full_live_monthly_limit()` = 1 and `lite_full_live_grace()` = 5 minutes, migrations `20261227b_lite_full_live.sql` (applied 22 Dec 2026) and `20261227d_lite_full_live_ask.sql` (the ask, applied 22 Dec 2026)); the app
reads them through `my_plan_allowances()` (`src/hooks/usePlanAllowances.js`). To change one, change that function. Screens:
`src/components/premium/LiteAllowanceNote.jsx` (the "N of 3 left" line), `src/pages/salesmanLite/LiteQuoteSheet.jsx` (the
Quote tab in a sheet), the Live report card in `LivePresenter.jsx` (`LITE_QUOTE_INTRO_MS`), the Live quote button + 5 minute hint in `src/components/live/LiteLiveQuote.jsx` (`LITE_QUOTE_HINT_MS`, device key `xd_live_quote_hint_seen`), the one-time dashboard card `src/pages/salesmanLite/LiteTasteCard.jsx` (`profiles.starter_tasks.lite_taste_seen`), the "Premium sellers answer
first" sheet in `src/pages/FindMePage.jsx`. Migration `20261226a_lite_allowances.sql` (applied 21 Dec 2026). Without it the app would show
nothing new (the allowance read returns nothing, so every new Lite surface hides itself).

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

## Queued: Apex seller page (2 Jan 2027)

`supabase/migrations/20270126a_apex_page_flag.sql` adds `get_agent_apex(slug)` (true or false only). Run it after midnight
MYT, then set `DB_APEX_PAGE = true` in `src/utils/apexPage.js`. Until then only the signed-in seller sees the Apex page.
