# Health check — what a new developer would struggle with (20 Dec 2026)

A read-only check of the code and the live database. Nothing was changed, migrated or dropped. Problems are
ranked by how much they would slow down or endanger a new person, worst first. Each has a suggested fix;
none of the fixes is done yet. Update or tick items here as they are fixed.

What is already in good shape: about 110 test files run by `npm test`, CI with lint, tests, build and a
Playwright smoke test, a system map (`docs/ARCHITECTURE.md`), a feature index (`docs/FEATURES.md`), and
detailed written rules (`CLAUDE.md`). Copy-paste between the three salesman panels is low (3–5% of their
code), so the big files are big, not cloned.

## The list

1. **The repo alone cannot rebuild the system.** Only the last 7 days of migration files are kept (by
   design, because the repo is public). About 480 database functions, 150 triggers, 240 access policies and
   19 scheduled jobs exist only in the live database, and three edge functions are deployed but not in the
   repo. If the Supabase project were lost, the structure would have to be recovered from git history and
   memory. *Fix:* the monthly private backup in `docs/HANDOVER.md` section 8 (schema dump, data dump, edge
   function download, storage copy); confirm the Supabase plan's own daily backups; commit the three
   missing edge functions.

2. **There is only one database, and it is production.** Local development and the `staging` preview both
   use live data. A new developer testing a form writes real rows. *Fix:* a Supabase branch or a second
   small project for staging (costs money, owner's call), or at minimum a set of clearly named test
   accounts and a rule that tests only touch those.

3. **Very large files.** 34 files are over 1,000 lines. The worst: `Salesmanpanel.jsx` 9.3k,
   `SalesmanPremium.jsx` 9.2k, `SalesmanLite.jsx` 7.2k, `CarForm.jsx` 4.7k, `TikTokStudioV3.jsx` 4.6k,
   `AccountantPanel.jsx` 4.4k, `CarDetailPage.jsx` 4.4k, `LivePresenter.jsx` 3.3k. One change means
   scrolling thousands of lines and risking a side effect. *Fix:* when a session touches one of these, move
   the tab or section it is changing into its own file first (no behaviour change, its own PR). Retire
   `Salesmanpanel.jsx` once Premium linked mode has replaced it.

4. **The written guides are hard for a person to use.** `README.md` describes a demo app from the first
   prototype (with a demo login) and says nothing true about Drevo. `CLAUDE.md` (3.2k lines) and `TODO.md`
   (6.6k lines) mix current rules with dated history. The scheduled-job table in `docs/ARCHITECTURE.md` was
   last checked on 16 Oct and six job times no longer match the database. *Fix:* replace `README.md` with a
   short pointer to `docs/HANDOVER.md` (this PR only adds a warning line at its top; removing the old text
   is the owner's call); refresh the job table; over time move finished history out of `CLAUDE.md` into
   `docs/WORK_LOG.md` so the rules stay short.

5. **Automatic checks do not run where the work lands.** CI and Playwright run only on pull requests into
   `main`, but every change goes to `staging` first, so a broken test is found only at release time. Ten
   test files are not part of `npm test`, including `quoteMaths.test.mjs` (quote money maths),
   `liveLeads`, `postCaption`, `marketingRules`, `modelColours`, `searchTracking`, `storefrontContent`,
   `threadsQueue`, `lazyRetry` and `formFocus`. *Fix:* add `staging` to both workflows' branch lists and
   add the ten files to `npm test` (check each passes first).

6. **The most important rules have no automated tests.** Wins, plan caps, Premium lapse, payments and who
   may see what are database functions, triggers and access policies, and nothing tests them. A wrong edit
   is found by a user. *Fix:* a small SQL test script per area, run in a rolled-back transaction against a
   staging database (depends on item 2).

7. **Mostly plain JavaScript.** About 830 JS/JSX files and 36 TypeScript files, and `npm run typecheck`
   covers only the car assistant. A wrong field name shows up only when someone hits that screen. *Fix:*
   generate database types (`supabase gen types typescript`) and add `// @ts-check` with JSDoc to the shared
   utility files first (`src/utils/`, `src/hooks/`); no big rewrite.

8. **Dormant screens are still shipped.** The manager, accountant, F&I and admin panels and the old linked
   salesman panel are routed and maintained, but have almost no users; about 40 tables behind them are
   empty (marked Idle in `docs/DATABASE_MAP.md`). *Fix:* owner's call: keep (the dealer side is the focus
   again) or park behind a flag so a new developer knows they can skip them.

9. **Small leftovers that confuse.**
   - `src/components/ui/Button.jsx` and `src/components/ui/button.jsx`: two files whose names differ only by
     case. Git and the build break on Mac and Windows disks. Neither is imported.
   - About 24 files (about 1,100 lines) are not imported anywhere (mostly old `src/components/ui/` pieces,
     `LeadActivityLog.jsx`, `LeadColumn.jsx`, `StagePill.jsx`, `useShowroomFacets.js`,
     `generateSubdomain.js`). Check each before deleting; the two `cutout*.worker.js` files are loaded by
     URL and are in use.
   - `server/` and the `start-server` script are the old demo backend; nothing live uses them.
   - `src/pages/MindMapPage.jsx` (`/mindmap`) is a stale map already marked for removal.
   - 522 branches on GitHub, most from finished sessions.

10. **Three tables look unused** (empty, never written, nothing live writes them): `car_specs`,
    `loan_submissions` and `bookings` (replaced by `appointments`; a few analytics functions and one
    trigger still name it). *Fix:* back them up, then remove them and the references in one migration, in
    the night window, after the owner agrees. Do not touch any table not in `docs/DATABASE_MAP.md`.

## Suggested tidy of the top folder (not done; owner to approve)

Fifteen notes sit in the repo's top folder. Suggest moving the ones that are history into `docs/archive/`
and keeping only `README.md`, `CLAUDE.md`, `TODO.md`, `CHANGELOG.md` and `DESIGN.md` at the top.

| File | Last changed | Looks |
|---|---|---|
| `AUDIT_AUTH_FLOW.md` | 26 Sep | Out of date (auth reworked since) — archive |
| `AUDIT_DEALER_DASHBOARD.md` | 29 Jul | Out of date — archive |
| `AUDIT_MARKETING_READINESS.md` | 29 Jul | Out of date — archive |
| `AUDIT_MARKETPLACE_LITE.md` | 16 Aug | Out of date — archive |
| `AUDIT_PLATFORM_CONSOLE.md` | 29 Aug | Out of date — archive |
| `AUDIT_SALESMAN_PANEL.md` | 29 Jul | Out of date — archive |
| `LAUNCH_READINESS_TODO.md` | 5 Aug | Out of date; `TODO.md` is the live list — archive |
| `LOOM_SCRIPT.md` | 29 Jul | Old video script — archive |
| `SEO_ACTION_PLAN.md` | 29 Jul | Old plan — archive |
| `TODO-studio.md` | 29 Jul | Old; merge into `TODO.md` or archive |
| `DASHBOARD_DESIGN.md` | 5 Sep | Move to `docs/` |
| `CHANGELOG.md` | 29 Jul | Not updated since July; `docs/WORK_LOG.md` replaces it — keep or retire |
| `README.md` | 24 Oct | Wrong content — replace with a pointer to `docs/HANDOVER.md` |
| `DESIGN.md` | 17 Nov | Current — keep |
| `CLAUDE.md`, `TODO.md` | 20 Dec, 19 Dec | Current — keep |
