# Bilingual (BM + EN) rollout: handover

Started 2026-12-02. Rule from the owner: **Malay first, then English**, for every page, article and SEO tag.
Read this first in a new i18n session. Update the status table when you finish a piece.

## How the system works now

- **Library:** i18next + react-i18next. Strings live in `src/i18n/locales/en.json` and `ms.json`. `en` is bundled; `ms` loads as its own chunk.
- **Default language is Malay.** `src/i18n/langPrefs.js` holds the visitor's *explicit* choice (localStorage `drevo_lang` + a 1-year cookie, shared with `*.drevo.my`). With no choice, everyone gets Malay; the browser language is ignored. `?lng=en` shows English for that visit only and is not saved.
- **Toggle:** `src/components/LanguageToggle.jsx` (BM | EN), in `MarketplaceHeader` (desktop right, mobile sheet). Any `i18n.changeLanguage()` call that changes the language is saved as the choice (wrapper in `src/i18n/config.js`).
- **Account:** `src/hooks/useLanguageAccountSync.js` (mounted in `App.jsx`) copies the choice to Supabase `user_metadata.lang` and applies it on a device with no choice. Display preference only; never trust it for access.
- **`<html lang>`** follows the language (`index.html` starts as `ms`).
- **SEO copy shared by page and crawler:** `src/config/carSeoCopy.js` (used by `CarDetailPage` Helmet and `api/og.js buildCarHtml`). `CAR_SEO_DEFAULT_LANG = "ms"` makes crawlers get a Malay page with an English block under it. Set it to `"en"` to put English back in one line.

## Conventions (follow these)

1. **Namespaces** (new keys; do not reuse the old, unused `carDetail.*` block): `cdp.*` car detail page, `shell.*` header/footer/sub-nav, `card.*` car cards. New area = new short namespace.
2. **In components:** `const { t } = useTranslation();` then `t('ns.key')`. Hook placement: before any early `return`.
3. **Outside components** (module-level helpers, label constants): `import i18n from "../i18n/config"` and `i18n.t('ns.key')` *called at render time*. For constants built at import time, use a getter: `{ get label() { return i18n.t('ns.key'); } }`.
4. **Plurals:** `key_one` / `key_other` in EN, only `key_other` in BM; call with `{ count }`.
5. **Do NOT translate:** strings the code compares against server replies (e.g. `"Invalid phone number"`), DB enum values used for filtering (state names, condition keys), URLs, class names, JSON-LD keys. Translate only what the buyer reads.
6. **Stored values shown to buyers** (colour, fuel, body, gearbox) go through `valLabel()` in `CarDetailPage.jsx` (`cdp.val.*`); free text passes through. Reuse this idea elsewhere.
7. **BM tone:** casual Malaysian, keep trade words as people say them: loan, dealer, recon, deposit, Puspakom, JPJ, pindah milik. Match `carPopup.*` wording where it exists.
8. **Text must survive long Malay (owner, 2026-12-02).** Malay runs 20-40% longer than English, and a seller can type anything. Every box that holds translated or stored text must contain it: grid columns `repeat(n, minmax(0,1fr))` (never bare `1fr`), flex children `min-width: 0`, `overflow-wrap: anywhere` on titles and descriptions, wrap or line-clamp (2 lines) instead of `nowrap`; `nowrap` only with `overflow:hidden; text-overflow:ellipsis` on a one-line chip. Test with a 50-character unbroken string at 375px and desktop. First found in the "Untuk Dealer" menu (`.mh-mega-grid`), where the Malay description ran under the promo card.
9. **Check before finishing:** `node tools/i18n-check.mjs` (key parity + every literal `t()` key exists in both files). It reports 26 known `starterTasks.*` keys that are Malay-only (the component has English fallbacks in code); anything else is new. Also syntax-check changed files and test `?lng=ms` / `?lng=en` in a browser.
10. **Add a row to `docs/FEATURES.md`** when a piece ships (repo rule).

## Status

| Area | State |
|---|---|
| Salesman Lite/Premium, onboarding, setup, waitlist, `/shiftos`, CarForm, CRM, studio | Already bilingual before this work |
| `/for-salesmen` | Bilingual, own `{ms,en}` file + own switch (`salesmanLandingCopy.js`); still has its own language state, not the shared toggle |
| **Car detail page** (`CarDetailPage.jsx`) | **Done** (~260 strings, `cdp.*`), plus its head tags and breadcrumbs |
| **Car detail crawler page** (`api/og.js` `buildCarHtml`, `carFacts`) | **Done**: Malay + English block, `og:locale`, schema description |
| **Language toggle, Malay default, account sync** | **Done** |
| **Header, footer, sub-nav, announcement bar** | **Done** (`shell.*`) |
| **CarCard, ShowroomCard, CompareBar, HeartButton, StaleListingsNotice** | **Done** (`card.*`) |
| **Listing pages** (`MarketplacePage`, `CarListingPage`, filters, `AdvancedSearchModal`, `SearchAutocomplete`, `PriceAlertButton`, saved cars, marketplace rows, `HeroCarousel`) | **Done** (`lst.*`, `mkt.*`, `adv.*`, `srch.*`, `sv.*`, `pa.*`, `hero.*`), head tags + `og:locale` follow the language. Crawler page for `/` and `/showroom` still English: step 6 |
| **Buyer tools** (`ComparePage`, `FindMePage` + `utils/findMe.js`, `FinancingCalculator` form + results, `AffordabilityCheck`, `BookingCalendar`, `ContactGate`, `ReportListingButton`) | **Done** (`cmp.*`, `fm.*`, `fc.*`, `afc.*`, `bk.*`, `cg.*`, `rp.*`). NOT done: the quotation-poster image text inside `FinancingCalculator` (canvas, English), `findMeCopy.js` (stays English: it feeds the crawler page, SEO step). `DealPage` + `LoanSharePage` done 2026-12-03 (`dl.*`, `ls.*`; a dealer's own disclaimer, bank reasons and service labels are the seller's text and pass through) |
| **/shiftos (DrevoOS), /plans, /guides (+faq, buying), /articles index** | **Done 2026-12-03** (`shiftos.faq.*`, `pl.*`, `art.*`, `guidesCopy(lang)` in `src/config/guidesCopy.js`, `dealerPricingCards(lang)` in `src/utils/plans.js`). `/for-salesmen` now FOLLOWS the site toggle (its own button calls `i18n.changeLanguage`; the old per-page key is read once). Crawler pages for these routes (`api/og.js`) still read the English exports: SEO step |
| Everything else public | **Not started** (list below): `/sensus-ai`, `/features/:slug`, the 16 article bodies, auth pages |

## What is left, in the order to do it

Sizes are rough; "strings" came from a heuristic that undercounts.

1. ~~**Listing pages:**~~ DONE 2026-12-02. (was: `MarketplacePage`, `CarListingPage` (`/showroom`), `HomePage`/hero (`HeroCarousel`), filters, `SearchAutocomplete`, `PriceAlertButton`, `SavedCarsPanel`, `SavedCarsPage`. Head tags for these live in each page's Helmet.) Left from this item: dealer-subdomain `HomePage` sections (step 5 storefront).
2. ~~**Buyer tools:**~~ DONE 2026-12-03 except the poster canvas text (was: `ComparePage`, `FindMePage` + `findMeCopy.js`, `CalculatorPage` (page shell; info section is done), `FinancingCalculator`, `AffordabilityCheck`, `BookingCalendar`, `ContactGate`, `ReportListingButton`, `ShareMenu`-adjacent bits, `CarGallery` aria labels, `DealPage`, `LoanSharePage`.
3. **Hubs:** `UsedCarsHubPage`, `BrandHubPage`, `NewCarModelPage`, `BrandLoanPage` and their generators (`utils/modelHubs.js`, `brandHub.js`, `newCars.js`, `brandLoan.js`). Their copy is generated in utils and shared with `api/og.js`; follow the `carSeoCopy.js` pattern (one shared module, `{ms,en}`).
4. **Buyer account and auth:** `BuyerAuthPage`, `LoginPage`, `AccountPage`, `AccountMessagesPage`, `SignInSheet`, `ResetPasswordPage`, `AuthConfirmPage`, `UnsubscribePage`, `ConsentBanner`, `ErrorScreen`, `NotFoundPage`, `ComingSoonPage`.
5. **Seller-facing public pages:** `SalesmanProfilePage` (`/s/:slug`, ~80 strings) + storefront components (`components/storefront`, ~50) + `components/agent` (~50), `PlansPage`, `ServicesPage`, `FeaturePage` + `featurePagesCopy.js`, `GuidesPage` + `guidesCopy.js`, `SensusAiPage` + `sensusCopy.js`, `Terms`/`Privacy` (legal text needs owner review).
6. **SEO layer:** `api/og.js` for every non-car route, `api/sitemap.js`, hreflang (needs the URL decision below), default titles in `index.html`.
7. **Articles:** 16 Malay-only + 1 English-only (`FlatRateVsEirArticle`, `lang: 'en'`) in `src/pages/articles/` (~5,200 lines). Each article needs a partner in the other language. A new article is a new file + route (see `CLAUDE.md`, "Articles are Malay by default"). Run `npm run articles:build` after editing. Do about 3 articles per session; start with the highest-traffic ones.
8. **Dealer/manager/admin dashboards:** English only, out of scope until the owner says otherwise (`CLAUDE.md` LANG-1 only requires Lite/Premium seller strings).

## Decisions still open (owner)

- **URL scheme:** one URL can show only one language to Google. Proposed: Malay on the current URLs, English under `/en/...`, with hreflang tags and sitemap alternates. Nothing in step 6 can finish without this.
- **Crawler language for car pages** is Malay now. Existing car pages are indexed with English titles ("for sale in ..."), so English-keyword rankings could move. Flip `CAR_SEO_DEFAULT_LANG` if that is not wanted.
- **Article links in the nav** ("Semua Panduan", "Puspakom B5 & B7 Untuk Apa?", ...) stay Malay in both languages because the articles are Malay. Give them English labels when English articles exist.

## Copy to check with the owner (claims that may not be true)

`CLAUDE.md` says never promise what the platform does not check. Existing English copy that I translated faithfully but did not verify:
- Header: "Inspected pre-owned" (Used Cars), "Graded, verified imports" (Recon / Import), "Dealership AI Agent / Answers enquiries 24/7". The owner's note says there is no AI in ShiftOS for now; this item may be the Sensus AI partner product, but confirm.
- Car detail: "Verified Docs" chip wording and the "Hot Deal" label come from existing code.

## Gotchas learned

- **Never run `rm`/`npm install` in a chain after a failed `cd`.** On 2026-12-02 a failed `rsync && cd scratch` was followed by `; rm -f package-lock.json`, which ran in the repo and a `git add -A` committed the deletion (14,067 lines) to staging. Restored the same session. Use `set -e`, run scratch work with absolute paths, and read `git diff --shortstat` before every push.
- Scratch app for browser tests: copy `src public index.html` to a folder outside the repo, drop the `xlsx` dependency from ITS package.json, `npm install --ignore-scripts`, `vite --port 3111`, answer `**/rest/v1/**` with mock rows in Playwright.

- Old locale key `carDetail.*` exists and is unused; `cdp.*` is the live car-page namespace.
- A `t` variable inside `.map(t => ...)` shadows the translator; rename loop variables (done in `CarDetailPage`).
- JSX attribute strings need braces: `title={t('x')}`, not `title=t('x')`.
- `?lng=ms` is the quickest way to test Malay without touching saved state.
- Patches were produced in a read-only clone because push access was denied. In a new session attach the repo with push access (`add_repo` access `push`) so work can be committed directly.
- Existing visitors whose browser guessed English now see Malay once (the old guess was indistinguishable from a choice). They can press EN and it sticks.


## I18N-7 (2026-12-15): Malay-first crawler pages + public pages
Done: home, /showroom, dealer listing crawler copy (`src/config/listingSeoCopy.js`); `/s/<slug>` (crawler, SEO tags, profile page, Delivery/Promo/Faq/Steps/Handover blocks, `ap.*`); `/new-cars/:brand` and `/new-cars/:brand/:model` (`brandHub.js`, `newCars.js` take a `lang`, `bh.*`, `nc.*`); dealer storefront titles, trade-in form, hero search, Visit/TradeIn/Finance/Contact (`sf.*`); `/used-cars` hubs (`modelHubs.js hubCopy(.., lang)`, `uh.*`); `/calculator` (`calculatorCopy.js`).
Pattern: a copy function takes `lang` ("ms" default); api/og.js renders Malay as the page and the English version in a `<section lang="en">` under it, with og:locale ms_MY + alternate en_MY.
Also done: the rest of `/s/` (ModelPicker `apm.*`, BookBlock `apb.*`, ReconHero/ProfileLayout/ShowroomHero `apx.*`, ModelHelper `aph.*` + `modelPick.js lang`, BudgetFinder `apbf.*`, PageCalculator `apc.*`, ReviewsSection `rv.*`). Still English on /s/: spec labels from `configurator.js`, `reconPageCopy.js`, SiteStyle.
Not done yet: storefront LoanCheckSheet, Header/Footer leftovers and the other section versions; deals, guides, plans, features, stories, legal pages (owner review), and the English-only FlatRateVsEir article.
