# Feature index, 22-29 Nov 2026

What shipped (or is queued) in the last week and had no home in CLAUDE.md or ARCHITECTURE.md. Written from the code and the
live database on 2026-11-29. Each entry: what it is, where the code lives, the one rule that bites. The long reasoning stays in
`TODO.md` (search the key). This file is an index, not a second copy: when a feature changes, change its entry here too.

Status words: PROD = released, STAGING = on the staging branch only, QUEUED = migration file in `supabase/migrations/` not yet applied.
Applied state of migrations is NOT in git: check the live DB (`to_regclass`, `pg_proc`), never trust a filename.

## Seller side

| Key | What | Code | Rule that bites |
|---|---|---|---|
| FORM-ERR-1 | Add car forms say what is wrong, on the field, and slide there (owner, 2026-12-02): reasons under each field, Save never a dead button, plain-words save errors, no duplicate car on retry, seller contact + loan now saved, drafts wiped on sign-out | `src/utils/formFocus.js` (`scrollToField`, `friendlySaveError`, `clearFormDrafts`, `npm run test:formfocus`), `CarForm.jsx` (`fieldProblems`, `flagProblems`, `FieldErrorCtx`), `AddCarForm.jsx` (`problemsFor`), `carform/QuickSteps.jsx` | A field opts in with `data-field="<key>"`; ONE problem list feeds toast, inline text and scroll, so add a new required field to `fieldProblems` / `problemsFor`, never a separate check. New wording goes in en + ms (`formErrors.*`, `qst.needAnswer`). AddCarForm's seller contact + loan balance ride in `stock_units.notes` (no column), never in the device draft |
| ASSIST-1 | Premium "Assistant" feed beside the bell: bookings to confirm, unread buyers, silent car, morning brief | `src/components/assistant/` (`AssistantFeed.jsx`, `assistantRules.js`, `assistantCopy.js`), `npm run test:assistant` | Writes nothing but a booking's Confirm. Keep / Snooze are device-only (`xd_assistant_<uid>`). STAGING |
| SURVEY-1 | Owner fires a survey pop-up to sole salesmen (Lite / Premium), named or anonymous, answers by plan | `src/components/survey/SurveyHost.jsx`, console `platform/SellerSurveysTab.jsx`, rules `src/utils/sellerSurvey.js`, `npm run test:sellersurvey`, migration `20261129c` | Anonymous answer rows store NO user id. Tables have RLS and no policy: functions only. QUEUED (not on the live DB) |
| USAGE-1 | One-time "may we count which features you use?" pop-up, console Feature use tab | `src/components/usage/`, `platform/FeatureUseTab.jsx`, `get_feature_usage()` | Counts only, never a name, only sellers who said yes |
| MOTION-CSS | Buyer pages animate with CSS, not framer-motion | `src/index.css` (`.mo-pop`, `.mo-rise`, `.mo-fab`, `.mo-expand`); `FinancingCalculator`, `AmortizationSchedule`, `StickyWhatsAppButton`, `CalculatorInfoSection`, `CalculatorPage` | Never import `framer-motion` into anything a buyer page loads (car page, showroom, storefront, calculator): it is ~42 KB gz on every visit. Seller landing pages (`/for-salesmen`, Sensus) still use it |
| TOUR-RING | Every tour / intro / coach ring follows its button | `src/hooks/useTrackedRect.js` (Premium + Lite tours, `ShareTour`, `MotionPosterGuide`) | A ring's position comes ONLY from `useTrackedRect(selector)`: read every frame, shown after the button holds still 3 frames (never mid-slide), hidden when the button is off screen. No position transition on a ring, no interval or scroll-listener measuring |
| NEWS-1 / NEWS-2 | Once-per-account pop-ups: "Premium has a new look" (beta) and the Moving poster walkthrough | `src/components/news/` (`PremiumLookNews`, `MotionPosterNews`, `MotionPosterGuide`) | Seen flags live in `profiles.starter_tasks` (`news_premium_look_1`...). Never both in one visit. Seen = on screen 1.5s OR closed, however fast, plus a device copy (`newsSeen.js`); a new news pop-up uses that file. `?news=1` / `?news=poster` force them |
| Intros | Tour and per-tab intros pause under pop-ups, wait for a clear screen, end when the side menu opens | `SalesmanPremium.jsx`, `SalesmanLite.jsx` (see CLAUDE.md "Product tour") | A new pop-up must set the page scroll lock so intros wait for it |
| PAGE-DARK | Premium page Light / Dark switch (seller's choice), accent kept | `src/utils/pageSite.js` (`PAGE_MODES`), `PageLook.jsx` | Light is the default and is not written to `page_site` |
| Page colour | One free colour, shades + text colour worked out | `src/utils/pageAccent.js`, `npm run test:pageaccent` | Never write `#fff` on `--ink` |
| POSTER-6 | Car poster styles Showroom / Story / Card beside Kiraan | `components/poster/renderCarPoster.js`, `utils/posterStyles.js`, `LoanPosterSheet.jsx`, `npm run test:posterstyles` | Lite gets Kiraan + Showroom Carbon only (`LITE_STYLES`, a look gate on the client). Preview and download share one draw function |
| Moving poster | Saves a normal MP4 so WhatsApp reads the real length | `components/poster/MotionPosterSheet.jsx` | Premium; Lite sees the trial offer |
| COSTS-1 | One cost list per car (Owner tab), Stock tab Costs pop-up, Bills to pay, feeds every profit screen | `src/lib/carCosts.js`, `useCarCosts.js`, `utils/carCosts.js`, `npm run test:carcosts` | A dealer's cost lives on `car_costs` / `stock_units`, never `car_listings`. Table exists on the live DB |
| DMS-ID-1 | One live car per chassis per dealer | `utils/chassisDup.js`, `chassisCodes.js`, `chassisDecode.js`, `npm run test:chassisdup` | Enforced by a DB unique index; the client check is only the friendly message |
| Signup | Sole-seller signup is a light 5-step wizard, page username IS the public name, optional photo, Malay greeting, plan picker (Lite + Premium first, dealers behind a link) | `src/pages/SalesmanOnboarding.jsx`, `components/pricing/` | `dealership` now saves the username. Legal text uses `LegalContent light` on this wizard (dealer signup stays dark) |
| Seller Pro | "Coming soon" interest card on /plans only, RM200 placeholder, WhatsApp CTA | `src/utils/plans.js` (`withPro`), `PLAN_CONFIG.salesman_full.proPrice` | Never turn the button into "Buy" before the feature works (CPA 1999 s.10) |
| Car band / business card | Premium page top: big front car on a ring, price + Explore, seller card dark | `components/agent/site/` | Sizes are the owner's marked edges; check phone AND desktop |
| LANG-1 | Every Lite + Premium screen in English and Malay | `src/i18n/` (`config.js`, `locales/en.json`, `locales/ms.json`) | A new string goes in BOTH files. en is the fallback and ships in the entry bundle, ms is its own chunk. Still English only: the public seller page `components/agent/*`, plan feature lines, buyer chat, legal text (on purpose), Live presenter (own switch, `liveCopy.js`) |

## Public site and marketing

| Key | What | Code | Rule that bites |
|---|---|---|---|
| PAGE-VIDEO | /for-salesmen "scroll through a real Premium page" video | `components/salesmanLanding/PageVideo.jsx`, `public/for-salesmen/premium-page-scroll-v2.mp4`, `tools/page-video/record.cjs` | Recorded from live data of one seller (desktop, Perodua only); sample blocks are stamped EXAMPLE |
| PRICE-HIDE | Dealer hides a car's price; cards say "Enquire" in the price red; the car page shows a red "Contact for enquiries" button that opens the Contact sheet (`openContactSheet`, BuyerChat.jsx) | `utils/hiddenPrice.js`, CarForm switch, migration `20261203a` (APPLIED 2026-12-02) | The VIEW hides it, not the screen: never read `car_listings.selling_price` on a public surface. Every live car has a price, so "no price" on a public page = hidden. The switch (dealer side only) sends `hide_price` only when ticked or already on the car, so it is safe before the migration |
| Plan cards | Four seller plan cards rewritten, outcome first | `src/utils/plans.js`, `components/pricing/PricingCards.jsx` | Every line must be supportable (CPA 1999 s.10) |
| I18N-1 | Marketplace in Malay first, English second: BM|EN toggle in the header (choice saved on the device and on the account), car page + its crawler render, header, footer, sub-nav, cards. Not yet: listing pages, hubs, auth, articles | `src/i18n/` (`langPrefs.js`, `config.js`), `components/LanguageToggle.jsx`, `hooks/useLanguageAccountSync.js`, `config/carSeoCopy.js`, `api/og.js`, keys `cdp.*` `shell.*` `card.*`, `tools/i18n-check.mjs` | Default is Malay; the browser language is ignored. A new buyer-facing string goes into BOTH locale files; check it with `node tools/i18n-check.mjs`. Full plan and what is left: `docs/I18N_HANDOVER.md` |
| I18N-2 | Listing pages in Malay first, English second: marketplace home, `/showroom` + filters, advanced search, saved cars, price alerts, hero rows, dealer-site hero. Long-text rule (Malay is 20-40% longer): columns `minmax(0,1fr)`, text wraps or clamps, never `nowrap` without an ellipsis | `src/pages/MarketplacePage.jsx`, `CarListingPage.jsx`, `src/components/listing/FiltersPanel.jsx`, `src/utils/valLabel.js`, `docs/I18N_HANDOVER.md` | New keys `lst.*` `mkt.*` `adv.*` `srch.*` `sv.*` `pa.*` `hero.*` in BOTH locale files; stored values (fuel, gearbox, colour, body) go through `valLabel`. Crawler render of `/` and `/showroom` is still English (SEO step) |
| I18N-3 | Buyer tools in Malay first, English second: Compare, Find me (+ error messages, post titles), financing calculator, "Can I afford this?", booking calendar, contact gate, report a listing | `src/pages/ComparePage.jsx`, `FindMePage.jsx`, `src/utils/findMe.js`, `src/components/FinancingCalculator.jsx`, `ContactGate.jsx`, `BookingCalendar.jsx`, `ReportListingButton.jsx`, `AffordabilityCheck.jsx` | Keys `cmp.* fm.* fc.* afc.* bk.* cg.* rp.*` in BOTH locale files. RPC error codes stay English (matched against the server); only the text shown is translated. Poster image text is still English |
| I18N-4 | Deal sheet (`/deal/:token`) and buyer loan-status page (`/loan/:token`) in Malay first, English second; dates follow the language; long names wrap instead of clipping | `src/pages/DealPage.jsx`, `src/pages/LoanSharePage.jsx` | Keys `dl.*` `ls.*` in BOTH locale files. Bank names, decline reasons, the dealer's own disclaimer and service labels are the seller's text and are not translated. The `DOC_SETS` keys stay English (they match the DB) |

## Console and operations

| Key | What | Code | Rule that bites |
|---|---|---|---|
| OPS-DAILY | Daily check-up to Telegram + phone | `ops_daily_checkup()` + cron 23:30 UTC (function exists on the live DB) | Cron minutes stay on :00/:15/:30/:45 (IO-5) |
| Accounts | "Set up by me" tag, "last active" counts sign-ins and Live (migrations `20261129a`, `20261129b`) | `platform/AccountsTab.jsx` | |
| SEC-3 / SEC-12 | Car documents moved out of the public bucket; purchase tracker matches only a verified sign-in | `get_public_doc_leftovers()`, `20261126a`, `20261126b` | Owner still presses "Move to private storage" in /platform Safety > Posture (TODO SECURITY-NOW item 1) |
| Tripwires | Decoy objects that alarm on a touch | TODO.md SECURITY-NOW item 3 | This repo is PUBLIC: never name them outside TODO's own wording |
| TRACK-REAL | Traffic counts people, not machines, and says honestly where each visit came from; "organic by seller" report | Source read once at boot (`src/main.jsx` -> `captureRef`); sources `src/utils/detectChannel.js` (`ORGANIC_CHANNELS` = google, search, ai); bot drop + coarse device in `api/track.js` via `lib/visitorClass.js`; 3s repeat guard in `src/utils/analytics.js`; `visitSource()` on store_visit; report `platform_traffic_by_seller()` shown in Console > Marketplace > **Traffic** (`platform/TrafficTab.jsx`: engaged organic / bounced / machines, per seller), migration `20261203b` (also adds `engaged` + `machine` to the event CHECK); `engaged` = 10s visible (`startEngagementWatch`, analytics.js), machines leave one bare row per page (`machineRow`, visitorClass.js); `npm run test:analytics` | Never store the full User-Agent, the IP or a fingerprint: only `metadata.dev` (m/t/d). A bounce is a PERSON, never labelled AI or machine. `store_visit` "organic" now means search/AI only; no signal = "unknown". STAGING; migration QUEUED |
| Dependabot | `i18next` 24 -> 26.7.2 fixed one advisory; the rest are listed in TODO | `package.json` | Review in the next dependency pass |

## Edge functions and API

- `supabase/functions/` has 19 folders. `send-signup-reminder` was missing from CLAUDE.md's function list (added there 2026-11-29).
  Deployed vs repo drift: still run `get_edge_function` before editing any.
- `api/` holds exactly 15 files, the Vercel function ceiling. Never add one (CLAUDE.md "Deployment pipeline"): add a `kind` to `api/card.js`.

## Migration files in the repo (22-29 Nov), live state checked 2026-11-29

Exists on the live DB: `car_costs` (20261127b), `agent_handover_photos` (20261126a), `ops_daily_checkup()` (20261128b), `set_my_car_order`
(20261123a), `get_agent_about`, `get_public_doc_leftovers()` (20261126a), `car_variants` (20261122a), `page_site` column (20261125b), a chassis index (20261127a).
NOT on the live DB: `seller_surveys` (20261129c). Not checked one by one: the rest (`20261122b`, `20261124a-c`, `20261125a`, `20261126b`,
`20261128a`, `20261128b_public_seller_name`, `20261129a`, `20261129b`). Check each before calling it live or queued; the repo cannot tell you.
