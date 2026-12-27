# ShiftOS — Pending Tasks

> **A GREEN BUILD DOES NOT PROVE THE PAGE LOADS. Shipped a crash this way
> 2026-09-13.** Removing the "what to do today" section deleted the
> `aiFollowups` state but left `setAiFollowups={setAiFollowups}` being handed to
> `DashboardTab` (`SalesmanPremium.jsx:6675`). Building the props object threw
> `setAiFollowups is not defined`, so EVERY Premium seller got the error
> boundary instead of their panel, live on the old domain. An esbuild syntax pass and
> a full Vite production build BOTH accepted it — an undefined identifier is a
> runtime `ReferenceError`, not a compile error, so the prod build for PR #383
> went green and shipped it. Fixed in PR #385.
> - **When you delete state, grep every reader before you commit.** A passing
>   build is not evidence about a name you removed.
> - **`npm ci` is blocked in the web session** (`cdn.sheetjs.com` 403 through the
>   agent proxy), so `npm run lint` cannot run. It is still possible to get the
>   one rule that catches this: install eslint on its own in the scratchpad
>   (`npm i eslint globals` works — the registry is reachable, only the project
>   lockfile's CDN is not), write a flat config with `no-undef` and
>   `parserOptions.ecmaFeatures.jsx`, and run it with `--no-config-lookup` so it
>   ignores the repo config whose plugins are missing. The 37
>   `react-hooks/exhaustive-deps` "rule not found" errors it reports are noise
>   from inline disable comments, not findings — grep the output for `no-undef`.
> - **Run it from the repo root.** eslint silently skips anything outside the
>   base path with "File ignored because outside of base path" and still exits 0,
>   which reads exactly like a clean result. Prove the check works against a
>   known-bad file before trusting a clean one.

> **NO BRANCH IN FLIGHT — branch off `origin/main` (2026-09-06).**
> Two branches that had been sitting unmerged since 2026-09-05 both landed today,
> after prod was checked against the live Vercel deployment rather than assumed:
> the mini page profile fixes (PR #364) and the marketplace hero restyle
> (`claude/marketplace-hero-styling-160xcm`, merged as the tip — the dark and
> charcoal palette passes in its history were superseded by the final wave-field
> commit `3e42d39`, so only that last look shipped).
>
> `main` IS what production serves — confirmed against the Vercel deployment with
> `target: production`, not from `git status`.
>
> **Staging can be identical to prod and still look reviewed — check before you
> trust it.** PR #359 was asked for on the basis that "staging had been
> reviewed". Staging was at `ed7069d`, the PRE-SQUASH head of PR #358, whose
> content was already on `main` under `2f6c0c3`: a content-diff of branch vs
> staging came back as nothing but deletions of the new work, i.e. staging held
> exactly what prod held and none of the six new commits. The review had been of
> the previous cycle. Staging was pushed for real and the deploy confirmed before
> the PR was opened. `git log` alone would not have caught this — the 11 commits
> "on staging but not on the branch" looked like unique work and were duplicates.
>
> **`main` was a month stale until today — know why, so it does not recur.**
> Production was being served by `a5e58b4`, a commit on
> `claude/listings-approval-popup-ck4403` (PR #347) that was **promoted to
> production inside the Vercel dashboard and never merged to `main`**. Meanwhile
> `origin/main` sat at `aadff43` from 2026-08-03. A session branched off
> `origin/main`, built against a month-old tree, and its push would have
> reverted the whole platform-console rewrite (-1352 lines) had it merged.
>
> `main` has since been force-updated to the live tree. Before that, `main`'s 50
> "unique" commits were verified BY CONTENT to already exist in `a5e58b4` under
> different hashes (xlsx CDN pin, #205 srcset, #206 IC hashing, #207 warranty
> field, #209 Salesman Premium) — squash drift, not lost work. The only files
> `main` had that prod lacked were `CarCardMarket.jsx`, `BrandStrip.jsx` and the
> shadcn toast trio: zero references in the live tree (toast was replaced by
> `sonner`), so superseded, not dropped. Old `main` is preserved at
> `backup/main-pre-reconcile-20260903` (`aadff43`) — delete once comfortable.
>
> **Rule that prevents a repeat: promoting a branch preview to production in
> Vercel does NOT update `main`.** Ship via `main` (Vercel's production branch)
> so the repo stays the source of truth. If you ever promote from the dashboard
> again, push that commit to `main` in the same sitting.
> And before building: confirm what prod actually serves (Vercel deployment
> with `target: production`), not just that `git status` says clean.

## OFFERS-1: Drevo Deals, advisors' offers on the official price (owner, 2026-12-13/14, was IDEA-64) - IN PRODUCTION (#663, 2026-12-14 ~16:25 MYT, owner said "ship now" once nobody was live; migrations 20261214b + 20261213d applied)
- **Done and on staging:** offer editor in the card's ··· menu + card line (`OfferSheet.jsx`, `ListingsTab.jsx`), Premium-only nudge pop-up (`OfferNudge.jsx`), `get_deals()` + `_page_site_ok` (migration `20261214b`, applied, `has_function_privilege` checked, `get_advisors` nothing new), `/deals`, `/deals/:brand`, `/deals/:brand/:model` (compact card + details pop-up), crawler pages + sitemap (`api/og.js`, `api/sitemap.js`, `src/config/dealsCopy.js`), hero "Deals" tab beside "Baharu" (`HeroDealsTab.jsx`, only while an offer exists). Row in `docs/FEATURES.md`.
- **NEXT (owner asked for all of these in the list, 2026-12-14):**
  1. "Compare N offers" link on `src/pages/NewCarModelPage.jsx`, replacing the per-advisor offer boxes from commit `6563a2a` (links to `/deals/:brand/:model`).
  2. More placements, each shown only while offers exist: header link labelled "Offers" (the header already has "Hot deals" = used-car price drops, so not "Deals"), brand hub banner (`BrandHubPage.jsx`), a line on the model-card detail page (`CarDetailPage.jsx`), footer link, loan calculator `/kalkulator-loan/:brand`, advisor mini page `/s/:slug` "Current offers", `/showroom` brand banner.
  3. Offer counts inside `get_marketplace_stats()` (ONE migration, after midnight MYT with nobody live) so the hero tab, header and footer stop making their own `get_deals` read (`HeroDealsTab.jsx` does a light one after idle today).
  4. Seller "Share my offer" button next to Loan poster (copies `/deals/<brand>/<model>`), and an optional push the day before an offer ends.
  5. Paperwork: screen + table entry in `docs/ARCHITECTURE.md`.
  6. Owner data fixes in the console: BYD Atto 3 model photo is a picture of a beetle; Toyota cut-out needs reframing; Honda, Toyota and Jaecoo cut-outs are not the framed "-fit" kind, so cars differ in size on /deals.
  7. Same latent bug as the one fixed in `isModelCard`: `src/pages/SalesmanPremium.jsx:6257` reads `l.is_model_card` on the advisor's own listings (a `car_listings` row has no such column; only the public view does). Use `isModelCard()` from `src/utils/pageSite.js`.
  8. Gift list lives in four places (`offerIcons.jsx`, `pageSite.js`, `dealsCopy.js`, and the arrays inside `_page_site_ok` + `get_deals`); a new gift = change all four (tests compare the first three).
- Rules for Deals words: never "best deal", "real offers" or "Top Deal"; use "Highest rebate"; no km; an offer is the seller's own claim ("confirm with the SA"); Malay follows `docs/VOICE.md`.
- Later, from the old idea: "Ask every SA for their best offer" = a Find me post for a NEW model (FINDME-1 reused). Ads only for Proton + Perodua at first (8-10 / 5-6 SAs per model on 2026-12-13). Related: IDEA-57, IDEA-48.

## PAGE-GLOSS: Premium page matte-gloss, section by section (owner, 2026-12-13) - sections 1-3 IN PRODUCTION (#662, 2026-12-13 ~18:45 MYT, owner said "ship now", nobody live)
- Done: hero, Pick your model, Cars for sale (rows MATTE-GLOSS in `docs/FEATURES.md`). RATE-ONE (one starting loan rate) and WA-LINK-2 (one buyer WhatsApp template) went out in the same release.
- NEXT, same recipe (`--gl-*` tokens in `PageLook.jsx`, never a section's own copy): the calculator ("Work out your monthly", `PageCalculator.jsx`), Book a viewing, Track record, then the hidden sections (promos, delivery, handover, steps, FAQ, About, Why, Find me) checked with mock data.
- **APPLIED 2026-12-13 ~18:50 MYT (owner: "apply it now", nobody live): `20261213c_loan_link_car_rate_facts.sql`** (adds the car's brand + condition, public facts only, to `_loan_link_car` / `loan_check_link_get`). Checked after: one copy of each function, grants unchanged (`loan_check_link_get` anon + authenticated + service_role, `_loan_link_car` service_role only), the new keys come back, security advisor shows nothing new. The buyer's loan-check link now starts a new Proton or Perodua at 4.8%.
- Open for the owner: show the DRV- ref on each Lite / Premium listing card and make it searchable; the Malay WhatsApp lines (`COPY.ms` in `src/utils/drevoLink.js`) are drafts in the VOICE style, read them; the S70 RS photo needs a cut-out (Console > New car prices).

## AUTH-EMAIL-1: sign-up / reset emails link to drevo.my, and a redesign (owner, 2026-12-13) - NOT started
Buyers see `lemdkdizdlcirhbzqlos.supabase.co` in the button link of Supabase's auth emails. Free fix (not the paid
Supabase custom domain): template buttons link to our own page with `{{ .TokenHash }}`.
- [ ] Confirm signup: no code needed, `/auth/confirm` (`AuthConfirmPage.jsx`) already does verifyOtp. Template link =
  `https://drevo.my/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
- [ ] Reset password: code first. `AuthConfirmPage` has no recovery branch (it would sign in and skip the new-password form)
  and `ResetPasswordPage.jsx` does not read `token_hash`. Spend the token only on the button press (mail scanners open
  links), like `SalesmanSetup.jsx:64`. Staging click-through of both emails before the templates change; sign-in has
  taken prod down before (MOBILE-1).
- [x] Redesign both templates: DONE 2026-12-13, owner approved the look ("keep that design from now on"), spec
  `docs/EMAIL_DESIGN.md`. Owner pastes them into Supabase only after a PRODUCTION release that has `public/email/hero.jpg`.
- [ ] Convert the other emails to it (owner sends the Supabase-only template codes; edge-function list in EMAIL_DESIGN.md s.9).
  Also check the Supabase-only templates (Magic Link, Change Email Address with `{{ .Token }}`, Invite, Reauthentication).

## COLOUR-PHOTO: a photo per colour in the console + Premium Live (owner, 2026-12-08) - built, on the session branch
- [ ] Apply `20261208a_new_car_colour_photo.sql` after midnight MYT with nobody live (adds `new_car_colours.image_url`). Until then
  the console "Colours" slots are locked and Live shows no colour photos. Verify: `select column_name from information_schema.columns
  where table_name='new_car_colours' and column_name='image_url'`.
- [ ] Owner: upload the Proton colour cut-outs into the slots (console > New car prices > Proton). S70 RS has no colour list in
  `specs` (no rows yet); Persona is discontinued and was skipped.
- [ ] Proton colour extra cost is recorded as 0 (none known). If a colour costs more, set `surcharge` on its row.

## CRM-FLOW-1: make a lead move 1-2-3 (owner, 2026-12-06) - NEXT, audit done, nothing built
Full findings + fix order: `docs/CRM_FLOW_AUDIT.md`. Owner asked the next agent to work on it. One item per session.
- [x] #7 follow-ups: DONE 2026-12-13 (FOLLOWUP-1, docs/FEATURES.md): `20261211b_follow_up_due_push.sql` applied in release #660, verified (anon cannot run it, cron `follow-up-due-push` on :00/:15/:30/:45), get_advisors clean.
- [ ] #2 + #3 Booking a viewing / typing a deposit moves the stage (DB trigger, not per client)
- [ ] #5 + #4 One loan record for dealer + salesman; Won needs deposit + approved loan or cash (migration; owner calls listed in the doc)
- [ ] #6 Drop the lead-panel JPJ box; the handover step is the one record

## STORIES-1: Drevo Stories, a won deal becomes a page on the dealer's own site (owner, 2026-12-05/06, was an idea) - built, on staging, migration APPLIED 2026-12-06
**Dealers only.** `<sub>.drevo.my/stories/<slug>` + `/stories`. Scope + rules: `docs/DREVO_STORIES_SCOPE.md`; mockup `docs/mockups/drevo-stories/`.
Four hard gates (DB re-checks on publish, `dealer_story_publish`): real won deal on a sold car; 3+ usable photos + 200+ chars of the dealer's own words (no phone,
price or claim, not copied from their other stories); 2+ record-backed sections (inspection grades / repair costs / handover steps); the BUYER said yes on their
own one-time link (`/your-story#<token>`, ticks off by default, face photos + quote separate, take-down any time). Screens: Leads / CRM > **Stories** pill
(`src/components/stories/StoriesTab.jsx`, `StoryEditor.jsx`), buyer page `src/pages/StoryConsentPage.jsx`, public page `src/pages/StoryPage.jsx` (+ `api/og.js`,
`api/sitemap.js`). Rules: `src/utils/storyRules.js` = the SQL (`npm run test:storyrules`).
- [x] Migration `20261206b_dealer_stories.sql` APPLIED 2026-12-06 ~09:45 MYT on the owner's "apply it now" (nobody live). Probed as anon: dealer functions refused, a wrong buyer link reads nothing, tables unreadable. Security advisor: nothing new beyond the intended public reads.
  Then probe as anon in a rolled-back transaction, check `has_function_privilege`, run `get_advisors` (security).
- [ ] Owner test on staging: make a story on a won deal, send the link, answer as the buyer, publish, open `/stories/<slug>?tenant=<sub>`.
- Owner calls taken as the recommended defaults (2026-12-06), change any: 3 photos / 200 characters / 2 record sections; only the buyer's own tick counts
  (no "agreed in person" box for the dealer); no AI draft in v1.
- Not built: a "Stories" section on the storefront home page (needs a new section id, so a `storefront_layout_ok` migration); BM copy on the buyer page.

## ASK-6: assistant reading fixes (found 2026-12-10) - DONE, on staging; in production after the 2026-12-10 release
Done 2026-12-10: comma numbers ("RM1,500", "RM150,000", "rm1,500/bln") join before anything splits on commas; the Malay short "x" and
"xmau / xnk / xsuka / xminat / xperlu / xpayah / xleh" (plus bare "tak") now NEGATE the next word ("nak kereta x merah" = not red, was red);
the "nothing fits" reply is one line; Malay replies no longer start with "Noted,". 17 new cases in `npm run test:carassistant` (740 messages).
- [ ] Malay copy still says `anda` / `saya` and "Maksud anda..." (`src/lib/carAssistant/copy.ts`, Malay block): `docs/VOICE.md` says no pronoun in Malay. A whole-file rewrite, owner call on when.
- [ ] Owner: Claude desktop fires natural Malay messages at the live assistant; they show in Console > Marketplace > Assistant (the log is live).
- Then: read console > Marketplace > Assistant failures weekly, each one becomes a test + fix. AI parsing only on the owner's go (decided 2026-12-10: not now; no API key is set up, none needed yet).

## ASK-5: assistant failure log in the console (owner, 2026-12-06)
APPLIED 2026-12-07 (bundled in `release_1207_premium_grant_wa_ref_assistant_failures`), live and recording (4 rows on 2026-12-10). Probed 2026-12-10: anon cannot read the
table or call the three console functions; they check `is_superadmin()` inside, so a guest buyer cannot read them either. Only `log_assistant_failure` is public, by design.
- [ ] Owner call: add one line about the assistant log to the Privacy page (message text kept 90 days, masked, no account).
- [ ] Use it: after a week read the "Fails again and again" and "Words it keeps skipping" boxes, fix the reading in `src/lib/carAssistant/`, mark rows handled.

## ASK-1: "Describe the car you want" on /showroom, no AI (owner, 2026-12-05, was IDEA-55) - on the session branch, NOT on staging
**ASK-2 (owner, same day): the search bar was REPLACED by a floating assistant** (smiley + sparkle button on `/` and `/showroom`,
nudge line 2 s every 30 s, chat that types 3 s then answers; `src/components/askbot/`, brain `src/utils/askBot.js`). The bar
(`AskCar.jsx`, `?ask=`) is gone. Open: owner to confirm the "Automatic" label and that nudges stop once the chat was opened.
**ASK-3 (owner, same day: "read every word and understand it"):** `src/utils/askNlu.js` = the understanding step (see docs/FEATURES.md).
Known limits: "Honda City or Toyota Vios" keeps one model; no memory across visits; a long story with several requests reads as one.
**ASK-4 (2026-12-05): engine rebuilt in TypeScript, `src/lib/carAssistant/` (docs/CAR_ASSISTANT.md).** Old `askBot.js` / `askNlu.js` deleted.
Open: owner to test the 5-message family conversation on staging; tune `RANK_WEIGHTS` (search.ts) once real chats are seen; "City or Vios" still keeps one model.

Built: a sentence ("family of 7, black, 300hp", "kereta MPV bawah 300k hitam automatik") becomes filters on the device. Reader + matcher `src/utils/askCar.js`
(`npm run test:askcar`, 130+ asserts), screen `src/components/listing/AskCar.jsx`, `?ask=` in `CarListingPage.jsx` (marketplace only; the normal chips + grid hide while it is on).
Reads: ONE lean index of the live stock per visit (`INDEX_FIELDS`, no photos, kept 5 min, loads on first focus, never on a plain page view) + the cards on screen + one
`select id` per feature word ("sunroof"). No migration: `seats` and `horsepower` were already on `public_car_listings`. No server code, no key, no new table.
Rules: it only SELECTS cars; a blank seller field is a "may match" (never a fail; a sedan with no seat count is never a 7 seater); every applied filter is a chip the buyer can remove;
words it did not use are shown; a word nobody mentions is dropped with a note; zero sure matches shows "try without X (n cars)". Logged as `search_run` with `surface: 'ask'`
(`cleanSearchText`, so no phone / IC / email is stored).
- [ ] Data gap that limits it: of 332 live cars only 153 have `seats` and 155 `horsepower` (colour 186, engine 174). Next: ask sellers to fill them (or the form could require them), then watch the "may match" share fall.
- [ ] Owner call: the old top search box and this bar do the same job. Test a week, then merge them (one box that reads sentences) or keep two.
- [ ] Not built on purpose: any AI reply, any message sent to a buyer (AI trust boundary, 2026-08-23). A seller-inbox "these 3 cars match" draft (human sends) is the next safe step.
- [ ] Known limits: 1,500-car index cap; a lone number like 350 is a text term; "5 seater" means exactly 5, "7 seater" means 6+; colour / state / brand words are English + common Malay only.

## ANOMALY-ALERT: clearer ops alert (owner, 2026-11-30) - APPLIED 2026-11-30 ~11:45 MYT ("apply it now", nobody live)
`20261130a` rewrote `trg_notify_activity_anomaly`: plain headline, dealer, who did it, when, what it means, one alert per dealer per burst. Probed in a rolled-back
transaction with a fake `notify_ops`: purge of a missing dealer, system delete of a live dealer's lead, a person's delete, a >15% price cut all read correctly.
The 02:30 UTC (10:30 KL) alerts were the daily account purge (cron jobid 10). `20261130b` pinned `search_path` on `guard_social_columns` + `storefront_layout_ok`.

## I18N: Malay-first bilingual rollout (owner, 2026-12-02) - on staging, NOT on production
Full state, conventions and the order of work: `docs/I18N_HANDOVER.md` (read it first). Done: toggle + account sync, car page, header/footer/cards, listing pages, buyer tools, deal sheet + loan status page (I18N-1..4), the public front door + home page sweep (I18N-5, I18N-6).
- [ ] Next: `/sensus-ai` (needs the owner: these are Sensus's claims, translation not approved by them), `/features/:slug`, step 4 (account/auth pages, cookie banner, error pages), step 5 (seller public pages), 6 (SEO layer), 7 (articles).
- [ ] Owner calls: URL scheme for English SEO (`/en/...`?); reword or remove five unverified claims ("Inspected pre-owned", "Graded, verified imports", "Answers enquiries 24/7", "Verified Docs", dealer hero "Verified Listing"); separate Malay fields for the console-edited footer text.
- [ ] Rule for every piece: text must survive long Malay (handover convention 8). Test in a browser at 375 + 1440 with a 50-character unbroken string.

## DOMAIN-DROP: let xdrive.my expire (owner, 2026-12-11) - planned, nothing built
Owner's call: do not renew xdrive.my. It collides with BMW's xDrive, and every month we keep it more old links point at it.
**Hard rule: the domain must NOT lapse while any step marked BEFORE is open.** Whoever buys it later would otherwise
be treated as us. Find out the expiry date first (owner) and plan the steps back from it.
- [ ] 0. Owner: note the xdrive.my expiry date here: ______
- [ ] 1. Owner: add drevo.my as a sending domain in Resend, add its DNS records, wait for "verified". Blocks step 2.
- [ ] 2. BEFORE. Code: every sender and contact address on drevo.my. Senders: `notify-chat-unread`, `notify-seller-unread`,
  `notify-price-alerts` (`alerts@xdrive.my`). Push contact fallback: `send-push`, `send-push-warm-leads` (only the contact
  email; never touch the VAPID keys). Also `email-templates/`, `src/legal/legalDocs.js`, `public/llms.txt`. Edge functions:
  diff the deployed version against the repo first (CLAUDE.md "Edge functions").
- [ ] 3. BEFORE. Code: remove xdrive.my and its subdomains from every list of trusted origins/hosts: `supabase/functions/_shared/cors.ts`
  (then redeploy every function that imports it), `lib/cors.js`, `server/index.js`, `OWN_DOMAINS` in `src/config/site.js`, and
  the xdrive.my `redirects` in `vercel.json`. Grep for `xdrive` once more after; update CLAUDE.md lines that say "keep it renewed".
- [ ] 4. BEFORE. Owner, in dashboards: remove xdrive.my from Supabase Auth allowed redirect URLs, Google Cloud allowed JavaScript
  origins (+ `ID_TOKEN_ORIGINS` if listed), Vercel project domains, Cloudflare Turnstile hostnames.
- [ ] 5. Owner: one message to sellers: "We're Drevo now. Only trust drevo.my, ignore anything from xdrive.my." Ask anyone with an
  old xdrive.my link in their bio to swap it.
- [ ] 6. Let it expire. Then grep the repo for `xdrive.my` and clean leftovers (copy only, no keys/routes renamed).
Steps 2-3 ship through staging and the after-midnight release like any change.

## LISTING-RULES: fixed words for car fields + listing rules closed (owner, 2026-12-14) - built, branch `claude/listing-rules-1214`, migration APPLIED 2026-12-14
Owner: "make auto, manual, recon, new requirements, not much variance" + "make sure every security is patched".
- [x] One cleaner per fixed field (transmission Auto/Manual, condition used/recon/new, fuel 5 words, body 6 words):
  `src/utils/carFormOptions.js` (`norm*`), used by CarForm (edit load + spec fill), AddCarForm, the stock import and
  `api/car-specs.js`. `npm run test:listingvalues` covers every spelling found live (11 transmission spellings, "Good", "Recond").
- [x] AddCarForm: "Used, recon or new" replaces the recon tick box; the dealer's Excellent/Good/Fair/Needs work grade moves to
  its own column `condition_grade` (shown only once `DB_LISTING_RULES` is true). Its own "Wagon"/"Other" body list is gone.
- [x] Buyer fuel filter = the form's list (had "Mild Hybrid", which no car can hold; missed "Plug-in hybrid", 12 cars).
- [x] "Add car" is greyed with one line saying why when a solo seller is at their plan's limit (Lite + Premium Listings;
  `src/utils/listingCap.js` mirrors the DB cap, `npm run test:listingcap`; `ListingCapNote.jsx`). Not on the dealer dashboard.
- [x] Migration `20261214a` APPLIED 2026-12-14 ~11:30 MYT (owner's "apply it now", nobody live) and `DB_LISTING_RULES`
  flipped to true on staging. Live after: transmission Auto 480 / Manual 33, condition recon 286 / new 216 / used 11,
  2 grades moved to `condition_grade`, every check VALIDATED, `get_advisors` security: nothing new from it.
- [ ] Owner: one real Add car on staging (seller Listings + dealer Inventory > Add car), then ship `DB_LISTING_RULES` to
  production. Until main has it, the live dealer form does not send the grade (harmless: the DB still cleans every save).
- [ ] Not done: the car-spec lookup has no per-seller daily limit (low risk: only signed-in sellers can call it).

## SECURITY-NOW: read every session (owner, 2026-11-26) - security first
Order agreed 2026-11-26. Details live in the items named; this is the queue.
- [ ] 1. SEC-3 finish: migration `20261126a` APPLIED 2026-11-27 00:47 MYT (verified: admin sees the 23 public
  doc files, non-admins get nothing, anon cannot call it). LEFT: owner presses "Move to private storage" in
  /platform Safety > Posture once, then check `get_public_doc_leftovers()` returns 0 and delete this item plus the
  two old SEC-3 entries below.
- [ ] 2. One pass over the ~129 SECURITY DEFINER functions anon can call (see INPUT-1).
  **Triage 2026-11-30 (read-only, nothing changed; 126 anon-callable functions, 54 non-trigger ones read in the live DB):** the ones that write or return
  private rows all check the caller inside (superadmin, thread participant, or `auth.uid()`), so no hole found in that group. Read 2026-11-30, no hole: `sensus_request_demo` (validated + rate limited), `get_loan_share` (full token), `get_deal_by_token`, `get_incomplete_signups`,
  `appointments_public_rate_ok`. Left to read: `waitlist_credit_referrer`, `compute_market_avg`, `count_listing_saves` (aggregates only, low risk). DO NOT bulk-revoke anon from the helper functions
  (`is_superadmin`, `get_my_dealer_id`, `is_active_salesman`...): RLS policies call them as the caller's role and anon reads would break; revoke one at a time
  with a policy probe as anon. Advisor also lists: 3 SECURITY DEFINER views (`public_car_listings`, `seller_public_stats`, `public_dealer_profiles`: by design,
  they are the public read path), 2 functions with a mutable search_path (FIXED 2026-11-30, `20261130b`),
  15 tables with RLS and no policy (service-role only, intended). Needs the DDL window (00:00-09:00 MYT) and nobody live.
- [x] 1b. LISTING-RULES migration `20261214a` (2026-12-14): closes two gaps in how a seller's car goes live and how the plan
  limit is counted, found in the car form audit. APPLIED 2026-12-14 (see LISTING-RULES above).
- [ ] 1c. SEC-TG (2026-12-15): the Telegram bot token moves off the profile row into a server-only table
  (`profile_secrets`; screens read only `profiles.telegram_bot_set`; saved through `set_my_telegram_bot_token`;
  edge functions read it with `getBotToken`, `supabase/functions/_shared/telegramToken.ts`). Migrations `20261215a` and
  `20261215b` QUEUED. Release order, one slot after midnight: (1) apply `20261215a`, (2) deploy edge functions
  `send-telegram` + `telegram-notify`, (3) merge, (4) once production is READY apply `20261215b`, (5) run the probes at
  the end of each file + `get_advisors`. After that, the dealer whose staff use the dashboard makes a NEW token in
  BotFather (/revoke) and saves it in Settings > Telegram, since the old one was readable before. Later: drop the
  old-column fallback in `getBotToken` and `notify_ops`.
- [ ] 2b. Dependabot (2026-12-23): versions bumped and merged into staging (#772), `npm audit` 0 on both lockfiles. Left: run lint and `npm test`, run `npx cap --version`, render one ad, then release (the warnings clear on GitHub only once it reaches `main`).
- [ ] 3. HONEYPOT-1 tripwire (infrastructure migration `20261127a` APPLIED 2026-11-28 02:1x MYT, anon has no access; still to do: create the decoys with the two builder functions, set the env var for the web paths): decoy database objects + decoy web paths that no screen uses.
  Any touch = log + `notify_ops` alert (phone + Telegram). Alarm, NOT an IP block on the
  database: buyers talk to Supabase directly and Malaysian carriers share one IP across many
  phones, so blocking hurts real buyers and a hacker just changes IP. Block only on the decoy
  web paths (Vercel). Decoy names must look ordinary and must not be listed in this repo.
  Database part = DDL, after midnight only.
  **Built 2026-11-27, not live yet:** web decoys in `middleware.js` read their paths from the Vercel env var
  `HONEYPOT_PATHS` (unset = off); database side = migration `20261127a_honeypot_infra.sql` (QUEUED: log table,
  `honeypot_record`, two builders). Left: (a) owner sets `HONEYPOT_PATHS` in Vercel, (b) after midnight apply
  `20261127a`, then create the decoys by calling `honeypot_make_table` / `honeypot_make_rpc` from the SQL
  editor (names live only in `honeypot_decoys`), (c) probe in a rolled-back transaction as anon, (d) catching
  READS of a decoy table needs the API logs (a read-only request cannot write), not built, (e) release after midnight.
  **Console screen built 2026-12-03 (Safety > Tripwire, `HoneypotPanel.jsx`), on this branch, not on staging.** It needs migration
  `20261203c_honeypot_detail.sql` (QUEUED, DROPs the old 5-argument `honeypot_record`, owner must confirm in the tool; if the prompt does
  not arrive, paste the SQL in the Supabase editor) for the richer columns. Apply it in the SAME slot as the decoys: (b) apply `20261203a`,
  create decoys, (c) probe as anon incl. a signed-in probe and check the alert text, (e) release. Not built: bodies of POSTs (could hold
  a typed password), reads of decoy tables, IP reputation lookups (would send visitor addresses to an outside service).
- [ ] 3b. Console sign-in hardening (owner asked for a fingerprint step, 2026-12-03). Plain words: the platform account needs a real second step,
  and the database must refuse a session that skipped it (the screen alone is not enough). Order: (1) owner turns on app-based codes (TOTP) in the
  Supabase dashboard (ACT-1; the docs read 2026-12-03 put a price only on the phone/SMS factor, confirm the billing page), (2) build an enrol card
  for the platform session (`platformClient`; the existing enrol lives in dealer Settings and uses the main client), (3) owner enrols an authenticator
  app that locks with the phone's fingerprint, then (4) a migration makes `is_superadmin()` require the second step, tested on staging with a way
  back in. A true passkey (fingerprint without an app) is NOT a Supabase factor, so it would be our own server check: later, bigger, needs a staging click-through.
- [ ] 3c. DOMAIN-DROP (owner, 2026-12-11): the old domain will NOT be renewed. The code must stop treating it as ours BEFORE it lapses. See DOMAIN-DROP below.
- [ ] 4. SEC-A5 waitlist lookup via the server key, revoke from anon (see AUDIT-1021).
- [ ] 5. SEC-9 login lock-out by email: key on IP as well (see SEC).
- [ ] 6. Owner: revoke the old Anthropic + remove.bg keys at the provider (removed from Vercel 2026-10-28).
- [ ] 7. Owner: backups. Free plan = no point-in-time restore; check what the plan keeps and decide.
- [ ] 8. SEC-5 leaked-password protection: needs Supabase Pro.
- [ ] 10. LANG-1 (owner, 2026-11-28): every Lite + Premium screen and pop-up in English AND Malay. DONE on staging: both main panels and
  tabs, car form + quick add + new-car form, Outreach, posters, Studio, loans, brokers, linked-dealer screens, handover, customers, add lead,
  chat, page editor, hero/handover photos, add-ons, ID verification, pay box, banners, setup + signup wizard.
  LEFT (English only): the seller's PUBLIC page and its blocks (`components/agent/*`, `SalesmanProfilePage.jsx`), the signup wizard's step
  names + plan tier lists (`STEPS`, `TIERS` in SalesmanOnboarding.jsx), plan feature lines (`plans.js`), `claimInviteCode` messages
  (`utils/invite.js`), `ReportSections`, `BulkBar`, Studio font/theme/format NAMES (kept as names), buyer chat (`BuyerChat`, `BuyerInbox`,
  `SellerFeedback`). Left on purpose: legal text, Live presenter (own EN/BM switch, `liveCopy.js`), owner-only social posting.
  Method: AST scan for JSX text / `label:` / `toast(...)` outside `t(...)`; check every key exists in en AND ms before shipping.

## STORE + META READINESS (checked 2026-11-28, partial, read of `main`) - store work stays PAUSED
Owner: API applications postponed (users first). This is a list, not an approval to build.
Rules must be re-checked on Apple / Google / Meta / TikTok pages before building.
- [ ] READY-1 Payments: Premium is paid in-app by DuitNow QR + WhatsApp. Apple 3.1.1 asks for in-app
  purchase to unlock features. Check regional exceptions and Google Play billing rules (not checked).
- [ ] READY-2 Chat safety (Apple 1.2, check Play UGC too): listing + seller reporting exist. Searches found
  no chat block / report control and no content filter. Needs filter, report, block, contact details.
- [ ] READY-3 Google sign-in in the app (MOBILE-9). On iOS likely also needs a privacy-focused login
  option (Apple 4.8), e.g. Sign in with Apple.
- [ ] READY-4 Apple 4.2 (more than a website): no native feature plugins found. See MOBILE-8, MOBILE-10.
- [ ] READY-5 Store setup: icon + splash (MOBILE-11), final app name + app ID (still ShiftOS /
  `my.drevo.app`), MOBILE-5.
- [ ] READY-6 Public web page to request account + data deletion (Google Play). PAGE BUILT 2026-12-18 on
  branch `claude/account-deletion-page`: `/delete-account` (DeleteAccountPage.jsx, EN + BM, linked from /privacy).
  Owner to confirm legal@drevo.my is read and that deleting ends a paid plan. Was: no dedicated route found.
  In-app deletion exists (buyer, Lite, Premium, eligible dealers); not tested, purge not tested.
- [ ] READY-7 Privacy: it names the operator as "sole proprietor" but SSM was noted as not registered.
  Confirm. Confirm `legal@old-domain` receives mail, or move to a drevo.my address.
- [ ] READY-8 Play: a personal account made after 13 Nov 2023 needs 12 testers for 14 days in a row.
- [ ] READY-9 Meta (only if our own app is needed): SSM with matching name, business verification,
  drevo.my email + domain, data deletion callback if required, working connect flow. Own Pages may
  work on Standard Access without App Review; seller accounts need App Review.
- [ ] READY-10 TikTok: its API guidelines reject tools for our own accounts only, so keep Zernio.
  CHECK SOON, not paused: our posts add a watermark, a price cover and drevo.my text; TikTok's
  guidelines bar added logos, watermarks and promotional text.
- [ ] READY-11 Security review of the current Supabase security advisor results (see INFRA-6 and
  SECURITY-NOW item 2; include views added since INFRA-6). Warnings are not proof of a hole. Do first.

## BRAND-FEATURE: brand cards on the marketplace home (owner, 2026-12-09, was IDEA-58)
Built, on staging: "Explore Your Favourite Brand" under the hero search + quick filters (`docs/FEATURES.md` BRAND-FEATURE).
- [ ] Owner checks it on staging, then release after midnight.
- [ ] Replace the AI-made Toyota photos in console > New car prices (the card uses the Camry one; every Toyota model page uses them too).
- [ ] Owner call: drop the hero's "New" brand picker (`NewCarPicker`) now that the cards exist? Two brand pickers on one page.
- [ ] Perodua "from RM 22,000" is the cheapest advisor card price; check it against Perodua's list.
- [ ] Proton + Honda photos are MIRRORED (badges read backwards up close); swap for left-facing catalogue photos if uploaded.

## PRICE-HIDE: dealer can hide a car's price (owner, 2026-12-02)
Built: `hide_price` on `car_listings`; `public_car_listings` returns no price / "was" price / hot deal / captions for a
hidden car, so the price never leaves the database. Public pages show "Contact seller for price" (`src/utils/hiddenPrice.js`).
- Migration `20261203a` APPLIED 2026-12-02 ~20:40 MYT on the owner's "just apply it" (one seller was live). Verified: anon
  still reads the view, one overload each, a rolled-back probe as anon saw no price / was-price / hot deal / captions.
  Left: the code is on staging only; production release still to do.
- Social queue: `get_social_queue` returns no price for a hidden car (applied with the same migration).
- Dealers now get the "feature your cars on Drevo's pages" question when they add a car (CarForm), as they already did on publish. Only the dealership OWNER is asked: `set_listing_social_consent` accepts `dealer_id = auth.uid()` only, so a manager/admin adding cars is not asked (needs a DB change + an owner call on whether staff may answer for the dealership).
- [ ] Dealer Inventory rows do not show a "Price hidden" tag yet (the switch is in the edit form only).

## OPS-DAILY: daily check-up to Telegram + phone (owner, 2026-11-28)
Built, QUEUED: `supabase/migrations/20261128b_ops_daily_checkup.sql` (`ops_daily_checkup()` + cron 23:30 UTC). Apply after midnight MYT,
nobody live, then run `select ops_daily_checkup();` once as postgres and confirm the message lands; check `has_function_privilege('anon', ...)` is false.
- [ ] Website speed from outside (page load time of drevo.my + one car page): needs an edge function or Vercel check, not built.
- [ ] Add honeypot touches and Dependabot counts to the message once HONEYPOT-1 is live.

## PAGE-VIDEO: /for-salesmen "Scroll through a real Premium page" (owner, 2026-11-28)
Built (not on staging): `src/components/salesmanLanding/PageVideo.jsx` under the plan tour, in a browser-window frame; video
`public/for-salesmen/premium-page-scroll-v2.mp4` (0.75 MB, 16.3 s, 1280x800, loads only when scrolled near). Recorded at DESKTOP size from
the live data of `/s/premiummotors?brand=perodua` (owner: desktop, Perodua only), `tools/page-video/record.cjs`.
  Hero = the business card with Perodua cut-outs on the ring (`HERO=card:perodua`, a recording-only override: the live page's own
  hero setting is still the big photo).
  How to buy, Handover day + photos, FAQ, Promos, Delivery and Recently sold are SAMPLE content (`EXAMPLE=1`, owner's call), each
  stamped "EXAMPLE" in the video, and the caption says so. Handover "photos" are the page's own Perodua car photos, no people.
- [ ] The bio ("Selling Recon Toyota Alphard...") and the "Recon imports" tag on premiummotors are account settings, not Perodua.
  Once the owner changes them, re-record as `-v3` (v2 was never on staging, so it was overwritten in place).

## DMS-GAP: dealer DMS gap audit follow-ups (2026-11-27/28) - on staging, NOT on production
Built this session (all on staging, see the handoff): chassis rule (one live car per chassis per dealer),
COSTS-1 cost list per car (Owner tab + Stock tab Costs pop-up + Bills to pay), break-even warranty note,
Accountant net profit no longer counts commission twice, mini page owner buttons, poster MP4 duration.
Live DB: `20261127a` and `20261127b` APPLIED 2026-11-28 00:2x MYT (probed in rolled-back transactions).
- [ ] Apply `20261128a_move_old_costs.sql` (moves 7 old repair/ad rows into car_costs; one orphan repair row
  on a deleted stock record stays). The tool asks to confirm deletes: confirm the prompt. After midnight MYT.
- [ ] Production release of the above (owner's "ship tonight").
- [ ] Then: drop `recon_jobs` / `ad_spend` reads from `lib/carCosts.js` and the old tables (one migration).
- [ ] Bill photo on a cost (needs a private storage folder).
- [ ] Next DMS step: stock status ladder (in transit, in repair, ready...) + movement history.
- [ ] Accountant GP is the sale-time GP (no holding/transfer/admin/warranty): make it read carPnl (one engine).
- [ ] `stock_units` has three unused chassis columns (`chassis_number`, `vin`, `vin_number`): retire.

## PHOTO-MARK 2: logo on car photos (owner, 2026-12-09) - on the session branch `ccr-315f8575-fy8f9u`, NOT on staging
- [ ] Migration `20261209a_photo_brand.sql` QUEUED (after midnight, nobody live): `get_photo_brand(slug)` = dealer storefront logo on a dealer car, a Premium seller's own `logo_url` on their car, nothing for Lite / lapsed / model cards. Until it runs, `/api/photo-mark` falls back to dealer-only (no seller logos yet). Verify afterwards: `select has_function_privilege('anon','get_photo_brand(text)','execute')` and `select get_photo_brand('<a dealer car slug>')`.
- [ ] The vyth dealer's storefront logo is a desktop screenshot, not a logo: replace it before this goes live, or every vyth car's first photo shows it.

## SIGNUP-1128: sole-seller signup redo (owner, 2026-11-28) - on the session branch, NOT on staging
- [ ] `src/pages/SalesmanOnboarding.jsx` restyled light, 5 steps (the review/"Activate account" step is gone: "Create my page" is on the page step), no payment wording; the brand box is removed, the page username IS the public name; `dealership` now saves the username, not the legal name.
- [ ] Migration `20261128b_public_seller_name.sql` QUEUED (after midnight, nobody live): public readers (`get_salesman_by_slug`, `get_salesman_by_id`, `get_new_model_advisors`) return the username in `full_name` for a solo seller (dealer_id null), so the page, Google title, share card and advisor list stop showing the legal name. Verify afterwards with `get_salesman_by_slug('sirhonda')`.
- [ ] Not done: restyle `LeadAlertsStep` (last screen), sole-seller trial-ended screen, dealer expired screen + DB lock (see the audit in the session summary), old sellers' `dealership` may still hold a legal name.

## DMS-GAP: dealer DMS gap audit follow-ups (2026-11-27/28) - on staging, NOT on production
Built this session (all on staging, see the handoff): chassis rule (one live car per chassis per dealer),
COSTS-1 cost list per car (Owner tab + Stock tab Costs pop-up + Bills to pay), break-even warranty note,
Accountant net profit no longer counts commission twice, mini page owner buttons, poster MP4 duration.
Live DB: `20261127a` and `20261127b` APPLIED 2026-11-28 00:2x MYT (probed in rolled-back transactions).
- [x] `20261128a_move_old_costs` APPLIED 2026-11-28 02:1x MYT (car_costs 7 rows, 1 orphan repair row left). Released to production 2026-11-28 with the rest of staging. Delete these two lines next session.
- [ ] Then: drop `recon_jobs` / `ad_spend` reads from `lib/carCosts.js` and the old tables (one migration).
- [ ] Bill photo on a cost (needs a private storage folder).
- [ ] Next DMS step: stock status ladder (in transit, in repair, ready...) + movement history.
- [ ] Accountant GP is the sale-time GP (no holding/transfer/admin/warranty): make it read carPnl (one engine).
- [ ] `stock_units` has three unused chassis columns (`chassis_number`, `vin`, `vin_number`): retire.

## NEWS-1: "Premium has a new look" pop-up (owner, 2026-11-26) - waiting on the owner's GIF
- [ ] Owner records the business card ring on staging, makes a GIF, sends it.
- [ ] Save it as `public/news/premium-new-look.gif`, flip `NEWS_READY = true` in `src/components/news/PremiumLookNews.jsx`, ship with the prod release.
- Once per account (`starter_tasks.news_premium_look_1`). Lite: 7-day trial button only when the trial is unused. Preview any time with `?news=1`.
- Not shown in the linked-salesman panel (Salesmanpanel.jsx).

## DASH-TEST: dealer dashboard click test (2026-11-16/17) - fix list, launch score 6.5/10
Done 2026-11-17 (staging, screenshots on mock data): 4 print blocked, 5 onboarding save, 6 confirmations
(price, sold, assign, delete; price now refuses a 0-row save), 7 export error, 10 AI import takes .csv, 13 header tap areas 40px, 3 owner switches staff on/off: migration `20261117a` APPLIED 2026-11-17 09:5x UTC (owner "do it now", nobody live) and
probed in a rolled-back transaction (off -> manager locked out; manager can't switch; back on works; other dealer's staff
refused; signed-out refused); app side on staging,
12 the 6 unchecked manager switches are hidden,
2 Mark as Sold asks who bought it with no default and no way past it (lead on the car / a new walk-in buyer / sold
elsewhere), one helper `dashboard/closeSale.js` for Listings AND the Stock tab (the Stock tab used to drop the pick);
probed on the live DB in a rolled-back transaction: walk-in lead -> won -> car sold, 1 customer, 8 handover steps,
9 AI import page + its steps + the guide are light,
8 Edit Slide pop-up is light (premiumLight, badge = grey pill + coloured word), portalled with Back; Save no longer greys
out after a failed try and scrolls to the first error,
11 car drawer + Add Lead portalled with scroll lock (drawer on layer 45, under its own 50 pop-ups); Add Lead's Back asks
before losing typing (LeadsPage registered Back for it too, which skipped the question; removed),
1 Add car saves again (CarForm's pop-ups on one layer, `FORM_POPUP_Z` 12000, above the 9000 / 11000 hosts; proven before/after in the browser),
(`enforced: false` in permissions.js; saved values kept; flip to true once the app AND `dealer_can` check one).
Every tab, pop-up and Settings section clicked (~450 clicks, mock data, desktop + 375px phone), 12 filled-in
forms, ~20 owner/manager writes probed on the live DB in rolled-back transactions. No crashes, no console
errors, no sideways scroll. Core loop (lead -> won -> sold -> handover -> customer) passes on the live DB.
With items 1-4 fixed: about 8.5/10. Test scripts lived in the session scratchpad (gone with the container).

**Must fix before launch**
- [ ] 2b. DATA REPAIR, owner call (the code half of 2 is DONE 2026-11-17): 23 dealer cars are sold with no won
  lead. 11 are `sentimas` (sold Mar-Jul 2026, before any buyer picker existed), 12 are the platform's own dealer on `vyth`
  (looks like the owner's test dealership; 4 of them had an open lead on the car). Query: status='sold', no lead
  with stage won/closed_won on the car, dealer/owner accounts. Per car: attach the buyer (win their lead) or leave
  it as sold elsewhere. Nothing is changed until the owner says which.

**Should fix (small)**

**Still to test on staging (needs Vercel, could not run locally):** AI import's real analysis
(`/api/ai-messages`) with one real .xlsx and one real .csv.

**Checked and fine:** commission RM600 -> 0 (old TODO line) not reproducible: both add paths send 600 and the
live DB keeps it through insert + stock update. CSV import, Market demand, Studio templates/save, Storefront
slides, handover checklist, customers, documents, every Settings save, permissions, manager view (all tabs load,
Storefront owner-only, money follows `view_gross`), undo sale, sold-car guard, assign, delete = archive.
## LISTING-60S: add a car in about 60 seconds (owner, 2026-11-13)
**Step 1 DONE on branch `ccr-10a569de-elelji`, NOT on staging yet:** fast lane in `CarForm.jsx`
(`fastLane`, `nextNeededStep`): after a stage the form jumps to the next stage with a REQUIRED gap,
else Review; `QuickSteps skipSummary`; the Used/Recon/New answer is not asked twice
(`QuickCarFlow conditionChosen`); "Location" is a required screen. Measured in a mocked run:
22 -> 14 gestures, 18 -> 10 screens, saved payload identical (status `pending_approval` kept).
Test on staging with a real phone first: stages 3 and 5 are no longer walked, only reachable from the step dots / Review Edit.
**Step 2 (not built): AI reads the photos** (brand, model, colour, odometer, variant badge) and pre-fills the
Car stage for the seller to confirm. Needs: a new `ai-proxy` feature key with image input (diff the
DEPLOYED function against the repo first), photo URLs accepted only from the caller's own `car-images`
folder, output validated against `CAR_DATA`, a per-seller daily cap. Do NOT send the geran to the model
(owner name + IC): PDPA call is the owner's. Open owner call: make "What did it cost you?" optional at listing time.

## SHOOT-1: guided photo flow, facts typed beside the photo (owner, 2026-12-03)
Idea from the owner's Tuesday dealership shoots: a shot list in the app, and at the shots that show a fact (plate, VIN, odometer, each
tyre) the seller types that fact right there, so the form is half filled when the photos are done. All account types except buyer.
**Mockup: https://claude.ai/artifact/6nH6CNtL4kG1kLBKatSHKZ (six screens, mock data).** Rules agreed:
- It writes into CarForm's one `form` state (new way to do the Photos step), never a second form: the duplicate plate/VIN checks and the
  VIN decode (`vinDecode.js`) stay the only copies.
- Plate / VIN / odometer close-ups are DATA shots: they fill the form and never enter `images` (a public VIN or plate photo is what
  someone needs to clone a listing, see `count_other_dealer_vin_plate`). Geran and IC are never in this flow.
- Phase 0 = camera + shot list + per-shot field + draft saved after each shot, no OCR. OCR (Tesseract.js or ONNX) only later as a
  suggestion the seller confirms, after a benchmark on real phone photos. Server AI vision stays parked (LISTING-60S step 2, PDPA).
- DB: `car_listings.tyres` jsonb, shape checked by `_tyres_ok()`: migration `20261203d_listing_tyres.sql` QUEUED, not applied (daytime).
  Apply after midnight MYT with nobody live, then run its verify queries. It does NOT touch `public_car_listings`: showing tyres to buyers
  is a second migration built from the LIVE view definition (the older file is stale), plus the car page row.
- Open owner calls: (1) keep data shots privately for review, or discard after filling; (2) tyres public on the car page (leaning yes).
- Check before ship: the re-encode in `compressImage.js` strips EXIF GPS (believed, not verified).
- **Phase 0 BUILT 2026-12-03, not on staging:** `src/components/shoot/` (ShootFlow, useCamera, ShotGuide), `src/utils/shotPlan.js`, `tyres.js`,
  `uploadCarPhoto.js`; CarForm Photos step has "Shoot with guide" (new listings only). Quick = 15 required shots, Full = + 14 optional.
  Tested: `npm run test:tyres test:shot`, plus a Playwright walk with a fake camera (13 uploads, plate + VIN photos never uploaded).
  Tyre shots + the `tyres` save stay OFF until `DB_TYRES = true` in `src/utils/tyres.js`, flipped the night `20261203d` is applied (same release).
  Known: VIN decode auto-runs only for Premium; no per-flaw note (DamageMap marks have none); photos still uploading are lost if the flow is
  closed; the camera screen needs landscape (portrait shows "turn sideways"). Not yet tried on a real phone: do that before shipping.
  Canvas re-encode in capture strips EXIF GPS for camera shots; `compressImageFile` fallback on error may keep it.
- 2026-12-03 round 2 (owner tested staging): the in-app camera never started because `vercel.json` sent
  `Permissions-Policy: camera=()`, which blocks the camera on our own pages; now `camera=(self)`. Guides are solid sedan
  wireframes with a "where to stand" map + one-line tip per shot (`ShotGuide.jsx`, `shoot.where.*`); sideways = full-height
  viewfinder with the shutter on the right; blocked camera = steps + Try again, the phone camera app is only a small fallback.
- Round 3 (owner phone test): the shutter was greyed while the phone was upright (a "turn sideways" rule) though the preview was
  already a 4:3 wide box. Rule removed: the saved photo is the centre 4:3 of the frame = exactly the preview, either way up. The
  viewfinder carries the outline ONLY; name, Required, map and tip sit in the blank space (above it upright, left of it sideways).
  Photos are grabbed from one hidden video kept for the whole shoot (`grabRef`, useCamera.js): the on-screen preview is remade each
  screen and was sometimes frameless at the tap, which made the shutter do nothing.

## DMS-AUDIT: dealer dashboard audit (2026-11-08) - read this, it is short
**Restructure plan + 2026-11-09 handoff: `docs/DEALER_DASHBOARD_PLAN.md`** (15 tabs -> 6, duplicates, broken links; branch `ccr-10f2178f-k01t0b` not on staging; team-health migration `20261110a` queued).
Full report stays OUT of this public repo until part 2 is fixed (it shows how to break in).
Ask Claude for it; it was in the session scratchpad, `audit/00-SUMMARY.md`.

**1. DONE 2026-11-08 (applied by the owner, verified): cost price off the public car view, handover steps / lead-car / loan-dealer guards, AI cap write rights dropped.** Migration `20261109a_dms_tier0_security.sql`.
   Still to do from part 1: `vin_number` raw in `public_car_listings`. Fix APPLIED 2026-11-09 06:02 UTC:
   `20261109k_mask_vin_public_view.sql` (verified: 116 cars, 0 unmasked) (same mask as `maskVin`, server side; dry-run 62/62 match, 0 unmasked).

**APPLIED 2026-11-09 06:00-06:02 UTC (owner "apply all now", nobody live):** `20261109h`, `20261109j` (admin contact off the public view, search_path, report FK SET NULL), `20261109k`.
Still waiting: `20261109l` login throttle grants: only after the branch's `api/auth-throttle.js` is on
production, or sign-in pages lose the throttle (they fail open, sign-in still works).

**2. Before ANY dealership goes live:**
- [x] DONE 2026-11-08: 7 money tables (deal_financials, commission_rules, expense_entries,
      month_close_checklist, ad_spend, dealer_cost_settings, dealer_goals) are dealer + accountant only
      (`can_see_dealer_money`, migration `20261109b`). Tested per role.
- [ ] Cost on `car_listings`: batch 4 below. Still open: the dealer's Telegram bot token (move
      to its own table) and `dealer_products.cost_price`.
- [ ] CODE DONE 2026-11-08, NOT on staging yet, not build-tested (npm blocked in this session): Delete archives the
      car (`handleDelete`); AI Manager, CRM AI coach and dealer AI chat work again (`callClaudeChat`,
      `src/lib/callClaude.js`); assigning a lead sets `salesman_id`; linked staff follow the dealership's
      subscription (`useSubscription.js`). Test on staging first.
- [ ] CODE DONE too (same caveat): Mark sold has a "Who bought it?" pick (`MarkSoldModal`), a won deal
      cannot be moved back (`LeadDrawer.handleStageChange` offers Undo sale).
- [ ] STILL OPEN: Deactivate staff needs a SECURITY DEFINER
      function (DB change, after midnight); Add to Stock / import loses the purchase price; no alert for an
      unassigned booking.

**3. Later:** lists stop at 1000 rows, fake "saved" toasts, UTC months, two profit numbers per car.

**4. Fix batches (diagnosis kept out of the repo like the audit; ask Claude, one migration each, after midnight). Same audit as above: ONE list, do not start a second.**
- [ ] Batch 1 lock-down: `supabase/migrations/20261109c_dealer_lockdown.sql` APPLIED (live DB check 2026-11-09: `can_see_dealer_stock` present). Needs
  `20261109b` (applied). Salesmen read/edit only their own leads + see the unassigned pool; `stock_units` =
  dealer/manager/accountant (`can_see_dealer_stock`), salesmen use `get_dealer_stock_basic()`
  (`src/lib/stockBasic.js`, falls back until applied); issued documents read-only; the two `car_listings`
  -> `stock_units` sync triggers run as definer so a salesman's price edit or sale still reaches stock.
  After applying: probe as a linked salesman (own leads + pool, 0 `stock_units` rows, RPC returns rows).
- [ ] Batch 2 sale integrity: `supabase/migrations/20261109d_one_win_per_car.sql` APPLIED (`trg_lead_one_win` live 2026-11-09)
  (after 20261109c). Trigger `trg_lead_one_win` refuses a second Won (`car_already_won`) or a second
  deposit (`car_has_deposit`) on a car, model cards excepted. Cleanup keeps the earliest win per car:
  Cullinan 67b534ce loses 2 later wins, audit Vios f6e45cc9 loses 1 (moved to lost, their customer +
  handover rows removed, like undo_car_sale). Client: `confirmCloseSale` (LeadDrawer.jsx) no longer
  writes the car or stock; the picked closer goes on the lead's `salesman_id` so the trigger credits them.
  Done after (owner, 2026-11-08): a won deal no longer marks the car's other leads lost on the dealer
  side; they show "Car sold by another seller" on the board card (LeadGridCard), in LeadDrawer (Offer
  another car = car search + WhatsApp draft, Mark lost = 'CarSold') and in the linked salesman panel
  (CarSoldLine). Lite/Premium handleMarkWon no longer write the car (the trigger does). NOT click-tested.
- [ ] Batch 3 one profit figure: APPLIED (`stock_recon_effective` live 2026-11-09; `supabase/migrations/20261109e_one_profit.sql`,
  apply after 20261109d; dry-run on a local Postgres passed). `stock_units.gross_profit` = THE
  figure (sold only); recon = larger of estimate and jobs (`stock_recon_effective`, client
  `src/utils/reconCost.js`); deal_financials copies costs + deposit and its GP takes commission;
  plate + buy price on new units; `gm_pnl_snapshot` money roles only + reads the stored GP.
  After apply: AccountantPanel overview reads `recon_actual` (not before: the column 400s).
  Left: handover fees / ad spend stay in the P&L modal only; deal row commission can still be
  edited apart from the car's (batch 6 Deal record).
- [ ] Batch 4 dealer cost on the stock record only: APPLIED 2026-11-09 03:45 UTC as `20261109fg`
  (`supabase/migrations/20261109f_dealer_costs_off_listing.sql`, apply after 20261109e; dry-run
  on a local Postgres passed). Dealer cars' `purchase_price` / `base_price` / `recon_cost` on
  `car_listings` are emptied and kept empty (`trg_zz_dealer_costs_off_listing`); a new car hands
  its cost to `auto_create_stock_unit`; a dealer-side CarForm edit moves the cost to stock, a
  salesman's is dropped. Solo sellers keep `base_price`. Activity log + `gm_exception_alerts` =
  money roles. Screens: TeamTab gross reads stock (DashboardPage `fetchSoldPerSalesman`), Listings
  Mark sold gets the stock cost, CarForm edit fills "Your cost" from stock and does not require it
  on a dealer car, the "Add to Stock" prompt after a new car prefills from stock and upserts (it
  inserted a second row, hit the unique listing_id and lost the typed cost, silently).
  Owner call: the dealer-side `admin` role loses the activity log (dealer/manager/accountant keep it).
- [ ] Batch 5 screen fixes: ON STAGING 2026-11-09, not click-tested. Appointment times from the
  dealer drawer + CRM bookings were saved as UTC (3pm showed as 11pm); now `localInputToIso`
  (`src/utils/myDay.js`). "Appointments today" counted every future booking from the UTC date; now
  the Malaysian day, no cancelled/no-show (`malaysiaDayBounds`, OverviewTab). AddCarForm refuses
  year outside 1960..next year, mileage 0..2,000,000, cc 0..10,000. A draft document prints
  "DRAFT, not issued" instead of "Date: -". Deposit receipt term 3 no longer says the 5% fee is
  "as per the Consumer Protection Act 1999" (the Act sets no such fee, checked 2026-11-09).
  Still open: a lawyer to read the deposit terms (is a 5% fee fair under CPA Part IIIA unfair
  terms?), and a DB CHECK for year/mileage (other forms write those columns too).
- [ ] Batch 6a agreed price + discount approval: APPLIED 2026-11-09 03:45 UTC as `20261109fg`
  (`supabase/migrations/20261109g_deal_agreed_price.sql`, after 20261109f; local dry-run passed,
  incl. a NULL-safety hole it caught in the caller check). `leads.agreed_price` (asking price if
  none typed) goes to `car_listings.sold_price` + `customers.selling_price` in the won trigger.
  Owner: approval only OVER a limit (`dealer_cost_settings.discount_limit_amount` / `_pct`, off by
  default, set in Settings > Costs). `close_deal_at_price` closes or files a
  `deal_price_approvals` request (push to the dealer); dealer or manager `decide_deal_price`
  (approve = the deal closes; push to the salesman). `trg_ab_lead_win_price` enforces it on any
  write. Screens: LeadDrawer close panel asks the price + shows the waiting request with
  Approve / Not approved; Mark sold sends its price; the linked salesman's Won opens an
  "Agreed price" sheet (Salesmanpanel `renderWinPriceModal`); Overview alert "N prices waiting
  for your OK". All fall back to the old close until the migration is applied. Not click-tested.
- [ ] Batch 6b payments (owner: salesman logs, dealer/accountant confirms; only confirmed count +
  get a receipt): payments rows under `deal_financials`; total received / balance by trigger;
  `leads.deposit_*` + `car_listings.deposit_amount` become copies; receipts numbered per payment
  and filled from the deal (no retyping in DocumentsTab).
- [ ] Owner: should a stock-controller role see costs too? (today dealer, manager, accountant)

## LINKED-PREMIUM: salesman under a dealer gets Premium + dealer connections (owner, 2026-11-11)
Rules: CLAUDE.md "Salesman under a dealer = Premium + dealer connections". All on branch
`claude/fervent-edison-jgyfd2`, NOT on staging, not click-tested (no linked test account in the session).
- [x] Opt-in linked mode in SalesmanPremium (`/salesman-premium?linked=1`), dealer-scoped data,
      Incoming (claim), Dealer cars (feature/unfeature), Team, agreed price + approval on a Won,
      dealer cars protected (status/edit/delete/add-ons), solo-only settings hidden, view_commission.
- [ ] Owner: sign in as a linked salesman with the full plan on staging, open
      `/salesman-premium?linked=1`, walk every tab; send screenshots of anything wrong.
- [ ] Then: route linked salesmen to Premium by default (`postAuthRoute`, `push_home_path` in the DB,
      Premium gate), then delete `Salesmanpanel.jsx` and its help page. Not before the test above.
- [ ] Still in the old panel only: the Loans calculator/applications flow (Premium uses Loan check),
      the per-lead deal sheet link. Decide keep or drop when testing.
- [x] Chat ref: done 24 Dec 2026 (`supabase/migrations/20270104a_chat_credit_and_alert_rule.sql`);
      `src/hooks/useChat.js` passes `p_ref_slug: getRef()`.
- [ ] Owner call: a `?ref=` beats the dealer's exclusivity lock in `resolve_lead_salesman` (rule 1
      before rule 2), so rep B's link can take a lead on a car locked to rep A. Keep or swap the order?
- [ ] Owner call: "Read chat" on an unclaimed Incoming lead shows the buyer's messages and phone to
      every rep before anyone claims. Keep, or show the car + time only until claimed?
- [ ] Owner call (needs a lawyer, see chat 2026-11-11): count window-sticker scans without the
      analytics cookie? Today only visitors who accept the banner are counted (0 so far).

## PRICE-1: founding price + Premium featured + yearly + Done for you (built 2026-11-03)
- [ ] Owner: review on staging, then ship. Copy reads "Founding price for the first 10 sellers,
  yours for as long as you stay. After that, RM49" (EN + BM).
- [ ] When the 10th seller pays: set `price` 49 for new sellers AND keep founders on 35. Needs a
  founder flag (or `subscription_payments` amount) before then, plus `plan_config` in the DB.
- [ ] Yearly RM390 + Done for you RM99 are on the cards (owner "yes to all", 2026-11-03). A Done
  for you buyer = owner sets up page + first 10 cars + their posters BY HAND, then logs RM99 in
  the console. If it sells, decide whether it stays monthly or becomes a one-off setup fee.
- [ ] SA Studio teardown: sastudiox.my is blocked in this cloud session's network list; allow it
  or send screenshots.

## OPS-PURGE: nightly account purge — re-checked 2026-11-09, the job works
- Finding: the Nov 3 alarm was most likely a false one. The purge removes accounts deleted MORE than
  30 days ago (`purge-deleted-accounts/index.ts` cutoff); the Oct 5-8 accounts were 26-29 days old
  on Nov 3. Runs on Nov 2 and Nov 8 answered 200 (auth fine) with no delete errors logged. The only
  blocking foreign key is `listing_reports.resolved_by -> profiles` (NO ACTION).
- [ ] Deploy the repo version (owner's go): adds `notify_ops` alerts (key `err:account_purge`) on
  any failure, one summary log line per run, and `?dry=1` (lists what is due, deletes nothing).
  Then call it once with `?dry=1` to prove the path end to end.
- `iskandar` deleted their own account on 2026-10-31; owner (2026-11-09): let the purge wipe it
  on the 2026-11-30 run as normal. The earlier "kept on purpose" note is void.
- [ ] Fix `listing_reports.resolved_by` FK to ON DELETE SET NULL (a deleted admin who resolved
  a report would block their own purge). Low priority; next migration slot.

## LAUNCH-1212: money before the 12 Dec ads (owner's birthday) — planned 2026-10-31
Owner: Supabase Pro in ~2 days; at least RM200 on ads around 12 Dec; the old domain renewed
for another year.
- [ ] **Convert the 2 real Premium trials FIRST** (owner, 2026-10-31: of the 5 non-owner
  trials only 2 are real; the others never signed in after the setup email). ZERO real
  payments (2026-11-03: the one logged RM35 was the owner's own `airymotors` test, row deleted). Owner WhatsApps both before their end date; IDEA-26 step 1 (what to do per
  car + Share button) is the build that gives them a reason. Note: `last_sign_in_at` cannot
  tell real from not, the owner signs in as console-made sellers to add their cars.
- [ ] **LIVE-BASIC: Lite's Live presenter cut to basic (owner, 2026-11-01). BUILT, NOT on staging/live.**
  Both real trials use ONLY the Live calculator, and Live was fully free, so ending the trial
  cost them nothing. Lite now gets one car + deposit + monthly + tenures; Budget/Viewer, Docs,
  rebates, insurance+NCD, totals, salary guide, colour, car list are Premium (rules: CLAUDE.md
  "Lite vs Premium split"). Owner: tell the 2 trial sellers BEFORE their trial ends, and tell
  existing Lite sellers on WhatsApp, or the first they hear of it is mid-live.
- [ ] **PUSH-ONBOARD: notifications are the LAST signup step, required to finish (owner,
  2026-10-31). Part 1 BUILT 2026-10-31, on staging, NOT live:** `LeadAlertsStep`
  (`src/components/onboarding/`) is the last screen of BOTH the signup wizard
  (`SalesmanOnboarding.jsx`) and the set-up email page (`SalesmanSetup.jsx`). iPhone does
  not wait for the home-screen open (that app has its own login, so it cannot finish the
  same step); the dashboard's required strip asks again in there. Part 2 BUILT same day:
  the same screen gates Live presentation (`openLive`, SalesmanProfilePage.jsx), which is
  where existing sellers spend their time, so it doubles as the ask for existing accounts. Measured 2026-10-31: ZERO real sellers have a push device; only the owner's
  two accounts do. So every buyer message to a real seller reached them by email at best.
  Step = one big "Turn on lead alerts" button -> browser prompt -> done. Where the browser
  physically cannot do it, the step changes instead of trapping them (a hard gate with no
  way out loses the signup):
  - iPhone in Safari, app not on the home screen: web push only exists for installed apps
    (iOS 16.4+), so the step shows "Add to Home Screen", and finishing waits for the first
    open from the home screen (progress kept on the account).
  - In-app browser (Instagram / Facebook / TikTok, i.e. where the ads will land): push does
    not exist there; step = "Open in Chrome / Safari" with the link copied.
  - Permission already BLOCKED: the browser will never ask again; show how to unblock it in
    settings, and only here allow "finish anyway" (email backup `notify-seller-unread` covers).
  Reuse `usePushNotifications` (it owns every browser trap), never a new permission path.
  Existing sellers: the `required` strip already sits on every seller surface; it clearly
  is not enough, so also consider a one-time full-screen ask on next open.
- [ ] **Switch to drevo.my in NOVEMBER, before any ad money** (BRAND-1). In one go, not
  bit by bit: Google handles a clean 301 move; a half-moved site is the risky version.
  Search Console Change of Address for each domain variant; keep the old domain redirecting
  well past Google's 180-day minimum. Gotcha: logins, saved cars on the device, the
  home-screen app and push notifications belong to the OLD domain in the browser, so every
  user signs in again, re-adds the app and turns notifications back on. Cheap with ~7
  sellers, painful at 70: one more reason to do it now. Also Google sign-in origins
  (`ID_TOKEN_ORIGINS` + Google Cloud), Supabase auth redirect URLs, edge CORS,
  `<sub>.old-domain` storefronts. After midnight, nobody live.
  **Step 1 (both domains side by side) started 2026-11-01.** Done: drevo.my nameservers
  -> Vercel (owner, Hostinger); `drevo.my`, `www.drevo.my`, `*.drevo.my` on the Vercel
  project; code accepts both (`OWN_DOMAINS` in `src/config/site.js`, both CORS files,
  storefront detection in api/og.js + api/sitemap.js; sitemap + robots always print the
  canonical domain). Canonical stays the old domain until switch night.
  **Step 2 (the switch) SHIPPED 2026-11-05 02:45 MYT, #578 (b74b8c5).** `ROOT_DOMAIN =
  "drevo.my"`; `vercel.json` `redirects` 301 old-domain, www.old-domain and `<sub>.old-domain`
  to the same path + query on drevo.my (`/api/*` not redirected); www.drevo.my -> drevo.my;
  old name -> Drevo in copy. The 8 browser-called edge functions were redeployed with drevo.my
  CORS on 2026-11-04 (deployed code kept as-is). Still open: owner does Search Console
  Change of Address + submits https://drevo.my/sitemap.xml, Supabase Site URL + redirect
  URLs, Google OAuth origins; emails moved to @drevo.my 2026-12-13 (code, legal, DB support_email,
  notify-chat-unread v7 / notify-seller-unread v4 / notify-price-alerts v25 send from alerts@drevo.my; owner: Supabase
  SMTP sender + Site URL, RESEND_FROM_EMAIL + SITE_URL secrets, inbound forwarding); edge-function email links still
  say the old domain (they 301); logo files (AI-search thread).
  DONE 2026-11-02: Vercel DNS zone on, Resend records added (DKIM, rsend, send, DMARC), owner did Supabase redirect URLs, Turnstile, Google origins, Resend. `https://drevo.my` added to `ID_TOKEN_ORIGINS` default.
  Owner, before testing on drevo.my (done, kept for reference): Supabase Auth > URL Configuration, add
  `https://drevo.my/**`, `https://www.drevo.my/**`, `https://*.drevo.my/**` to Redirect
  URLs (Site URL unchanged); Cloudflare Turnstile widget, add `drevo.my` (sign-in is
  blocked there without it, `src/hooks/useAuthCaptcha.js`); Google Cloud OAuth client,
  add `https://drevo.my` to JavaScript origins (then Claude sets VITE_GOOGLE_JS_ORIGINS);
  Resend, add + verify drevo.my (DNS records go in Vercel, not Hostinger).
  SHIPPED to prod 2026-11-02 (#571). Edge functions redeployed with drevo.my in
  `_shared/cors.ts`: `chat-assist` v4, `ai-proxy` v24 (deployed code kept as-is, verified
  from SQL: drevo.my and the old domain both echoed). Still on the old list (the old domain only):
  send-telegram, send-push, invites, send-document, import-drive-images,
  send-signup-reminder (deployed matches repo by timeline, safe to redeploy), plus
  `delete-account` and `create-salesman`, whose REPO is AHEAD of deployed (undeployed
  changes from #412/#472 and #552): review those diffs before redeploying either.
  All must be done before switch night.
  Step 2 (switch night): ROOT_DOMAIN = "drevo.my", rename old name -> Drevo text, senders
  -> @drevo.my, 301 every the old domain host to the same path on drevo.my, Supabase Site URL
  + email templates, Search Console Change of Address. Optional: carry sellers' login
  across once (authHandoff pattern), needs the owner's OK.
- [ ] **Ads (RM200): to SELLERS, not buyers.** 78 cars cannot hold a buyer campaign, and a
  seller is the one who pays. Meta (FB + IG), Click-to-WhatsApp to the owner (a human
  answers, 5 sign-ups beat 200 clicks), BM video of the Live presenter (free on Lite, the
  hook). Malaysia benchmarks (agency data, rough): ~RM0.84 per click, RM15-65 per lead,
  so RM200 = roughly 3-10 real conversations. Run 7-10 days at RM20-30/day, not one day:
  Meta needs days to learn. Avoid 12.12 itself (sale days are commonly reported to push
  ad prices up), launch a few days before. Meta adds 8% service tax on Malaysian accounts.
  Free channels at the same time: Proton/Perodua SA Facebook groups, TikTok.

## SEO-PLAN: six-part SEO plan — scoped 2026-10-31, nothing built yet
Source: six "SEO screenshots" the owner saved (Lawrence Hitches / hawkacademy.co).
**Owner's call: the name change (BRAND-1) comes FIRST.** Content + on-site work
moves to drevo.my with the 301s; business listings and profiles do not, so anything
outside the site is done once, as "Drevo", on switch day. The "AI visibility =
(O x U x R x C) / S" formula in the screenshots is that author's branding, not a Google
metric; the real anchors are Google's information-gain patent (US 11,354,342) and
Google's own line that AI Overviews need no special optimisation.
- [ ] **SEO-0 (owner): Google Search Console.** Is the old domain verified? Add drevo.my as
  its own property on switch day and file a Change of Address. Every "measure" step
  needs GSC data; Claude cannot see it.
- [ ] **SEO-1 (Claude): FAQ + answer-first pass on the articles.** Only 5 of 17 files in
  `src/pages/articles/` carry FAQPage markup. Add a real FAQ (the sub-questions a buyer
  would ask before the main one) and open each section with the answer. Then
  `npm run articles:build` + bump `dateModified`. Owner checks the Malay facts.
- [x] **LOAN-SEO (2026-11-22, on staging): `/kalkulator-loan/:brand`** (Perodua, Proton, Toyota, Honda, BYD) for
  "kalkulator loan perodua", "kira loan myvi", "perodua loan calculator excel". Every variant's official price
  (`new_car_models`) + monthly on EIR, interactive calculator, Excel template link, SA CTA to /for-salesmen. One
  copy + maths file `src/utils/brandLoan.js` (`npm run test:brandloan`) shared by `BrandLoanPage.jsx`, `api/og.js`
  and the sitemap. Competitors (stereng.com, calculatormalaysia.com, hargaperodua.my) still quote flat rates.
  Next: link it from /calculator and the Excel article, then submit the URLs in Search Console (SEO-0).
  Round 2 (owner: "longer, like stereng"): per model `modelGuide` (picks by RULE over `specs`: cheapest, cheapest
  with AEB, most added items per RM1,000, top; step-ups incl. gearbox from the variant name, engine, airbags;
  yearly road tax / insurance / fuel estimates; 35% salary guide) + `loanSections` (formula, deposit, tenure,
  salary, flat vs EIR, documents from `liveCopy.js`, buy safely). ~2,400 words on Perodua with only 2 models' specs.
- [ ] **SEO-2 (Claude, owner picks the topic): one topic hub, wired.** Recommended:
  car loans in Malaysia (buyers search far more than salesmen). Pieces exist:
  `FlatRateVsEirArticle`, `AktaSewaBeli2026Article`, `KiraLoanKeretaExcelArticle`,
  `/calculator`. Missing: one hub page linking them, links back from each, gap articles.
  New page = crawler entry in `api/og.js` + sitemap + `docs/ARCHITECTURE.md`.
- [ ] **SEO-3 (owner first, then Claude): first-hand stories.** 3-5 real deal stories
  ("buyer came in with X, bank said Y, we fixed it with Z"), voice notes fine. Claude
  writes them into the articles. Claude adds figures only we hold, totals only, never a
  buyer (e.g. common loan-check flags from `loan_checks`, median seller reply time).
- [ ] **SEO-4 (Claude builds, owner pitches): a data story for digital PR.** Base it on
  JPJ registrations (`data.gov.my`, IDEA-6, already refreshed by cron), not our own
  prices: ~70 listings is too few to be news. Claude builds the data page + drafts the
  pitch email and one follow-up (day 5-7, then stop). Owner sends it to 20-30 named
  reporters (Paultan, SoyaCincau, The Star Motoring...). Do it after SEO-2 so the
  coverage links into the hub. A person sends every email; never a blast.
- [ ] **SEO-5 (owner, ON SWITCH DAY, as "Drevo"): listings + free links.** Google Business
  Profile, Bing Places, LinkedIn, TikTok/IG/FB handles, journalist-request sites
  (Qwoted, SourceBottle, Featured), Malaysian car directories. Same name, address and
  phone everywhere. Never buy links, PBNs, link swaps or press-release blasts.
  Claude's half: one Organization schema with that same name/address/phone, and make
  the loan calculator a tool worth linking to.
- [ ] **SEO-6 (Claude): seller-side keywords before buyer keywords.** [2026-12-09: Photo angle built, `GambarKeretaJualanArticle.jsx` ("cara ambil gambar kereta untuk jual"); Follow-up angle = the existing `TemplateProspekSalesmanArticle.jsx` upgraded (3 more situations + FAQ), NOT a second article (would compete with it). Next: `/for-salesmen` copy + `KomisenSalesmanArticle` + `JadiSalesmanKeretaArticle`; submit the new URL in Search Console (SEO-0, owner).] A competitor
  write-up the owner pasted (2026-10-31, AI-generated, no real positions) said nobody
  leads salesman-tool searches yet ("aplikasi salesman kereta", "kira loan kereta",
  "komisen salesman", selling on TikTok Live), while "kereta terpakai" is Mudah/Carlist
  ground. Aim `/for-salesmen` + seller articles (`KomisenSalesmanArticle`,
  `TemplateProspekSalesmanArticle`, `JadiSalesmanKeretaArticle`) at those first: every
  seller who signs up lists cars, which are the buyer pages we lack.
- [ ] **SEO-7 (PARKED until volume): model + state pages** ("Myvi terpakai Selangor").
  Only when a model has several live cars in one state, switched on by count, same
  rule as the model hubs (no live cars = 404, never an empty page). Built now, most
  pages would hold 0-1 car and read as thin content.
- **The real limit is inventory, not SEO.** Baseline 2026-10-31 (`public_car_listings`):
  78 live used/recon cars, 23 models, 5 states, plus 37 new-car model cards. Re-run that
  count to measure growth. The same write-up was WRONG on these, so do not act on them:
  "English-heavy" (16 of 17 articles are Malay), "no model pages" (`/used-cars/:brand/:model`),
  "no vehicle schema" (`CarDetailPage.jsx` + `api/og.js` emit `Car`), "no sold handling".
  Its "Mudah = 45% of volume / 71% preference" figure has no source: never quote it.
- Order: SEO-0 + SEO-1 now (they survive the switch) -> SEO-6 -> SEO-2 -> SEO-3 ->
  SEO-4 -> BRAND-1 switch -> SEO-5. SEO-7 waits for inventory.

## REVIEW-1: listing review rules — part 1 built 2026-10-31, NOT on staging yet
Owner asked for automatic approve/reject. Scoped 2026-10-31; owner picked ONLY the
photo rule for now ("leave it at that").
- [x] 5 photos minimum for a new listing (`src/utils/listingRules.js`, read by
  CarForm + CarFormFast). An edit of an older car keeps its own count. Form only;
  no DB trigger yet.
- [x] Console Back steps through tabs (`/platform/:tab`), and console pop-ups
  (account record, suspend, delete, prospects, ID photo) close on Back.
- [x] Premium's quick add removed from Lite/Premium (owner, 2026-11-02: not safe for solo
  sellers; it saved straight to `available`, skipping review). Every seller car goes
  through CarForm (always review). `CarFormFast.jsx` stays only on the dealer dashboard.
  DB lock LIVE 2026-11-03 (`20261102c`, `trg_zzz_seller_car_review`; owner ran it in the SQL
  Editor): a salesman's car going live becomes `pending_approval` on insert and on
  pending/rejected/private -> live. Probed both paths as airymotors (rolled back).
- [ ] Parked (owner's call): geran/chassis rule by condition (95% of stock is recon:
  no Malaysian geran exists; 63 of 68 chassis numbers are JDM, not 17-char VINs),
  auto-approve for trusted sellers, a DB trigger so no form can skip the rules.

## PRIVATE-1: private cars, max 4 (was IDEA-25) — built 2026-10-30, on staging, NOT live
Seller `iskandar` (found us via ChatGPT) wanted cars only he sees, to work out cost. Owner: 4 per
seller. Code on staging; migration `20261030b_private_cars.sql` is QUEUED (with `20261030a`),
apply after midnight with nobody live. Until it runs (staging shares the live DB): the status
menu's Private silently does nothing (the old `update_listing_status` ignores the value and
returns no error, so the card snaps back on reload), while the form's "Keep it private" DOES save
a private car, just without the 4-car limit. Test both after the migration.
Open: CarFormFast (Premium quick add) has no private box; linked salesmen + dealers get none.

## INPUT-1: one phone rule + input limits — built 2026-10-28, on staging, NOT live
Owner: "on sign up a user can put in fake numbers with extra digits". Every phone box
had its own check (or none) and no Malaysian maximum. Now ONE rule, `src/lib/phone.js`
(`npm run test:phone`), and ONE box, `src/components/ui/PhoneInput.jsx`: fixed "+60",
whatever is typed or pasted after it is cleaned (a typed 0 / 60 / +60 is not counted
twice), cut at the longest real number, red when it cannot be real. All ~30 phone boxes
use it; api/enquiry, booking, waitlist refuse a bad number; api/whatsapp-lead drops one.
Malaysia only (owner + PDPA check: a +65 buyer brings Singapore's PDPA in too).
- [ ] Ship to prod (owner's "ship tonight"), with the two items below in the same slot.
- [ ] Apply `supabase/migrations/20261028a_input_limits.sql` (text length limits +
      car-docs file types; every current row fits). After midnight, nobody live.
- [ ] Redeploy `notify-price-alerts` from the repo (logs alert ids, not buyer emails).
      Deployed v21 was diffed against the repo on 2026-10-28: same code.
- [ ] 18 bad numbers already stored (8 leads, 7 appointments, 1 each customers, loans,
      enquiries, seller WhatsApp). Lead panels now say "Check this number"; nothing is
      deleted or guessed. The seller WhatsApp one: ask that seller.
- [ ] Review the ~129 SECURITY DEFINER functions anon can call (advisor list), one pass.
- [ ] Owner: revoke the Anthropic + remove.bg keys removed from Vercel on 2026-10-28,
      and switch on Supabase leaked-password protection.

## IO-1 / IO-2: disk IO is writes, not reads (2026-10-21)
DB 57 MB, cache hit 100%: every byte of disk IO is a write. IO-1 (shipping tonight):
guarded cron jobs (`20261021d_cron_diet.sql`), push re-save once a day, dead storefront
realtime subscription removed. See CLAUDE.md "Disk IO is WRITES here".
- [ ] **IO-2 BUILT 2026-10-24 (client on staging; DB `20261024a_realtime_broadcast.sql` QUEUED for the
  after-midnight slot; `20261025a` publication drop waits a few days).** Every live screen uses
  `src/lib/liveChannel.js`; until 20261024a is applied each topic is refused and falls back to
  postgres_changes (console warns "refused, using postgres_changes"). After applying: open a seller
  panel, send a lead / chat / booking from another device, check it appears live and the console shows
  no fallback warning; check `select count(*) from realtime.subscription` drops to 0 once tabs reload.
  Was: **IO-2 Realtime change polling** (`realtime.list_changes`, ~100k calls in 2 days, the
  single biggest DB cost) runs while any `postgres_changes` subscriber is connected. Replace
  the seller panels' subscriptions (Lite, Premium, Salesmanpanel, dealer dashboard: leads,
  notifications, enquiries, appointments, car_listings, chat) with Broadcast messages sent
  from DB triggers (`realtime.broadcast_changes`), then drop the tables from the
  `supabase_realtime` publication. Needs DB triggers + private-channel authorization
  (migration, after-midnight slot) and a careful click-through of every live-updating screen.
- **FREEZE 2026-10-22 (owner confirmed Disk IO 100%).** From ~21:00 UTC Oct 21: checkpoints writing
  4-8 buffers took 46-221 s, pg_cron "job startup timeout" (jobs 7, 12, 13, 17, 18), API 504s at 5 s
  (public_car_listings, /auth/v1/token, storefront RPCs). 24h API volume was only ~7.8k requests,
  so the writes are internal. Clue: checkpoint `distance=32768 kB` every ~5 min (~9 GB WAL/day on a
  57 MB DB): suspected archive_timeout segment switches, each tiny cron write forcing a 16 MB WAL
  segment to be archived. UNVERIFIED until the DB answers.
- [ ] **IO-4 Measure first (read-only, no freeze):** `show archive_timeout`, `pg_stat_archiver`,
  `pg_stat_wal`, cron runs per job last 24h (`cron.job_run_details`), `pg_stat_user_tables` top
  n_tup_ins/upd/del, `pg_stat_statements` by wal_bytes, `realtime.subscription` count. Confirm or
  drop the WAL-switch theory before cutting.
- [ ] **IO-5 Quiet cron — APPLIED 2026-10-22 ~02:10 UTC (owner: "apply it now"): appointment-reminder v19
  (look-back 20 min) deployed first, then `20261022a_cron_align.sql`. Remaining: compare the archive
  rate (pg_stat_archiver.archived_count per hour) against the 24/h measured before, then delete.** Measured: archive_timeout=2min,
  188 kB WAL vs 18 segments archived in 44 min. Was: `20261021d_cron_diet.sql` IS applied
  (job 12 went 4/h -> 2/h, job 3 2/h -> every 3 h, from ~15:00 UTC Oct 21, 6 h before the freeze); appointment-reminders (7) every 15 min instead of 5 WITH the edge function's look-back
  widened 10 -> 20 min (`supabase/functions/appointment-reminder/index.ts:42`) in the same change;
  same review for 17 (15 min), ask-viewing-outcomes (hourly 1-13), sweep-premium-lapses (18, hourly).
- [ ] **IO-6 Drop realtime on hidden tabs — BUILT 2026-10-22 (`src/lib/realtimeIdle.js`), on staging; owner
  click-test (leave a seller tab hidden 3+ min, send a lead, come back) then ship.** Was: disconnect realtime
  after a tab / phone is hidden 2+ min, reconnect + refetch on visible. Seller panels stay open
  24/7, and list_changes polling runs while any subscriber is connected. Do before IO-2.
- [ ] **IO-7 Freeze #3 (2026-10-22 18:38 UTC -> restart 00:08 UTC Oct 23).** Audit 2026-10-23 (read-only):
  - Onset was sudden with no change in OUR load: 17:00-18:30 UTC checkpoints wrote 2-31 buffers, cron
    runs took 0.2 s, ~1,000 API requests/h; at 18:38 PostgREST threads start timing out and at 18:44
    `SELECT count(*) FROM pg_settings` (pure memory/CPU, no disk) took 13.8 s. That points at the
    HOST starving the database (CPU or memory/swap on the free Nano: shared CPU, 0.5 GB RAM).
  - CORRECTION: slow checkpoint "write=" times are NOT disk proof (Postgres spreads checkpoint
    writes on purpose). Postgres' own IO since restart: 99.9% cache hits, ~300 block writes.
  - Amplifiers inside our code: /platform `loadAll` = 14 queries every 60 s per open console tab,
    with no hidden-tab pause (`src/pages/AdminPage.jsx:396`); during the freeze its tables were the
    top 5xx paths and 533 polls hit in the 00:00 UTC hour. Supabase Studio/MCP schema queries took
    21-55 s each during the freeze (opening the dashboard while frozen adds load).
  - Owner: Dashboard > Reports > Database (CPU, Memory, Swap, Disk IO budget) for 18:00-00:00 UTC
    Oct 22 decides it. Fix options: Pro plan + switch compute to Micro (free projects STAY on Nano
    after upgrading unless compute is changed), or keep Nano and cut the console poll.
  Cron diet (solo salesman first): `20261023a_cron_pause_marketplace_dealer.sql`
  (pauses 3, 4, 8, 9; 18 daily; 16 twice a day) - APPLIED 2026-10-23 00:32 UTC. 2026-11-09 (owner: dealer
  dashboard in use again): 4, 8, 9 back ON (`20261109i`, 8 now dealer/owner rows only; 9 feeds market_avg_price on the car view); 3 still off.
- [ ] **IO-8 Freeze #4: database restarted 2026-11-05 16:52 UTC (00:52 MYT Nov 6).** Read-only check
  2026-11-08: `pg_postmaster_start_time()` = that moment. Postgres logs are gone (free plan keeps 24 h),
  cron history starts 2026-11-06 03:00 UTC (job 6 deletes it daily). No migration, release or new cron
  job near it; app writes were near zero (0-5 analytics events per 10 min), and notification rows were
  still being written at 00:20 and 00:50 MYT. Same signature as IO-7: the free Nano host stops answering
  under no load of ours. Still open: WAL archiving runs ~11.6 x 16 MB segments/h (662 in 56.9 h since the
  restart, ~4.4 GB/day for a 58 MB DB), down from ~24/h before IO-5 but not gone. Owner: Dashboard >
  Reports > Database, 15:00-17:00 UTC Nov 5 (CPU, memory, swap, Disk IO budget) decides between
  "Disk IO budget ran out" and "host starved". Real fix stays PERF-LOAD-2 (paid compute).
- [ ] **IO-9 the change poller never stopped (2026-11-09).** `realtime.list_changes` is still the
  DB's #1 query (42k calls, 449 s in 3.5 days) though every screen uses `liveChannel`. Cause:
  `liveChannel` fell back to postgres_changes on ANY `CHANNEL_ERROR`/`TIMED_OUT`, i.e. on every
  dropped socket (phone sleep, wifi change) or slow join (`realtime.authorize` averages 425 ms),
  and stayed there until reload; seller panels stay open for days. Fix BUILT (branch
  `ccr-43610c49-zkh0gj`, `src/lib/liveChannel.js` `isRefusal`, `npm run test:livechannel` 34/34):
  only a permission refusal falls back. Next: staging, then a few days later re-check
  `list_changes` calls and apply `20261025a` (drop the publication) once it is near zero.
  WAL archiving since the 2026-11-05 restart: 1,042 x 16 MB segments (~16.7 GB) for a 60 MB DB,
  12.3/h; that is Supabase's archive_timeout (2 min, not ours to change) sealing a segment for
  any 2-minute window with a write. Real fix is still PERF-LOAD-2 (Pro + Micro compute).
  Noise: `realtimeIdle` replay hits `lead_activities` / `dealer_notifications` with
  `updated_at` / `last_message_at`, which those tables lack (4 errors/day in postgres logs).
- [ ] **IO-3 dead realtime subscriptions** still in the dealer dashboard: OverviewTab
  subscribes to `lead_activities`, which is not in the publication (never fires).

## AUDIT-1021: repo-wide security + performance audit (2026-10-21)
Checked live (advisors, grants, pg_stat_statements, cron), not from reading code.
Still-open older items are re-ranked here, not duplicated: SEC-3, SEC-A5, SEC-5, SEC-9.
Done 2026-10-21: SEC-4 (backup tables dropped), PREM-LAPSE leftovers (#515 + 20261021b).

### Security / liability
- [ ] **SEC-10 Turnstile + IP limit were optional — SHIPPED 2026-10-21 (#515 + migration 20261021a applied).** Remaining: owner click-test on prod, then delete this item.
  Anon could call `create_lead_from_whatsapp` / `create_lead_from_booking` and insert into
  `whatsapp_enquiries` / `appointments` straight from /rest/v1, skipping
  `api/whatsapp-lead.js` / `api/enquiry.js` / `api/booking.js`. Only per-seller caps
  remained (40+60+30/hr, each row a push + Telegram + email). Same hole:
  `create_lead_from_whatsapp` OVERWROTE an existing lead's car with any car id (any seller),
  and `api/booking.js` trusted the caller's `assignedTo`.
  Fix: the three routes write with the server key; migration
  `20261021a_public_lead_writes_server_only.sql` revokes the two RPCs from anon/authenticated,
  limits public enquiry inserts to nameless tap rows, replaces `appointments_public_insert`
  with `appointments_team_insert`, and makes the WhatsApp RPC fill a blank car only.
  Click-test:
  car page enquiry, booking, ContactGate WhatsApp, and a seller booking from Lite/Premium/LeadDrawer.
- [ ] SEC-10b (follow-up) Tap rows (`buyer_message` free text) still fire `on_new_enquiry` +
  `trg_notify_salesman_enquiry` (push + Telegram, message text quoted) at 60/hr/seller. Move the
  three browser tap inserts (`StickyWhatsAppButton.jsx:54`, `ShowroomCard.jsx:459`,
  `CarCard.jsx:774`) to `/api/track` or skip notifications for nameless rows.
- [ ] SEC-10c `is_dealer_active()` reads `subscription_status`, which means nothing for a salesman.
  Re-checked 2026-11-09: WORSE than first written. It also gates `get_seller_whatsapp` (WhatsApp
  button) and `get_listing_call_number` (Call button), so 3 live Premium sellers (bydann 6 cars,
  drivenbyyazeed 7, shamsulsa 1) get NO WhatsApp, call, enquiry or booking from buyers.
  Fix APPLIED 2026-11-09 06:00 UTC (owner "apply all now"; verified 0 sellers blocked, dealers unchanged): `supabase/migrations/20261109h_seller_reachable.sql` (salesman =
  reachable while the account is live; dealers unchanged; dry-run on live data: 5 salesmen
  unblocked, 0 newly blocked, dealers identical). Apply in the after-midnight slot.
- [ ] SEC-A5 waitlist oracle: now fixable — the server key IS set on Vercel (/api/track writes
  with it, 89 events in 24h). Move `api/waitlist.js` to it, revoke `waitlist_lookup` /
  `waitlist_credit_referrer` from anon.
- [ ] SEC-3 car documents (23 geran / loan-letter scans) in the public `car-images` bucket.
  A geran carries the owner's IC: biggest remaining personal-data exposure.
- [ ] LEGAL-1 Terms/Privacy (`src/legal/legalDocs.js`) name "ShiftOS" with no registered entity
  (no Sdn Bhd / SSM number). Name the contracting company before the Drevo switch; lawyer to word it.

### Performance / engineering
- [ ] PERF-RT Realtime is the #1 DB consumer: 807s total vs ~78s for the next query.
  9 tables publish, incl. `car_listings` (19 overlapping policies, re-checked per subscriber per
  change). Meanwhile `get_salesman_minipage_daily` averages 1.2s (max 5.3s) on an 11k-row
  `analytics_events`: contention, not data size. Drop `car_listings` from `supabase_realtime`
  (or broadcast a light "changed" signal) and re-measure.
- [ ] PERF-RLS 140 multiple-permissive-policy warnings (car_listings 19, leads 18). Two superadmin
  UPDATE policies on car_listings; `superadmin_update_all_listings` uses the raw profiles subquery
  (same on `marketplace_settings`). Collapse into one policy per command.
- [ ] PERF-IDX 78 unindexed FKs, 87 unused indexes; `analytics_rate_limit_ok` filters
  `session_id` with no index on every /api/track call (144ms avg).
- [ ] BRAND-CORS `lib/cors.js:15` and `supabase/functions/_shared/cors.ts:20` have no `drevo.my`
  (only `server/index.js` does). Switch day = native app + edge-function calls refused.
  108 non-comment `old-domain` strings in src outside `src/config/site.js`.
- [ ] ENG-DEPS `xlsx` installs from cdn.sheetjs.com (`package.json:92`), so `npm ci` fails on any
  network that blocks it (workaround used 2026-10-21: install a copy of package.json
  without xlsx in a scratch dir and symlink its node_modules; lint + `npm test` then pass). npm audit: 5 high / 3
  moderate, all build-time (tailwind -> chokidar -> braces).
- [ ] ENG-SIZE `DashboardPage.jsx` 12k lines; Salesmanpanel / SalesmanLite / SalesmanPremium 8-9k
  each, three copies of overlapping seller logic (source of most split-brain bugs).
- [ ] ENG-AI model IDs pinned to 2025 releases in `lib/aiGuard.js:12-17`; confirm still served.
  `server/` Express twin of the AI guard: delete if unused.

## INTRO-1: First-run intros for Premium sellers — part 1 shipped 2026-10-18
Yazeed (set up by the owner from console "Set up a seller") landed on a dashboard
with no tour: the owner had played every intro while signed in as him, and
`onboarding_tour_done` / `starter_tasks` live on the account. Rule (owner): a
handed-over account must start exactly like a fresh self-signup.
- [x] Part 1: `/salesman-setup` (the handover, `SalesmanSetup.jsx`) resets
  `onboarding_tour_done=false` + `starter_tasks={}`. Deleted the duplicate Premium
  "Get started" card (`DashboardTab.jsx`, gated on dead key `sp_tour_done`).
  Console setup steps tell the owner to skip intros freely.
- [x] Checklist rebuilt (2026-10-18): Premium 5 steps at the top of the dashboard,
  pre-ticked "account" step, progress bar; mini page strip reads the same list.
  Console "Set up a seller" gets a Lite / Premium choice (Premium = free month,
  `create-salesman`).
- [ ] Part 2: Mini page intro, owner-only, first visit to own `/s/:slug`: (1) this is
  what buyers see, (2) how buyers reach you (rings WhatsApp/contact), (3) Live
  presentation (rings the button; only when Premium + 1 car, as the button itself).
  Needs a "seen" flag on the account (one migration, outside 09:00-22:00 MYT) and
  the Part 1 reset must clear it too.
- [ ] Part 3: Premium dashboard tour cut from 11 steps to 5 (owner, 2026-10-18):
  Welcome, Your page (rings "View your mini page"), My Listings, Leads + Chat,
  Settings. Premium only; Lite tour unchanged.
- [ ] Part 4 (optional): Live presentation first-open intro: tenure rows, tap to
  edit deposit/rate/rebate, Budget tab, contact off by default. Same flag + reset.

## SENSUS-1: Sensus AI landing page at /sensus-ai — built 2026-10-17
Owner resells Sensus AI (Sensus DWC LLC) to dealerships; page books demos. Page
`src/pages/SensusAiPage.jsx`, copy `src/config/sensusCopy.js`, console People > Sensus demos.
- [ ] **Owner: fill `CONTACT` in `src/config/sensusCopy.js`** (name, WhatsApp, LinkedIn);
  the WhatsApp and LinkedIn buttons stay hidden until then.
- [ ] Owner: privacy page `/privacy` does not mention Sensus demo requests; add a line or a
  Sensus-specific notice before running ads.

## BRAND-1: One new name + one domain for Drevo and ShiftOS — name DECIDED: Drevo (2026-10-16)
- [x] **Name: Drevo** (owner, 2026-10-16). Replaces both the old marketplace name (collides with
  BMW's xDrive) and ShiftOS (another company's name): ONE name, ONE domain for
  marketplace + seller tools. Search check: no Drevo business in Malaysia; abroad
  it is Czech/Slovak for "wood" (woodworking firms, a possibly defunct keyboard
  brand). Rejected on the way: Telusa (Google -> TELUS), Amanu (Parti Amanah),
  Falcon (Ford Falcon), Sahlah/Jamin (overclaim). Runners-up: Benara, KeretaTelus.
- [x] **`drevo.my` BOUGHT (owner, 2026-10-16).** Not yet connected to Vercel.
- [ ] **Owner still to check:** SSM name free; no MyIPO mark in classes 35/42;
  `@drevo` (or close) free on TikTok/IG/FB.
- [ ] **Owner call: what does "ShiftOS" become?** (plain "Drevo" recommended,
  or "Drevo for Dealers"). Until answered, leave existing ShiftOS text alone.
- [x] **Rename step 1 DONE (2026-10-16): the domain lives in ONE file,
  `src/config/site.js`** (`ROOT_DOMAIN`, `SITE_URL`, `OWN_DOMAINS`,
  `isOwnHost`, `storefrontSubdomain`, `isOwnUrl`). Every hostname CHECK now goes
  through it: useTenant, postAuthRoute, authErrors (captcha), LoginPage,
  BuyerAuthPage, Dashboard referrer, apiUrl, Sentry, api/og|sitemap|robots.
  No visible change. Guarded by `npm run test:site`. Switch day: set
  `ROOT_DOMAIN = "drevo.my"` and keep `"old-domain"` in `OWN_DOMAINS`.
- [ ] **Rename step 2 (switch day): the TEXT.** ~150 literal `old-domain` URLs and
  display strings (copy files, legal, articles -> `npm run articles:build`,
  `public/llms.txt`), the old marketplace name (566) and "ShiftOS" (435) brand words, logos in
  `public/`, emails `support|legal|hello|alerts@old-domain` (need mailboxes on
  drevo.my first). Never touch identifiers (`ShiftOSPage`, `/shiftos` route,
  `xd_*` localStorage keys, `drevo_enquiry` DB value).
- [ ] **Outside the repo (switch day):** `supabase/functions/_shared/cors.ts`
  allowlist (redeploy after diffing deployed source), DB functions with hardcoded
  URLs (2 migrations mention the old domain; check `pg_proc` too), Vercel domains,
  Supabase auth URLs, Google OAuth origins, Turnstile hostnames, Resend DNS.
- [ ] **Old brand still in code:** 17 `drevo` refs incl. lead_source
  `drevo_enquiry` (CHECK on `leads`) - tidy up during the move.
- [ ] **the old domain expires ~mid-Dec 2026. RENEW IT anyway** and 301 every path
  to the new domain. Owner was quoted ~RM340; .my renewals run ~USD 11-26/yr
  elsewhere (domainoffer.net, Oct 2026), so transfer to a cheaper registrar
  BEFORE expiry. Never let it reach redemption (renewal ~2x). Salesmen have `old-domain/s/<slug>` in their bios, articles
  rank on it, and a lapsed domain can be bought by anyone and receive that traffic.
- [ ] **Switch-day redirect spec (owner asked 2026-10-18).** Every old link must land
  on the SAME page, never the home page: `old-domain/s/premiummotors?ref=x` ->
  `drevo.my/s/premiummotors?ref=x` (path AND query kept, permanent 301/308, one hop).
  Cover `www.old-domain` and every dealer subdomain (`<sub>.old-domain` ->
  `<sub>.drevo.my`); a Vercel per-domain redirect does not do wildcards, so the
  subdomains need a host check in `middleware.js` (or a wildcard rule) - test 3 real
  URLs of each kind with `curl -I` before announcing. Slugs survive because they are
  locked after onboarding (`trg_guard_profile_slug`). Keep the redirect for as long
  as the domain is renewed (Google wants a year minimum; bios and old WhatsApp
  messages live longer). Then in **Google Search Console: verify `drevo.my`, run
  "Change of address" from the old domain property, submit the new sitemap** - skip
  this and Google treats drevo.my as a new site and the ranking starts from zero.
- [ ] **Migration list (a domain move is not just find-replace):** 563 refs in
  92 files; Vercel domains + wildcard `<sub>.` dealer storefronts; Supabase auth
  site URL + redirect URLs; Google OAuth origins (`ID_TOKEN_ORIGINS`,
  `src/lib/googleIdentity.js:27`); Resend sending domain DNS; Search Console
  "Change of address". **Push subscriptions and PWA installs are tied to the
  origin: every device must re-subscribe on the new domain** (not a VAPID change,
  keys stay). Everyone is logged out once (sessions are per origin).
- [ ] **SSM:** no registration yet (no payments logged). Register a sole
  proprietorship under the new name BEFORE the first RM35 is taken: ROBA 1956
  has no revenue threshold. Then show name + reg. no. in the site footer.
- **Backlink work is PAUSED until the name is set** (directories, LinkedIn,
  AlternativeTo, writer pitches). Content work (calculator, articles) continues:
  links to the old domain pages carry over through the 301s. Do NOT re-create the
  Google Business Profile: Drevo is online-only and not eligible (owner deleted it).

## NEWCAR-1: New-car brand sales advisors (Proton/Perodua) are a target — decided 2026-10-07
Owner's call: aim at brand SAs first, because they already do live loan maths on
TikTok (was IDEA-13). First real lead 2026-10-07: one SA, said she will tell her team.
Evidence: SAs film an Excel calculator on TikTok Live; Zweet Data sells that template
for RM199.90 one-off (price anchor vs RM35/month Premium). Their sheets show
2.20-2.30% FLAT; our presenter converts flat to EIR per the HP amendment.
- [x] DB 2026-10-07: `new_car_models` (price per variant per zone, superadmin-edited),
  `seller_new_models` (advisor ticks), `profiles.new_car_brand`, seller_type `new_car`,
  `new_car_price_zone()`, `get_seller_new_models(slug)`, `get_my_new_car_catalogue(brand)`.
  Migration `20261007a` APPLIED (owner ran it in the SQL editor). Tables are empty.
- [x] Console > Marketplace > New car prices (`src/components/platform/NewCarPricesTab.jsx`).
- [x] Signup "New car advisor" + brand pick (`SalesmanOnboarding.jsx`).
- [x] Settings > New cars tick list, Lite + Premium (`src/components/newcar/MyNewModels.jsx`).
- [x] Mini page "New <brand> prices" section (`SalesmanProfilePage.jsx`).
- [x] Public model page `/new-cars/:brand/:model` (`src/pages/NewCarModelPage.jsx`) + crawler
  render (`api/og.js buildNewModelHtml`) + sitemap. Needs migration `20261007b`
  (`get_new_model_advisors`) -- until it is applied the advisor list says "couldn't load".
- [x] Security recheck 2026-10-07: RLS read back + Supabase advisor clean for the new objects.
  Hardening migration `20261007c` (OWNER TO PASTE): trims table grants to match the project
  (anon had TRUNCATE), lists only approved+active advisors on the public page (cap 50),
  source_url must be http(s). Scam line ("never pay an advisor's personal account") on the
  model page + mini page. Live write probes could not run (session cannot write to the DB).
- [x] 2026-10-08 built (migration `20261008a`, QUEUED for after 22:00 MYT, owner to paste):
  every brand model shows by default (opt-out, `seller_hidden_models`); 25 Proton variants
  loaded, Peninsular only (Saga/X50/e.MAS 7 spot-checked, match); `specs` jsonb; new models
  in the live presenter after the seller's cars, same #N on the mini page; Budget tab covers
  them too. Persona (range only) and Iriz (unverified price) left out. Expired rebates in the
  owner's file not loaded. Test row "Perodua Saga Premium" hidden.
- [x] 2026-10-08 Perodua list live (26 variants, `20261008c`, owner ran it). 6 prices in the
  owner's file were stale and were replaced by published ones (see the migration header).
- [ ] OWNER: Sabah/Sarawak/Labuan/Langkawi prices for Proton and Perodua (only Axia has
  East Malaysia prices). Until then East Malaysia advisors cannot make cards. Lead: paultan
  research variant pages list all four zones for Perodua, but they lag price cuts (Aruz AV
  page still shows the pre-September price), so check each against perodua.com.my first.
- [x] 2026-10-08 Variant spec sheets in `new_car_models.specs` for all 51 variants
  (`20261008f`, applied as plain data, no API freeze): dimensions, weight, boot, tank,
  km/L, 0-100, wheels/tyres, airbags, NCAP, safety list, equipment list, colours,
  warranty, EV charging, `spec_source` per variant. The car page does not show most of
  it yet (next: new-car layout on CarDetailPage).
- [ ] Price list vs paultan research pages disagree, owner to confirm: Ativa 1.0 Turbo AV
  RM73,400 (ours) vs RM72,600; Aruz 1.5 AV RM73,900 (ours, Sep cut) vs RM77,900 (page not
  updated). e.MAS 7 PHEV Premium Plus EV range 136 km (ours) vs 146 km. X90 Prime X seats
  6 (ours) vs 7. Axia E reportedly discontinued later in 2026.
- [x] 2026-10-08 New-car cards said "Financing: Cash Only" (NewCarForm never set
  payment_type, column default 'cash'). Live rows backfilled to 'loan'; car page shows
  Loan Available for condition 'new'; used form defaults to Loan. Trigger change
  `20261008e` QUEUED for after 22:00 MYT.
- [x] 2026-10-08 owner: "too much, let them choose". Mini page starts EMPTY, only cards
  show (no automatic price list); settings tab is a read-only price list; public model page
  lists advisors with a live card. Car page panel for a card: advisor line, price basis,
  specs, "how buying new works", the advisor's other cards (`NewCarListingInfo.jsx`).
  Bug fixed: cards had a NULL slug (car_slug_trigger runs before trg_zz_new_car_card), so
  the mini page linked to /showroom/null ("no longer available"). Migration `20261008d`
  QUEUED for after 22:00 MYT (owner to paste); the panel and advisor list need it, the link
  fix (slug || id) works without it.
- [ ] Advisor claim is unchecked: anyone can sign up as a "Proton sales advisor". Proposal:
  staff card / showroom letter checked in the Review queue -> a "Checked by Drevo" line on
  the card panel (see IDEA-14). Until then the page never says "authorised".
- [x] 2026-10-08 DECIDED + built: advisor card = normal listing linked to the catalogue, one
  per variant (`NewCarForm.jsx`, migration `20261008b`, QUEUED after 20261008a). Research:
  Carlist = SA ads with typed prices; Autotrader/Edmunds/CarDekho = official layer + dealer
  listing. Not yet clicked through on staging: create a card, mark a lead won on it, undo.
- [x] 2026-10-22 Entry point to the model pages: marketplace hero "New" tab (brand -> model ->
  state -> `/new-cars/:brand/:model?state=`), shown only when a live model card exists
  (`src/components/marketplace/NewCarPicker.jsx`). Hero rows now exclude model cards.
  Next: the advisor card design on the model page (owner: "we decide later").
- [x] Stopgap 2026-10-07: CarForm "New" no longer asks for mileage, geran, damage,
  loan-on-car, and cost is optional (`isNewCar`, src/components/CarForm.jsx).
- [ ] **Won flips the listing to sold.** `auto_create_customer_on_won` marks the car
  sold on the first win, so the "Saga" listing (and its #N in the live presenter)
  disappears while the showroom has 20 more. Do NOT patch it with a per-condition
  skip in the trigger: sold count / commission read `status='sold'`, so a skip hides
  every new-car sale (the split-brain CLAUDE.md warns about). Needs a decision:
  a "model listing" that is not stock (wins counted from leads), or a quantity.
- [ ] Presenter: new-car OTR build-up (price + insurance - NCD - rebate = loan).
- [ ] Presenter: variants side by side in one table (Bezza 1.0 G / 1.3 X / AV).
- [ ] Colours: a new car comes in 5-6 colours; today a listing holds one.
- [ ] Brand images: SAs will repost Proton/Perodua brochure photos. Check who owns
  them and whether a reseller may use them BEFORE the form encourages it.
- Related: IDEA-14 (employer-checked SA badge, never a brand logo).
- **Owner, 2026-10-08: "works, but not practical; make it worth the money."** Plan to raise
  Premium to RM50/month once there are 100 users. Proposed next (pending owner decision):
  (1) all of the advisor's brand models show by default (opt OUT, not tick-to-add), so the
  page is full on day one and new variants appear without anyone ticking;
  (2) new models in the LIVE PRESENTER (variants side by side, rebate, insurance row): the
  thing they already do on TikTok and the reason to pay;
  (3) photos. Owner has Proton/Perodua brochure images. NOT verified safe to host: Copyright
  Act 1987 (Act 332), the brand or its agency owns them, no published brand guideline found
  for advisor/third-party use (searched 2026-10-08). Options: written OK from the brand,
  advisor's own showroom/delivery photos, or no photo. Owner to decide before any upload.
  The catalogue is still EMPTY: nothing above helps until prices are entered.
- **Price research 2026-10-07: there is no single national price.** Four zones:
  Peninsular, Sabah/Sarawak (usually +RM2,000), Labuan, Langkawi (duty-free, lower).
  Bezza 1.0 G MT: RM34,580 Pen / RM33,380 Langkawi / RM36,580 Sabah+Sarawak.
  Bezza 1.3 X: RM43,980 / 42,980 / 45,980 / Labuan 44,180. Proton X70 and X90: +RM2,000
  in East Malaysia. Brands quote OTR WITHOUT insurance. Prices move: Perodua cut the
  Axia by up to RM4,700 in Aug 2026. So a catalogue must be dated and maintained.
- **Owner proposal 2026-10-07:** third signup option for brand SAs (`SalesmanOnboarding.jsx:808`)
  + an "Add Proton/Perodua/Toyota models" button in CarForm. Counter-proposal pending owner
  decision: one platform-maintained price table (per variant, per zone) that feeds the mini
  page + live presenter, NOT a copy of each variant into `car_listings` (blows Lite cap 10,
  floods the marketplace with identical cards, prices go stale, sold-on-win still bites).
  `profiles_seller_type_check` only allows private|broker, so the signup option needs DDL.
- **Market gap check 2026-10-07 (owner: "no marketplace for these sellers?").** Carlist has a
  new-cars section, but it is one ad per car, the same shape as our listings. WapCar,
  Zigwheels, Carbase publish prices and news; none is built around the SA as a person.
  SAs find buyers on TikTok/FB/IG. Not proven that nothing exists, only that the search found
  nothing. Owner idea that follows: a "pick the model, see the fixed price for your zone,
  pick an SA near you" page. Price is the same everywhere, so SAs compete on service:
  measured reply time, delivery wait, trade-in. Drevo has no new-car surface today.

## SL-LIVE: /for-salesmen relaunched around Live presentation — 2026-10-06
Owner's call: the target audience is salesmen who do finance calculations on
TikTok / Facebook lives, so the hero now sells Live presentation (Premium, first
month free) and Lite is the free way in. Same pass fixed every false claim the
audit found (cars "live the moment you publish", the Mudah/Carlist comparison,
"drag through stages", "your number" on the page, the PDPA badge, the
mismatched This-week screenshot). Facts the copy rests on are listed at the top
of `src/config/salesmanLandingCopy.js`. Still open:
- [ ] Owner to confirm the buyer names in `public/for-salesmen/*.png` are seeded
  demo data (timestamps say so: exact :30:00 marks on airymotors, repeated
  fractional seconds on premiummotors). If any is a real buyer, blur it.
- [ ] Owner to confirm the 4 public cars on `premiummotors` (the page's example)
  are real stock. If they are demo cars, they are fake listings shown to buyers.
- [ ] A real screenshot of the Premium "This week" list for PlanTour (the old
  `premium-thisweek.png` was Lite's Today's Agenda, so the section was removed).
- [ ] A real screenshot of Live presentation would beat the hero recreation.

## PLAT-STATE: /platform says things that aren't true — audited + first pass shipped 2026-10-05
Pattern: the console painted raw columns (approval_status, is_active,
subscription_status) whose meaning had moved. Fixed in this pass: one helper,
`src/utils/accountState.js` (access / ID check / billing, each in words, tested by
`npm run test:accountstate`), used by Accounts, Billing and Home. Home "New sellers"
no longer claims they can't reach their dashboard; Billing names why a row is quiet
instead of greying it, "Paying" = payment logged (was a dropdown: RM 2,398 phantom
MRR), Premium sellers counted, platform account excluded; "Live listings 74" ->
"Cars for sale" (status available on the public view, 33). Premium now shows
`AccountReviewBanner`; its false "goes live the moment you're approved" line is gone.
Owner decisions, 2026-10-05:
- Seller approval = ID CHECK ONLY. No verified tick means buyers trust you less,
  not that you are locked out. (Copy already says this.) Finishing onboarding
  switches every seller on -- in migration 20261005f (see SEC-2).
- "Fast" + "99test": DELETED (soft delete, 30-day restore window, purge cron hard-deletes).
- Suspended sellers: no self-revival; they request an APPEAL. Appeal flow not built
  yet -- [ ] PLAT-APPEAL: "Request review" button on SuspendedBanner -> a row the
  console's Review queue shows -> platform restores via set_account_suspended.

## SEC: security sweep 2026-10-05 — findings (owner asked "check for security issues, data breach chance")
Verified live, not from reading code. Probes ran as real anon / guest-buyer roles
inside self-rolling-back transactions.
- [x] SEC-0 `expiry-reminders` (no auth at all) and `notify-price-alerts` (`if
  (CRON_SECRET)`, unset) could be triggered by anyone. Both now require
  `cron_key_matches` (deployed v14 / v20; no-key and wrong-key = 401, cron key = 200).
- [x] SEC-0b `ai-proxy` let buyers -- including every anonymous guest, free to mint
  -- through with a 400/day AI quota each: unbounded Anthropic bill. Now 403 for any
  role outside the seller set (deployed v23).
- [x] SEC-2 SUSPENSION BYPASS -- FIXED 2026-10-06 (migration 20261005f, trigger
  trg_zy_guard_profile_lifecycle). A suspended seller toggling onboarding_complete
  could switch themselves back on and erase the suspension (and un-delete). Re-probed:
  stays suspended, reason intact. Same migration: finishing onboarding switches any
  seller on (owner decision: approval = ID check), and car-images listing is limited
  to your own folder (guest buyer now lists 0 files, was the whole bucket incl. 23
  geran/loan-letter scans).
- [ ] SEC-3 (DEFERRED, low residual risk) Car documents live in the PUBLIC car-images
  bucket (CarForm.jsx:962). Listing is closed (20261005f) and names are random, so a
  link only reaches people who can read car_documents (seller, team, superadmin).
  Plan when built: private `car-docs` bucket (owner folder + team + superadmin read),
  store PATH not public URL in car_documents, signed URLs in CarForm /
  ListingDetailDrawer / ListingReviewModal, one-off service-role copy of the 23 files.
- [ ] SEC-5 Leaked password protection needs the Supabase Pro plan (owner, 2026-10-06).
  Revisit on upgrade.
- [x] SEC-6 lib/aiGuard.js (api/ai-messages + server twin): profile now read as the
  caller (was anon -> "profile not found" for everyone), buyers refused, a failed
  usage record now refuses instead of being logged past.
- [x] SEC-7 Removed the dead Lite "Pending Approval" screen + its placeholder number.
- [ ] SEC-9 (decide) `login_throttle_fail` / `auth_email_action_gate` are anon-callable by email:
  anyone can keep a named user's login (or password reset) locked, and Supabase sign-in never
  reads the table, so it does not stop a real attacker. Consider keying on IP as well.
- Checked and CLEAN: anon can read only the intended public tables/views; a guest
  buyer sees only their own profile/chat; no service key in the client bundle;
  send-push, invites, create-salesman, send-telegram, chat-assist all check the caller;
  public_dealer_profiles phone/email columns are NULL for every row; hero slide
  numbers are the dealer's own storefront number (allowed exception).

## PAY-2: Automatic payment confirmation (gateway + webhook) — researched 2026-10-05, PARKED by owner
Owner: "we don't need this for now". Today a seller pays the static DuitNow QR
(`public/payment-qr.png`) and the owner presses "Log RM35 payment" in /platform.
- TNG has no self-serve online API for us: merchant QR = no API; its online
  gateway is an enterprise sales deal (Lazada/TikTok Shop tier). TNG is reached
  through a gateway. A dynamic DuitNow QR from a gateway covers TNG AND every bank app.
- Options: toyyibPay / Billplz (pay-now QR each month, cheapest) or Curlec
  (only one with TNG auto-debit recurring, official TNG partner since 2024-05).
- Owner decisions before building: auto-renew vs pay-each-month; SSM registration done?
Rules when it is built:
- Legal (verified 2026-10-05): every gateway needs SSM registration. Consumer
  Protection (Electronic Trade Transactions) Regs 2012: the plans/checkout page must
  show business name, SSM no., email + phone/address, full price, payment methods,
  terms (cancellation/refund) — non-compliance is an offence. LHDN e-invoice:
  exempt below RM3m turnover (from 2026-09-01), recheck if revenue grows.
  Auto-debit needs the seller's explicit mandate; show the amount + how to cancel.
  Never touch card numbers ourselves (the gateway's hosted page does), so no PCI scope.
- Engineering: the webhook (gateway's server -> our `/api` route) MUST verify the
  gateway's signature, be idempotent on the gateway's payment id (they retry), and
  credit ONLY through `record_subscription_payment` (referral rewards + paid-until
  hang off it — never a direct `profiles` update). Amount is checked against
  `planConfig.js`, never trusted from the browser. Keys live in Vercel env, never
  the client. Refunds go through `void_subscription_payment`. Keep the manual
  "Log payment" button as the fallback.

## LIVE-1: Live presentation on the salesman mini page — 2026-10-03
- Migration `20261003a_seller_live_state.sql` APPLIED 2026-10-03 22:36 MYT (owner's
  "apply it now"). Checked: one overload each of `set_live_listing` /
  `get_salesman_live`; table has RLS on and no anon/authenticated grants; anon
  cannot call `set_live_listing`; `get_salesman_live('premiummotors')` = null
  (not live). Still worth one real click-through: start a live on a phone and
  confirm the "Live now" card appears on the mini page.
- Shipped in code: `src/components/live/LivePresenter.jsx` (owner-only button
  "Live presentation" on `src/pages/SalesmanProfilePage.jsx`), "#N" car numbers
  + "est. RM x/mo" on every mini-page card, "Live now" card with a WhatsApp
  prefill ("I'm watching your live, #3"). Live-sourced taps are tagged
  `metadata.source = 'minipage_live'` on `minipage_card_click` / `whatsapp_click`.
- 2026-10-03 (later): answer card + take-home-pay guide (35% rule), flat-rate
  input converted to EIR, table for cars above RM300k (presenter only), and the
  after-live report. Click-test on staging: run a 1-min+ presentation, open the
  mini page from another phone, tap a car, then exit and check the counts.
- Follow-up idea: surface "leads from your live" as a count in the salesman
  Performance tab once there is data.

## HP-EIR: loan calculators still use the abolished flat rate — logged 2026-09-26

**Law (verified by search, not memory):** Hire-Purchase (Amendment) Act 2026,
in force 1 June 2026. The flat rate and Rule of 78 are abolished for NEW
agreements. Interest is charged on the reducing balance and the lender must
quote the EIR (effective interest rate: the true yearly cost of the loan).
Banks have until 31 March 2027 to switch their systems; 14 of 20 had switched
by 18 Sep 2026. Caps for fixed-rate loans: 17% EIR up to 5 years, 16% over 5
years; variable-rate: 17% at any tenure. Agreements signed before 1 June 2026
stay on the old rules. Sources: BNM consumer guide (HP_Consumer_Guide_EN_2026),
Malay Mail 2026-09-19, Lexology on the Terms Charges Regulations 2026.

**The trap (do not repeat it):** the pasted analysis that prompted this said a
buyer "saves RM 31,857" by moving to EIR. That is wrong. It kept the same 3.5%
and only swapped the formula. 3.5% flat over 7 years is about 6.44% a year charged monthly, 6.64% once compounded (the
owner's own quote sheet said 6.64%). A bank switching to reducing balance
quotes ~6.6% EIR, so the instalment barely moves. If we swap the formula and
keep 3.5%, every car page UNDERSTATES the instalment by ~9% (RM 3,689 vs
RM 4,068 on a RM 274,500 loan). That is a buyer-facing number that is wrong in
the buyer's favour, which is a consumer-protection problem, not a win.

**BUILT 2026-09-26.** 15 places computed loan maths, with three bank
rate tables and defaults of 3.5% and 2.45% flat; all now use `src/utils/financing.js` (reducing balance,
`DEFAULT_EIR` 6.5, one `BANK_RATES` table, `flatToEir`), tested by
`tests/financing.test.mjs`. Saved records keep their old meaning:
deal sheets / loan attempts / documents carry `rate_basis: 'eir'` (absent =
flat), `deal_financials.loan_rate_basis` (44 existing deals backfilled `flat`,
migration 20260926e), and `get_loan_share` passes `rate_basis` through
(20260926d). Both migrations applied live at 23:30 MYT.

- [ ] **HP-EIR-2 (owner decision): confirm the 6.5% EIR default.** Chosen as
  the EIR of the old 3.5% flat over 7 years, so estimates did not move. It is
  one constant: `DEFAULT_EIR` in `src/utils/financing.js`.
- [ ] **HP-EIR-5 (owner decision): a "bank quoted me flat" converter on the
  public calculator?** Banks may quote flat until 31 Mar 2027. `flatToEir()`
  exists; no UI uses it yet (the Loan Desk note tells salesmen to ask for the
  EIR instead). Adding it is one input; skipping it avoids clutter.
- [ ] **HP-EIR-6: `AccountantPanel.jsx` keeps its own bank promo table**
  (`MY_BANK_FLAT_PROMOS`, 13 banks, new-car rates) converted to EIR on load.
  Fold it into `BANK_RATES` once someone confirms current rates per bank.

## PERF-LOAD: 15-second panel loads — diagnosed 2026-09-26, client half shipped

Owner waited ~15s opening the app. Edge logs (last 24h) show the two worst
opens were a Salesman Lite account (00:42 UTC, one request 28s) and the dealer
account (07:21 UTC, 22s). No single query is slow — tables are tiny (144 leads).
At those moments EVERY request stalls at once, trivial ones included.
- **Root cause (server):** every migration applied to the live DB makes
  PostgREST (the Supabase API layer) reload its schema. On this instance that
  reload took **45 seconds** ("Schema cache queried in 45476.6 ms", 07:22 UTC)
  and requests queue behind it. It happened ~12 times in 24h, once per dev
  migration. Baseline is also slow: API p50 325ms, p90 1.2s, p99 9.9s, on the
  smallest compute tier (shared_buffers 224MB, 10-connection API pool) in
  Sydney (`ap-southeast-2`) while every user is in Malaysia.
- **Shipped (client):** panels paint from the device cache for 7 days instead
  of 30 min (dealer, linked salesman) / 24h (Lite, Premium) —
  `PANEL_SEED_TTL` in `src/utils/panelCache.js`. Dealer Overview (the first
  screen) now paints its last numbers instantly and refreshes behind them
  (`src/components/OverviewTab.jsx`, `useCachedFetch`). It had no cache at all.
- **Shipped 2026-09-26 (later):** every other dashboard tab paints from cache
  via `usePersistentState` (rules in CLAUDE.md "Dashboard caching"), and the
  no-DDL-in-business-hours rule is in CLAUDE.md "DB migrations".
- [ ] **PERF-LOAD-2 (owner decision, costs money): upgrade Supabase compute
  from Micro to Small.** Fixes the 45s schema reload and the p99 stalls at the
  source. Caching cannot help a first open on a new device or any save.
  - **2026-10-02: two full outages in 12h, marketplace showed no cars.** Org
    plan is `free` (not Micro — the smallest box). DB froze 22:10-02:15 UTC
    (requests up to 6 min, cron jobs stopped), recovered, then froze again at
    07:37 UTC and was still unreachable at 10:15 (`select now()` timed out,
    postgres logs silent, auth 522s, storage 429/544). No migration near
    either freeze (schema reloads that day took 2-5s), no slow query to
    blame — trivial requests (`cron_key_matches`, `profiles`) stalled too.
    **Correction, same day:** the dashboard showed "Grace period is over —
    projects will not serve requests when you use up your quota", with CPU
    25% / memory 44% / disk IO 77% over 24h. So the likelier cause is
    free-plan QUOTA enforcement, not compute starvation. DB is 56 MB and
    storage 287 MB (both under limit), so suspect egress: car-images
    (avg 362 KB, 798 files) pulled in full by AhrefsBot and the wsrv.nl
    ImageFetcher proxy. Restart at 10:32 UTC brought it back.
    **Second correction:** Billing > Usage showed EVERY quota under limit
    (egress 0.94/5 GB, cached 1.24/5, DB 0.07/0.5, MAU 20). Quota ruled out.
    Our own workload is tiny: cache hit 99.9%, heaviest statement after the
    restart read 397 blocks. No cause found on our side — the free Nano
    instance (shared, 0.5 GB RAM, shared_buffers 224 MB) just stopped
    answering twice. Free plan gives no support to ask why. Real fix is
    Pro + dedicated compute. Code-side mitigation BUILT same day: public
    grids fall back to the device's saved copy (CLAUDE.md "Marketplace").
- [ ] **PERF-LOAD-5 (later, big): move the DB to Singapore
  (`ap-southeast-1`).** Needs a new project + data migration; ~100ms per round
  trip saved. Not worth it before PERF-LOAD-2.

## IC verify popup regression — FIXED 2026-09-13

The "Verify your IC to list cars" modal was popping up for sellers who had
already verified at onboarding (confirmed live: `ic_hash` was correctly set
in `profiles` for the reported account — this was never a DB bug).

- **Root cause**: `panelCache.js redactProfileForCache` stripped `ic_hash`
  entirely before writing the profile seed to localStorage (to keep identity
  material off disk). The panel paints its FIRST FRAME from that cached seed,
  before the live fetch lands — so `profile.ic_hash` read `undefined` for a
  few hundred ms even for an already-verified seller. `SalesmanLite.jsx` had a
  `useEffect` that force-opened the modal the instant `icEnforced` (or a click
  on "Add a listing") saw a falsy `ic_hash`, and nothing ever closed it back
  down once the live fetch corrected the value. Fixed by caching a `true`/
  `null` boolean instead of dropping the field — a boolean isn't reversible to
  a hash or a digit, so it doesn't reopen the "identity material on disk" hole
  this redaction exists to close.
- **Behavior change**: removed the auto-opening `useEffect` entirely. A
  missing IC now shows a small dismissible banner (`src/components/
  IcVerifyBanner.jsx`, same visual language as `AccountReviewBanner`) instead
  of a blocking modal — dismiss hides it until the next calendar day
  (localStorage-keyed per user, not permanent). The modal itself is unchanged
  and still opens on an explicit click (the banner's "Add IC number", the
  Settings "Verify IC" button, or "Add a listing" while genuinely unverified).
- Confirmed NOT regressed, no change needed: the seller-facing ID PHOTO upload
  (`src/components/kyc/VerifyIdentity.jsx`, Settings → Account on both Lite
  and Premium) is optional/carrot-only by design and was never touched. The
  admin review queue (`src/components/platform/UserApprovalsTab.jsx`) already
  shows the photos and permanently deletes them from the `kyc-docs` bucket the
  moment a superadmin approves or rejects — this was already built exactly as
  requested, nothing to change.

## Owner audit batch — 2026-09-12 (audited only, nothing built yet)

Fifteen items came in together across onboarding, Salesman Lite, the admin
platform console, and Salesman Premium. Investigated with three parallel
read-only audits before touching anything, per the owner's own instruction:
audit first, then work the list biggest to smallest. Ordered here by impact
— items that block a user outright first, then large builds, then contained
fixes. Nothing in this batch has been built.

### Blocks new users outright — work these first

- [x] **LITE-GATE-1 DONE 2026-09-12 — a pending seller can list now, and a
  suspended one still cannot.** Migration `20260912b_lift_listing_gate_for_
  pending_sellers.sql`, applied live and probed. What shipped and why it is
  not simply "the gate removed":
  - **The product had been promising this in writing the whole time.**
    `AccountReviewBanner.jsx:48` says "Keep adding your cars in the meantime.
    Everything you list is saved and goes live on the marketplace the moment
    you're approved", and its docstring says "Shown as a BANNER, never a
    gate". The RLS policies never matched that copy. This was a fix to make
    the database agree with the promise, not a new policy decision.
  - **The marketplace was never protected by this gate, so nothing was
    loosened.** `public_car_listings` already ends with `AND NOT EXISTS
    (... pr.is_active = false OR pr.account_status = 'deleted')`, so a
    pending seller's cars stay invisible to every public surface until
    approval flips `is_active`. They now do the work while they wait; buyers
    see nothing earlier than before.
  - **Why not just drop the check: `is_active` means TWO things.**
    `decide_user_approval()` sets it true on approval, and
    `set_account_suspended()` sets it false on suspension — so the old
    `is_active_salesman()` could not tell "not approved yet" from
    "suspended", and dropping it would have handed suspended sellers their
    write access back, undoing migration 20260426. New helper
    `salesman_can_manage_listings()` tests the three states that are a
    deliberate admin NO — suspended / rejected / deleted — and ignores the
    one that just means nobody has got to them yet.
  - `is_active_salesman()` is deliberately UNCHANGED and still in use by the
    `leads` policies. Two helpers, two questions — do not merge them.
  - Probed live in a self-rolling-back transaction, all four states with the
    row state asserted in each case: pending -> INSERT OK; suspended,
    rejected and soft-deleted -> refused 42501. Exactly one signature exists
    for the new function (no overload). Guard triggers verified back
    ENABLED afterwards and the pending account left untouched.
  - **Trap worth remembering for the next probe of this kind:** three
    separate BEFORE triggers on `profiles`
    (`prevent_profile_privilege_escalation`, `guard_profile_approval_cols`)
    silently REVERT `suspended_at`, `approval_status`, `account_status` and
    `deleted_at` for any caller that is not a superadmin — the UPDATE
    reports `rowcount=1` and the value does not change. Three probe runs
    produced confident, wrong "LEAK" readings before this was spotted. Set
    the columns with the guards disabled inside the rolled-back transaction,
    and always print the row state you actually achieved next to the result.
  - `CarForm.jsx:2130` copy updated: the 42501 toast said "isn't fully
    activated yet. Refresh and try again", advice aimed at exactly the
    sellers who no longer hit it. It now names suspension/decline, which is
    all that can reach it.
  - NOT verified by a build: `npm ci` cannot complete in this session
    (`cdn.sheetjs.com` is blocked by the proxy, 403), so eslint and the
    production build did not run. The JS change is one string literal plus a
    comment inside an existing branch.

- [ ] ~~LITE-GATE-1 original finding, kept for the reasoning:~~ **Lite's
  "can't list until approved" gate is enforced in the DATABASE, not the UI.**
  `openAddListing()` (`SalesmanLite.jsx:850-857`) has no approval check at
  all; the real block is RLS policy `salesman_inserts_own_listings`
  (`supabase/migrations/20260426_enforce_salesman_lite_suspension.sql:38-40`),
  `WITH CHECK (dealer_id = auth.uid() AND is_active_salesman())` —
  `is_active_salesman()` reads `profiles.is_active`, which starts `false`
  for every new signup until an admin approves them. The insert is rejected
  with a toast in `CarForm.jsx:2130`. Removing this is a migration, not a
  component change, and `AccountReviewBanner.jsx:6-9` ALREADY claims a
  pending seller can list while under review — the banner's own copy is
  currently false. Decide: loosen the RLS check (e.g. allow the insert but
  keep the listing unpublished/hidden from the marketplace until approved),
  or drop the gate outright and let the review queue catch bad listings
  after the fact. Needs the owner's call on which failure mode is
  acceptable before writing the migration.

- [x] **PREM-MINI-1 DONE 2026-09-12 — the page renders for a seller awaiting
  review, with an owner-only "finish your page" note.** Migration
  `20260912c_minipage_visible_while_pending.sql` + `SalesmanProfilePage.jsx`.
  - **The root cause was worse than "hasn't finished onboarding": NO seller
    could ever activate themselves.** `SalesmanOnboarding.activate()`
    (`:519-536`) writes `is_active: true`, and the BEFORE trigger
    `prevent_profile_privilege_escalation()` reverts exactly that transition
    (`IF NEW.is_active = true AND OLD.is_active = false THEN NEW.is_active
    := false`) for every caller that is not a superadmin. Probed live: the
    seller's own write returns `rowcount=1` and the value does not change.
    So `decide_user_approval()` is the ONLY thing that can flip it, and
    EVERY new seller's mini page 404'd until the owner approved them by
    hand. Combined with LITE-GATE-1 they could neither list a car nor have a
    page — a signup could do nothing at all until a human intervened.
  - **That `is_active: true` line in `activate()` is dead code that reads as
    working.** Deliberately NOT removed here (onboarding is its own
    concern), but it should go or be made honest — see PREM-MINI-2 below.
  - Fix widens `get_salesman_by_slug` by ONE case rather than dropping the
    check, same reasoning as LITE-GATE-1: `is_active = true OR
    approval_status = 'pending'`, with `suspended_at` / `account_status` /
    `deleted_at` re-asserted. The re-assertion is load-bearing — a seller
    suspended BEFORE ever being approved still has `approval_status =
    'pending'`, so the approval clause alone would have un-hidden them.
  - `CREATE OR REPLACE`, not DROP + CREATE: the return type is unchanged so
    the anon/authenticated/service_role grants survive untouched (verified
    with `has_function_privilege`, not by reading the migration back). One
    signature, no overload.
  - Probed live as `anon`, six states, each with the row state asserted:
    pending -> 1 row (the fix); pending+suspended, rejected, deleted,
    approved+suspended -> 0 rows; approved+active -> 1 row (unchanged).
  - **Cars are unaffected in both directions.** `public_car_listings` filters
    on `is_active` independently, so a pending seller's page renders with
    zero listings until approval — the shell, exactly as asked.
  - Owner-only note (`SalesmanProfilePage.jsx`): renders only when the
    viewer's own id matches the profile id, lists what is missing (car,
    photo, banner, bio — ordered by what actually earns a buyer) and links
    to that tab in whichever panel their role resolves to. It waits for
    `viewerHome` rather than guessing, so a Premium seller is never sent to
    the Lite panel. A buyer never sees it.
  - NOT verified by a build (`npm ci` still blocked by `cdn.sheetjs.com`,
    403). Both changed files syntax-checked with esbuild. NOT eyeballed in a
    browser.
  - **Decision to revisit if you disagree:** a pending seller's page is now
    public, not owner-only. Their name/photo/bio are visible with no cars
    before you have approved them, which is a mild "look, I'm on Drevo"
    laundering vector. Owner-only would also have satisfied the ask. One
    clause in the RPC if you want it tightened.

- [ ] **MINI-LIGHT-1 follow-ups** (the light agent page shipped 2026-10-03 per
  `docs/mockups/agent-page-light.html`, in `src/pages/SalesmanProfilePage.jsx`):
  - "Since <month> on Drevo" is NOT shown: `get_salesman_by_slug` does not return
    `created_at`. Adding it changes the function's return type = DROP + CREATE
    (re-assert anon EXECUTE), so batch it with the next migration on that RPC.
  - Cards are a local `AgentCarCard`, not `ShowroomCard` (owner decision (b)):
    ShowroomCard carries an Agent/Dealer chip and its own WhatsApp gate, both
    wrong on the agent's own page. Revisit only if the two card designs drift.
  - Reviews render through `ReviewsSection` (full list + write form), not the
    mockup's one-quote summary card; its red "Sign in to write a review" pill
    is ReviewsSection's own styling, shared with CarDetailPage.

- [ ] **PREM-MINI-2: `SalesmanOnboarding.activate()` writes `is_active: true`
  and the database throws it away.** Found while doing PREM-MINI-1 and proven
  live (see above). The line reads as though a finished onboarding activates
  the account; it never has. Either drop it, or move activation into a
  SECURITY DEFINER function if self-activation is ever meant to be a thing.
  Leaving it is how the next person concludes activation "should" work and
  builds on a no-op.

- [ ] ~~PREM-MINI-1 original finding, kept for the reasoning:~~ **a Premium
  mini page shows "Agent not found" for ANY account that hasn't finished the
  full onboarding wizard — not just empty ones.** `get_salesman_by_slug`
  (`20260815b_block_suspended_deleted_from_marketplace.sql:42-45`) filters
  `is_active = true`; every new signup starts `is_active = false`
  (`handle_new_user`, `20260422_add_plan_column_to_profiles.sql:37-44`)
  until the LAST step of `SalesmanOnboarding.activate()`
  (`SalesmanOnboarding.jsx:519-536`) flips it. Anyone who hasn't reached
  that exact final write — abandoned a step, a failed upsert, shared their
  link mid-onboarding — gets "doesn't exist," not an empty shell.
  `SalesmanProfilePage.jsx:120,232-237` never checks listings/photos; it
  never gets that far. Two-part fix: (1) let the page render on
  `is_active=false` too, gated only on `role='salesman' AND slug IS NOT
  NULL`, so the empty shell the owner wants ("atleast the shells are there")
  actually shows; (2) once it renders, add the nudge copy the owner
  described ("your mini page is empty, list some cars, add a profile
  picture and a banner") — visible only to the account's OWNER viewing
  their own page, never to a public visitor.

- [x] **PUSH-PROMPT-1 DONE 2026-09-12 — and the measurement found the real
  reason the owner sees no notifications.** `PushPromptStrip` now also mounts
  on the Lite panel, the Premium panel and the platform console home.
  - **Push is NOT broken. `push_subscriptions` live: 11 rows, 8 users, one
    registered the same day.** VAPID is configured and devices register
    fine, so nothing here was a plumbing bug.
  - **The devices are all SELLERS. `superadmin` has ZERO, `dealer` zero,
    `owner` zero** (salesman_full 5, salesman_lite 2). So every
    `notify_ops()` alert — new signup, listing awaiting review, KYC
    submitted (including the PUSH-5 fix shipped the day before), error
    spikes — was being raised correctly and delivered to nobody, because the
    owner's own account has never registered a device. That is the whole
    "the notification still isnt up" report. Nothing needed fixing in the
    sender; the receiver was never signed up.
  - Why it stayed that way: the ONLY route to registering a device was
    `PushToggle`, which lives in Settings on the panels and in Safety >
    Alerts in the console. `AdminPage.jsx:311` already had a comment
    predicting exactly this ("...would stay unreachable until they happened
    to open Security > Alerts"). `push_register_device` cannot be called
    automatically — the browser requires a user gesture — so a prompt
    somewhere visible is the only possible fix.
  - Mounted in three places, all reusing the ONE component rather than a
    second implementation: Lite (after the account banners), Premium (inside
    the content wrapper, not beside the sidebar — that container is a flex
    ROW on desktop), and the console's Home tab. All three sit OUTSIDE the
    tab switch so one dismissal holds for the visit, and all three stop
    rendering for good once `subscribed` is true.
  - Suppressed on the `chat` tab in both panels: `SellerInbox` mounts its
    own copy above the thread list, and two identical asks on one screen is
    worse than none.
  - Three small extensions to the shared component, no fork: a `seller_home`
    and an `admin` copy set (a dashboard ask names enquiries and bookings,
    not just chat replies), a `boxed` layout (its single top border reads as
    an unfinished edge when it is not dividing two panes), and optional
    `client` / `userId` props. The last is required, not cosmetic: the
    console runs on the isolated `platformClient` session and
    `push_subscriptions` is RLS'd on `auth.uid() = user_id`, so saving the
    admin's device through the main client would file it under whichever
    dealer is signed in on that browser — the same rule `PushToggle` and
    `usePushNotifications` already follow.
  - `PANEL_THEME` is exported from the strip so the two panels and the
    console share one palette instead of three copies. It reads
    `theme/tokens`, and deliberately does NOT import `THEMES` from
    `ChatThread` — Premium lazy-loads the chat bundle and a static import
    there would have pulled it back into the first paint.
  - NOT verified by a build (`npm ci` blocked, `cdn.sheetjs.com` 403); all
    four changed files syntax-checked with esbuild. NOT eyeballed in a
    browser, and the actual permission prompt is untested from this session.
  - **Owner action still required, and no code can do it for you:** open the
    console (or either panel) and press Turn on. Until a device registers,
    ops alerts still have nowhere to land.

- [ ] ~~PUSH-PROMPT-1 original finding, kept for the reasoning:~~ **push
  notifications are opt-in by accident, for both Lite and Premium.** `push_register_device` only fires from a manual click
  inside `usePushNotifications.enable()` (a user gesture is required by the
  browser, so nothing can auto-register on signup). `PushToggle` is buried
  in Settings (`SalesmanLite.jsx:6879`, `SalesmanPremium.jsx:5129`). The one
  proactive nudge that exists, `PushPromptStrip`
  (`src/components/chat/PushPromptStrip.jsx`), only mounts inside chat
  (`SellerInbox.jsx:185`, `ChatThread.jsx:398`) — a brand-new seller who
  hasn't opened Settings AND hasn't gotten a chat message never sees a push
  prompt at all. This is almost certainly the whole "notifications still
  isn't up" complaint. Fix: a dashboard-level prompt strip (same pattern as
  `PushPromptStrip`, reused or adapted) that fires once, early, for both
  Lite and Premium, independent of chat.

- [x] **PWA-2 DONE 2026-09-12 — no defect in the install logic itself, but
  two real gaps found, one of which explains the missing ops pushes.**
  Checked first, rather than "fixing" a prompt that works: the manifest is
  complete and correct (`vite.config.js:35` — name, short_name,
  `display: standalone`, `start_url`, `id`, `scope`, 192 + 512 icons with a
  plain-`any` 192), so Android's installability criteria are met and
  `beforeinstallprompt` has no reason not to fire. The module-scope listener
  (`installPrompt.js:47`) already handles the event arriving before React
  mounts. Nothing there needed changing.
  - **REAL FIX 1 — `/platform` was excluded from the install prompt, and
    that closed a loop.** `APP_PREFIXES` (`InstallPrompt.jsx:32`) left the
    console out as "the isolated superadmin console", which confuses AUTH
    isolation with whether the person wants the app on their phone. iOS
    permits web push ONLY to an installed PWA, so an owner running the
    console from an iPhone was never invited to install, could therefore
    never grant push, and every `notify_ops()` alert had nowhere to land —
    the same zero-devices measurement as PUSH-PROMPT-1. The admin is the
    user most dependent on alerts arriving while the app is shut. Added.
  - **REAL FIX 2 — dismissal hid the prompt for 30 days with no way back.**
    `snoozeInstallPrompt()` writes `drevo_install_snooze` to that device's
    localStorage for 30 days, which is unreachable from a phone without a
    debugger. So "it doesn't show on mobile" and "I tapped Not now once,
    weeks ago" are indistinguishable — to the owner AND to anyone testing a
    fix. `?install=1` now lifts the snooze (only the snooze: an installed
    app and an in-app webview still correctly get nothing).
    **This is most likely why the owner's phone showed nothing** — add
    `?install=1` to the URL to re-test.
  - **NOT changed, all correct as written:** `isInAppBrowser()` excludes
    Facebook/Instagram/TikTok/Line/Android `wv` webviews, which genuinely
    cannot install anything; `isIOSSafari()` excludes Chrome/Firefox/Edge on
    iOS, which create a bookmark rather than an install. If the phone test
    was a link opened from Instagram or WhatsApp, or from Chrome on iOS,
    both silences are the right behaviour and not a bug.
  - Syntax-checked with esbuild; no build (`npm ci` blocked). NOT tested on
    a real phone from this session — that one needs the owner.

- [ ] ~~PWA-2 original finding, kept for the reasoning:~~ **install prompt
  likely excludes real mobile traffic via in-app browsers, not mobile
  itself.** `isInAppBrowser()`
  (`src/utils/installPrompt.js:142-145`) blocks Facebook/Instagram/Line/
  WeChat/TikTok/generic Android `wv` webviews from ever seeing the prompt —
  no such exclusion exists on desktop, and no `matchMedia`/viewport check
  excludes mobile outright. Before changing anything: confirm which browser
  the phone test actually used — a link opened from Instagram/WhatsApp IS
  an in-app webview and the exclusion there is correct (a PWA cannot
  install from inside one). If the test really was mobile Chrome/Safari
  directly, this needs a live repro, not a guess.

### Large builds — real effort, not quick fixes

- Note kept from PREM-I18N (done in #480): `ms.json` has no `*_one` plural keys on purpose.
  Malay has one plural category (`other`), so i18next can never select an `_one` key. Do not "fix" this.

- [x] **LITE-SETTINGS-1 DONE 2026-09-12 — Lite's Settings is five sections
  with a rail, not one 570-line scroll.** Sections, by what a seller is
  actually doing: **Profile** (avatar, cover, profile basics) · **Contact &
  Location** (address/IC card incl. bio, social links) · **Selling**
  (viewing hours, selling terms) · **Alerts** (push, Telegram) ·
  **Account** (ID verification, language, danger zone).
  - Desktop gets a 190px sticky rail; mobile gets a horizontal scrolling
    pill row — the house rule for this layout, not a drill-in menu, so there
    is never a state where the seller is looking at nothing.
    `LITE_SETTINGS_NAV` (`SalesmanLite.jsx:761`) is the one list driving it,
    mirroring Premium's `SETTINGS_GROUPS`. Labels translated, keys added to
    both locales.
  - `saveBtn` is lifted out and rendered by the three sections that own
    profile fields. The form state already lived on the page, not in the
    section, so switching section never drops what was typed and saving from
    any of them persists all of it — same contract as Premium.
  - **Telegram MOVED from "Profile basics" to Alerts.** It was three cards
    away from the push toggle while answering the same question ("where do
    alerts reach me"); Premium already pairs them. This is the mis-grouping
    the split was for.
  - **Two deep links would have broken and were caught before shipping** —
    this is the part worth remembering, because nothing about them is
    visible in the settings file itself. Both jump into Settings expecting a
    field to be on screen, which stops being true the moment sections are
    tabbed: `onEditBio` (`:3719`, the StarterTasks "add a bio" nudge) scrolls
    to `#lite-bio-field`, which now lives in **contact**; the Telegram setup
    modal (`:8998`) sends the seller to the Telegram field, now in
    **alerts**. Both now select their section before switching tab. Any
    future deep link into Settings has to do the same.
  - Checked for the same failure in the product tour: every `data-tour-id`
    in the file is on a nav/sub-tab element or the always-visible Settings
    header, so no tour step rings something now hidden.
  - **How it was done, given no build available:** every block was moved
    VERBATIM by line range and reassembled — nothing was retyped or edited
    inside a section — then verified three ways: esbuild parses the file,
    all 13 section markers still appear exactly once, and all 371 non-blank
    lines of the original settings region are still present (the single
    intentional exception is the old fixed `maxWidth: 560` wrapper, replaced
    by the responsive shell). `saveBtn`: 1 definition, 3 usages.
  - NOT eyeballed in a browser and NOT built (`npm ci` blocked by
    `cdn.sheetjs.com`, 403). The structure is verified; the LOOK is not.
    Worth one pass on staging at 375px before trusting the spacing — the
    moved blocks keep their own `marginBottom: 24` inside a container that
    also sets `gap: 16`, so a couple of seams may read loose.

- [ ] ~~LITE-SETTINGS-1 original finding, kept for the reasoning:~~ **split
  Lite's Settings tab into one tab per subject, mirroring Premium's
  already-built pattern.** `renderSettings`
  (`SalesmanLite.jsx:6526-7098`) is one 570-line function with no sub-nav,
  13 subjects in a single scroll: avatar (`:6731`), cover photo (`:6765`),
  viewing hours (`:6783`), ID verification (`:6789`), profile basics
  (`:6800`), push (`:6877`), selling terms (`:6881`), location/IC
  (`:6928`), bio (`:6952`), social links (`:6994`), language (`:7022`),
  danger zone (`:7068`). Premium already solved exactly this shape
  (`SETTINGS_GROUPS`, `SalesmanPremium.jsx:183` — rail nav on desktop,
  drill-in menu on mobile, per UX-1 above) — reuse that pattern rather than
  inventing a second one for Lite.

- [x] **PREM-LEADS-ALERTS-1 DONE 2026-09-12 — one trigger, and the audit's
  own claim was half wrong.** Migration `20260912d_lead_soft_delete_fanout.sql`,
  applied live, backfilled and probed.
  - **Why anything leaked: a lead is SOFT-deleted.** `handleDeleteLead`
    (`SalesmanPremium.jsx:1671`) and `useLeads.js:98` only set
    `is_deleted = true`. Every foreign key into `leads` is written for a HARD
    delete — `chat_threads` SET NULL, `scheduled_nudges` CASCADE and 15 more —
    so not one of them ever fires. The schema looks like it cleans up after
    itself and never does.
  - **CORRECTION to the audit: there were never any orphaned
    `salesman_notifications`.** Checked all 158 live rows — `ref_id` never
    points at a lead in ANY of the seven types (`new_booking`,
    `chat_message`, `broadcast`, `new_enquiry`, `listing_approved`,
    `platform_broadcast`, `listing_rejected`); they reference bookings, chat
    threads and listings. The one type that could is `nudge_due`, and it
    references the NUDGE, not the lead. Zero of those exist because no nudge
    has ever fired in production.
  - **The real orphan was the chat thread, and it was measurable: 2 threads
    still carrying a deleted lead's id.** `useChat.js:133` embeds
    `lead:lead_id(id, stage)` with no is_deleted filter, so the thread kept
    rendering the dead lead's stage pill. That is the "it still exists
    somewhere else" in the report.
  - **NOT fixed by filtering the embed, deliberately.** `leads` RLS returns
    only rows where `salesman_id = auth.uid()`, so `SellerInbox.jsx:201`
    separates "not yours to see" from "no lead" on `lead_id` set + `lead`
    null. Filtering a deleted lead out of the embed lands the thread in the
    "it's in the dealer pool, not yours" state — telling a rep a real buyer
    belongs to someone else, the one thing that file says never to do.
    Clearing the link makes both sides honest.
  - Nudges were already handled, but only by the 5-minute `fire_due_nudges()`
    sweep, so a rep could delete a lead and keep being nudged about it for
    another five minutes. The trigger uses the SAME dismissal statement as
    the cron (`status='dismissed', actioned_at=now()`) so the two can never
    drift on what a dismissed nudge looks like.
  - Deliberately untouched: `appointments.lead_id` and
    `whatsapp_enquiries.lead_id`. A booked viewing and a received enquiry
    are events that really happened; deciding the pipeline card is dead does
    not un-book the appointment.
  - Probed live in a rolled-back transaction: thread link cleared, open
    nudge dismissed (1 dismissed / 0 open), and — the assertion that
    matters — the conversation and the thread row BOTH survive. Backfill
    verified: 0 orphans left, and the 10 threads whose lead is alive were
    untouched, so it did not over-clear. One trigger, one function
    signature, enabled.
  - There is no un-delete path anywhere in the app (every `is_deleted: false`
    is on an INSERT), so clearing the link is not destroying a recoverable
    state. If an undo is ever added, this trigger has to be revisited.

- [ ] ~~PREM-LEADS-ALERTS-1 original finding, kept for the reasoning:~~
  **deleting a lead is a soft flag, and nothing downstream is told.** `handleDeleteLead` (`SalesmanPremium.jsx:1671-1682`)
  and `useLeads.js:98-105` only set `leads.is_deleted = true` — the row and
  everything pointing at it stays. Three real orphans: (1)
  `salesman_notifications` rows already inserted for that lead are NEVER
  cleaned, ever; (2) `scheduled_nudges` only gets dismissed by the
  `fire_due_nudges()` cron sweep, up to ~5 minutes later
  (`20260823_raptor_scheduled_nudges.sql:63-78`); (3) `chat_threads.lead_id`
  is never cleared, so a deleted lead's thread still points at it
  indefinitely. The pipeline UI itself is fine (`staleLeads` recomputes
  immediately client-side) — the leak is entirely in already-fired
  notifications and the chat linkage. Fix needs one cleanup path (ideally a
  DB trigger on `is_deleted` flipping true — same "one trigger does
  everything" rule as the won-lead trigger) rather than three per-surface
  patches.

### Contained fixes

- [x] **ONBOARD-ENTER-1 DONE 2026-09-12.** `src/utils/onboardingKeys.js`
  (`advanceOnEnter`), attached to the per-step container `.eo-form` in BOTH
  wizards — it is keyed on `step`, so only one step's markup is ever mounted
  and the handler can't reach another step's button.
  - **It clicks the step's OWN button instead of calling its advance
    function**, which is the part worth keeping: every CONTINUE carries its
    validation in a `disabled` prop (`!form.state`, `!pwValid`,
    `!canSubContinue`…), and a disabled button ignores `.click()`. So Enter
    inherits every rule for free and cannot drift from the button.
    Duplicating those conditions is how the two would end up disagreeing.
  - Targets `button.eo-btn:not([disabled])` — `eo-ghost` is BACK, which
    Enter must never fire. Textareas keep Enter as a newline; checkboxes and
    radios keep theirs, so the legal-consent gate is untouched.
  - Worth knowing why it mattered on mobile: Enter is the phone keyboard's
    "Go" key, so the most natural way to move through a signup was a no-op.

- [ ] ~~ONBOARD-ENTER-1 original finding:~~ **Enter key does nothing in
  either onboarding wizard.** Neither `DealerOnboarding.jsx` nor `SalesmanOnboarding.jsx` uses
  a `<form>`/`onSubmit`, and no input has `onKeyDown` — zero matches in
  both files. Step advance is pure button `onClick`
  (`DealerOnboarding.jsx:690,724,756,784`;
  `SalesmanOnboarding.jsx:846,894`). Fix: wrap each step in a `<form
  onSubmit>` calling the same next-step handler, or add `onKeyDown`
  checking `e.key === 'Enter'` on the step's inputs.

- [x] **LITE-STARTER-1 DONE 2026-09-12 — three bugs, and the same three
  existed in Premium.**
  - **Position.** It was already below the account banners but buried inside
    `renderDashboard` under the Monthly Goal and the highlighted-listing
    card — several screens down on a phone. A setup checklist nobody scrolls
    to is not a setup checklist. It is now the first thing in the dashboard
    column.
  - **The flash — this was the interesting one.** `loading` flips as soon as
    the PROFILE resolves (`:1503`), while listings are a separate, later
    fetch seeded from an empty cache (`:899`). So the card rendered with
    `listingCount: 0` and told a fully set-up seller to add their first car,
    for the fraction of a second before the real count arrived. That is
    exactly the "it still appears for a second when I logged in, time and
    time again" report. New `listingsLoaded` flag, set when the listings
    promise settles, gates both the render and the all-done check — before
    it resolves, "have they added a car" is simply unanswerable.
  - **Dismissal never persisted.** `starterHidden` was `useState(false)`
    with nothing written anywhere, so the card returned on every login no
    matter what was finished or dismissed. Now written to
    `profiles.starter_tasks.dismissed` via the existing `markStarterTask` —
    the same place `minipage_visited` already lives, so no new column and no
    second mechanism.
  - **Finishing all three now retires it for good**, which is the other half
    of the ask. The effect deliberately does NOT write back to local
    `profile` state: doing so would unmount the card mid-session and the
    seller would never see the "you're set up" state they just earned. It
    stays for this visit, and is gone on the next load.
  - **Fixed in Premium too, unasked.** `SalesmanPremium.jsx:496` had the
    identical `useState(false)` with no persistence and the same
    unguarded render (`DashboardTab.jsx:500`). Patching only Lite would have
    left the shared component with two different behaviours — the exact
    drift the house rules exist to prevent.
  - Declaration order checked in both files (the dependency array is
    evaluated during render, so `profile`/`myListings` must be declared
    above the effect — they are: 261/337 in Premium, 797/899 in Lite).
    esbuild parses all three files. NOT eyeballed in a browser.

- [ ] ~~LITE-STARTER-1 original finding:~~ **the "get set up" checklist is
  two bugs, not one.**
  (1) Position: it IS already below the review banner
  (`SalesmanLite.jsx:8520-8531` banner, then `renderDashboard` at `:8533`),
  but it's buried mid-dashboard inside `renderDashboard` (`StarterTasks`,
  `:3694-3708`), not pinned at the top like the owner wants. (2) Flash-then-
  vanish: `loading=false` fires as soon as the profile resolves (`:1486`),
  while `myListings` is a separate, later async fetch that seeds empty
  (`:886`) — so `starterTaskState()`
  (`src/components/onboarding/StarterTasks.jsx:37-41`) briefly reports
  "listing not done" for a fully set-up seller until the listings query
  lands. (3) Dismissal never persists: `starterHidden` is `useState(false)`
  (`:1178`), set only via `onDismiss` (`:3706`) — nothing is written to the
  profile or localStorage, so it reappears every login regardless of
  completion. Fix: move the card above the dashboard body, gate its "done"
  check on `!loading && listingsLoaded` instead of just `!loading`, and
  persist "all three done" (or explicit dismissal) to the profile row so it
  stops rendering once finished.

- [x] **ADMIN-IC-BADGE-1 DONE 2026-09-12.** Blue "IC submitted" pill on the
  account row (`AccountsTab.jsx:410`) and in the detail drawer's pill row,
  from ONE condition (`icSubmitted`) so the two can't drift. No new query:
  `ic_last4` and `kyc_submitted_at` were already on every row
  (`AdminPage.jsx:506`) and were only being rendered as plain text deep in
  the drawer, so an account waiting on an ID check looked identical to one
  that had never submitted anything.
  - Suppressed once `is_verified`, because the green "verified" pill beside
    it then says strictly more and two pills about one fact is noise.
  - Checked against live data before shipping, so it is a discriminating
    signal rather than always-on: of 13 accounts, **4 would show the new
    pill**, 3 are already verified, 6 have submitted nothing.

- [ ] ~~ADMIN-IC-BADGE-1 original finding:~~ **admin account rows already
  have the IC data, just never show it as a badge.** Accounts render as table rows in
  `AccountsTab.jsx`, not cards — the row (`:398-428`) shows only a green
  "verified" pill from `is_verified` (`:410`); the KYC fields
  (`profiles.ic_last4`, `kyc_submitted_at`, already fetched in
  `AdminPage.jsx:506`) are buried as plain text inside the detail drawer
  (`AccountsTab.jsx:571,573`), not visible at a glance. Add a blue "IC
  submitted" pill next to the existing verified pill at `:410`, driven by
  `ic_last4 IS NOT NULL` or `kyc_submitted_at IS NOT NULL` — no new query
  needed, the data is already in hand.

- [~] **PREM-LISTINGS-2 MOSTLY DONE 2026-09-12 — three of the four parts
  shipped; the pixel-level spacing pass still wants a browser.**
  - **Edit in the detail popup — DONE, in BOTH panels.** Premium passed only
    4 actions (Copy Link, WA Caption, AI Caption, Broadcast), so opening a
    car to look at it and then wanting to change something meant closing the
    popup and hunting for the card again. Added as the FIRST action — it is
    the only one that changes the listing; the rest copy or announce it — and
    it closes the popup BEFORE opening the edit sheet (overlay rule 3).
    `SalesmanLite.jsx` had the identical gap and got the same action, since
    the owner's rule ("every button on the card should appear in the detail
    popup") is not Premium-specific.
  - **Add-on marker — DONE, and deliberately INLINE.** Listings carrying
    `included_services` (4 live) now show a small `Sparkles + count` pill
    inside the existing meta row, with the service names as its tooltip. It
    is in that row rather than on its own line precisely because of the
    owner's rule: a card with add-ons must not be taller, nor push its own
    text lower, than one without. As built it adds ZERO height.
  - **Two real height inconsistencies fixed.** The status strip and the
    "Live on Drevo" bar are mutually exclusive (one always renders) but used
    different vertical padding — `5px 12px` vs `4px 14px` — so every card
    differed by 2px depending on status, and the inset disagreed with the
    content below it. Both are `5px 14px` now, matching the content padding.
    The meta row also gained a `minHeight`: a listing with no
    mileage/engine/transmission/colour collapsed that line to zero and
    everything below it sat higher than on its neighbours.
  - **Popup button clipping — a plausible cause fixed, NOT reproduced.** The
    action column was `flex: 0 0 200px`, which cannot shrink, so it overflows
    the dialog (and gets clipped by it) whenever the dialog is narrower than
    left-pane + 200. Now `0 1 200px` with `minWidth: 0`, and the buttons
    wrap instead of overflowing — the house rule for exactly this shape.
    Mobile was already full-width, so that was never the failing case.
  - **STILL OPEN — needs eyes on a real browser.** The remaining height
    variance is structural: three blocks inside the card render conditionally
    (listing-quality bar only under 90%, the CVR row, the photo nudge under
    3 photos), so the middle of one card can sit lower than another's even
    though the grid already equalises row height and pins the action bar with
    `marginTop: auto`. Making those reserve space unconditionally is the fix,
    but it trades blank space for alignment and that is a judgement call that
    needs to be SEEN at 375px and on desktop. Not done blind.

- [ ] ~~PREM-LISTINGS-2 original finding:~~ **card spacing + missing add-on
  icon + no Edit in detail popup.** Three separate small fixes in
  `src/pages/salesmanPremium/ListingsTab.jsx` /
  `src/components/CarDetailPopup.jsx`: (1) no add-on badge exists on the
  listing card at all today (the "add-on" the owner means is likely
  `deal_products`/`included_services` — needs a decision on which one,
  then a small badge added consistently); (2) card height varies listing-
  to-listing because five blocks render conditionally (status strip, "Live
  on Drevo" bar, completeness bar under 90%, CVR row, photo nudge under 3
  photos — `ListingsTab.jsx:401-586`), so cards with fewer active blocks
  sit shorter than ones with more — the "no card taller, no text lower"
  complaint; (3) `CarDetailPopup` only receives 4 actions from Premium —
  Copy Link, WA Caption, AI Caption, Broadcast
  (`SalesmanPremium.jsx:6754-6783`) — Edit is genuinely missing there, it
  only exists on the card (`ListingsTab.jsx:596-625`). Fix (3) is a
  one-line addition to the actions array; (1) and (2) need the add-on
  decision first, then reserving fixed slots for the optional blocks so
  every card is the same height whether or not each block renders.

- [x] **PREM-PIPELINE-LABEL-1 DONE 2026-09-12 — the label now follows the
  data, in all FIVE places it was wrong.** The card said "Last contact:
  {timeAgo(lead.updated_at)}" directly above a badge reading
  `last_contacted_at`, so one card could say "Last contact: 2d ago" AND
  "Never contacted · 4d" at once. Both were technically true and together
  they were nonsense: the lead was EDITED two days ago and nobody had ever
  called the buyer.
  - Fixed by making the LABEL honest rather than moving the badge — the
    badge is the signal that must not drift (see PREM-4). New shared helper
    `lastTouch(lead)` in `src/lib/leadsHelpers.js`, beside `followUpStatus`
    so the two can't diverge: it says "Last contact" only when
    `last_contacted_at` exists, and "Last activity" otherwise.
  - It was not one site, it was five, across three panels — Premium card +
    detail row, Lite card, Salesmanpanel card + detail. All five now read
    the helper, so the next change is one function.

- [ ] ~~PREM-PIPELINE-LABEL-1 original finding:~~ **two different timestamps
  with a misleading label.** "Last contact" (`SalesmanPremium.jsx:2818-2820`)
  reads `lead.updated_at`, which bumps on ANY edit — a note, a stage
  change, an AI re-score. "Never contacted · 4d" comes from
  `followUpStatus()` (`src/lib/leadsHelpers.js:240,246`), which
  deliberately reads `last_contacted_at`, NOT `updated_at` (comment at
  `leadsHelpers.js:225-226` explains why — this was the PREM-4 fix already
  in this file). So the card can correctly show both at once: someone
  edited the lead 2 days ago, but nobody actually contacted the buyer in 4
  days. Fix is a rename, not a data fix: relabel line 2819 to "Last
  activity" so it stops reading as a contact claim, or drop it from cards
  where the follow-up badge already covers the real signal.

- [x] **PREM-SIDEBAR-ICON-1 DONE 2026-09-12.** Both nav rows rendered
  `MessageSquare`, so they were distinguishable only by their text. The tour
  copy in the same file had always drawn the distinction the nav never
  applied — `MessageSquare` for Inbox (`:5998`), `MessageCircle` for Chat
  (`:6003`) — so that is what was applied, rather than picking a third icon.

- [ ] ~~PREM-SIDEBAR-ICON-1 original finding:~~ **Chat and Inbox use the
  identical icon.** Both
  nav entries render `<MessageSquare>` (`SalesmanPremium.jsx:2498-2501` and
  `:2509-2513`). The onboarding tour copy already treats them as visually
  distinct — `MessageSquare` for Inbox, `MessageCircle` for Chat
  (`:5946,5951`) — so the fix is applying that same distinction to the
  actual nav array.

- [x] **PREM-TODAY-REMOVE-1 DONE 2026-09-12 — section gone, and the state
  behind it went with it.** Removed from
  `salesmanPremium/DashboardTab.jsx` along with everything it was the only
  consumer of: the `aiFollowups` / `followupsLoading` state and the
  `fetchFollowupSuggestions` call in `SalesmanPremium.jsx`, the props
  wiring, and the now-unused `UpgradeBanner` / `AiLoadingState` imports.
  Leaving those behind is the "dead code that reads as working" trap
  (cf. PREM-MINI-2) — the git history has the implementation when the
  Anthropic credits are funded and it gets rebuilt.
  - **Scoped to Premium on purpose.** `Salesmanpanel.jsx` (the panel for a
    salesman under a dealer) has its OWN copy at `:2451` and keeps it — the
    owner's request was in the Premium audit. `SalesmanPanelHelp.jsx:52`
    still documents it and is rendered only by that panel, so the help text
    stays accurate. Say the word if it should go there too.

- [ ] ~~PREM-TODAY-REMOVE-1 original finding:~~ **remove "What to do today,"
  rebuild later once the AI API is paid for.** `src/pages/salesmanPremium/DashboardTab.jsx:
  290-330+` — the developer's own comment there already flags it as
  removable ("Flagging this in case you want it gone too"). Coupled state
  to remove alongside it: `aiFollowups`/`followupsLoading`
  (`SalesmanPremium.jsx:688-689`) and `fetchFollowupSuggestions` (`:2390`),
  passed into `DashboardTab` at `:6604-6620` — pulling the section without
  removing these leaves dead code, per the original comment's own warning.

### Audited, no action needed
- [x] **VERIFY-BADGE-AUDIT: "Get Verified" → admin review queue works
  end-to-end, confirmed 2026-09-12.** `submit_kyc`
  (`VerifyIdentity.jsx:140`) → `kyc_documents` + `profiles.kyc_submitted_at`
  → `get_pending_kyc()` → `UserApprovalsTab.jsx:90,97,125` with
  `kindFilter="kyc"` matched from `AdminPage.jsx:1310`. No broken hop
  found. (The push notification on submission was already fixed separately
  as PUSH-5, above.)

## Reported by the owner — 2026-09-06 batch

Eight items came in together. Two are fixed (below, struck through); the rest
are here with what is known so far. Splitting them because they are four
different concerns and the house rule is one per session.

### Blocked on the owner
- [x] **LOGO-1: both logos are in.** Files supplied as white-on-transparent
  lockups (wordmark + red underbar), trimmed of their ~85% transparent padding
  and committed as a PNG in `public/` (349x58) and
  `public/logo-shiftos.png` (354x59).
  **A third file exists and matters: `public/logo-shiftos-dark.png`.** The
  dealer dashboard is a LIGHT surface, so the supplied white wordmark would be
  invisible on it. That variant is the same artwork with the wordmark
  recoloured to `#111827` (the dashboard's own ink) and the red bar left
  exactly as drawn, alpha preserved. If the brand ever changes, regenerate it
  from the white one rather than editing it by hand.
  Wired at: `MarketplaceHeader.jsx` (dark bar, white file, 26px / 22px under
  980px), `DashboardPage.jsx` sidebar + mobile bar (light, dark file, 20px /
  16px), `SalesmanPremium.jsx:2565` mobile nav (dark, white file, 18px).
  Two consequences to decide on, neither done unilaterally:
  - the header no longer says **.MY** — the supplied lockup is "DREVO" only,
    and bolting a gold `.MY` onto a finished logo is the kind of thing
    DESIGN.md calls out. One line to restore if it should stay.
  - ~~a red **"S" badge still sits immediately left of the wordmark**~~ —
    **DONE 2026-09-07, owner asked for it.** Removed from both DashboardPage
    spots, both SalesmanLite headers, all three SalesmanPremium headers and
    both Salesmanpanel headers. One exception recorded there: the dealer
    MOBILE bar's wordmark was `hidden sm:block`, so the badge was the only
    brand mark below 640px — the wordmark is now always visible at 14px
    instead (`DashboardPage.jsx:10562`).
  Still TEXT, deliberately out of scope: `Footer.jsx:300`,
  `MarketplaceFooter.jsx:280`, `DealerPendingApproval.jsx:57`,
  `DealerOnboarding.jsx` (3), `AuthConfirmPage.jsx:93`. Say the word and they
  can take the image too.
- [x] **LOGO-3: every brand lockup now carries the image, not the word.**
  Rule applied: a wordmark in a NAVBAR or a focal position (a centred
  full-screen brand, a split-screen panel head) becomes the logo; the name
  inside a sentence stays text. 22 swaps across 16 files:
    - salesman dashboards, 2 each (desktop rail + mobile bar):
      `SalesmanLite`, `SalesmanPremium` (+ the mobile nav done earlier),
      `Salesmanpanel`
    - the for-dealers site `ShiftOSPage` — its `Logo()` component, used twice
      (nav 34, footer 28); the image height tracks the `size` prop
    - `FeaturePage` (same lockup, its own copy)
    - auth + onboarding: `LoginPage` x2, `ResetPasswordPage` x3,
      `AuthConfirmPage`, `BuyerAuthPage` (Drevo, not ShiftOS),
      `DealerOnboarding` x3, `SalesmanOnboarding` x4, `SalesmanSetup`,
      `DealerPendingApproval`, `WaitlistPage`
    - legal: `TermsPage`, `PrivacyPage`
  `/for-salesmen` (`SalesmanLiteLanding`) needed nothing — it mounts
  `MarketplaceHeader`, so it inherited the Drevo logo already.
  Every one of these is a DARK surface, so the supplied white file is used
  throughout. The ink variant is still only for the light dealer dashboard.
  **Deliberately left as text** (the name is inside a sentence, 11-12px, not
  the focus): "Powered by ShiftOS" in `Footer.jsx:300` and
  `MarketplaceFooter.jsx:280`, and "ShiftOS · Initializing" in
  `SciFiLoader.jsx:252`.
  **CLOSED 2026-09-07:** the "S" badge is gone from the three panel families
  and the dealer dashboard (see LOGO-1). Two marketing surfaces deliberately
  keep their own: `ShiftOSPage`'s gradient S tile and `MarketplaceHeader`'s X —
  neither was in the owner's ask. `LoginPage.jsx:410` (the 2FA challenge
  screen) also still has one; it was not named either.
  Same pass shrank every logo render site about 20% (panels 18 -> 15, dealer
  sidebar 20 -> 16, login/auth 26 -> 21, onboarding/legal 22 -> 18,
  marketplace header 26/22 -> 21/18, ShiftOSPage `size * 0.62` -> `* 0.5`).
  Dead style keys left behind on purpose (harmless, and they live in shared
  style objects): `S.name` in Terms/Privacy, `styles.brandText` in
  ResetPassword, `S.brandText` in SalesmanSetup.

- [x] **LOGO-2 (found while doing LOGO-1): `hidden xs:inline` on the dashboard
  mobile bar was dead.** `xs` is not a breakpoint in `tailwind.config.js` —
  only `2xl` is customised — so it compiled to a plain `hidden` and the ShiftOS
  wordmark on that bar has never been visible to anyone. Now `hidden sm:block`,
  which is what it was reaching for and keeps the logo off a 375px bar that
  already carries a burger, a badge and a truncating page title.

### Located 2026-09-07 — ready to build
- [x] **PREM-1: the stale-lead glow in the Premium pipeline. TWO defects, both
  confirmed in code.** Owner's spec: in the Leads stage pipeline, a lead that
  has gone unanswered for a period gets a red outline wave, and it pulses for
  about one second when you open that stage.
  Lite already does exactly this. Premium does not, for two separate reasons:
  1. **Premium never fires it from a stage.** `triggerGlow` exists
     (`SalesmanPremium.jsx:316`) but has only two callers — `jumpToLead`
     (`:323`) and the prop handed to DashboardTab (`:6324`). Lite calls it from
     seven places, and the one that matches the spec is the stage pill at
     `SalesmanLite.jsx:5234`: `setMobileLeadStage(stage)` then
     `triggerGlow(staleInStage.map(l => l.id))` — open a stage, every stale lead
     in it pulses. Premium has no equivalent, so viewing a stage glows nothing.
  2. **Premium's wave is BLUE, not red.** The keyframes at
     `SalesmanPremium.jsx:5913` are hardcoded `rgba(59,130,246,…)`;
     Lite's (`SalesmanLite.jsx:5120`) use `C.accent`, the red. So even on the
     one path that does fire (a nudge jump), the owner sees a blue ring, never
     the red one they are describing.
  Fix: give Premium's stage view the same `triggerGlow(staleInStage)` call, and
  drive `sp-lead-glow` off the accent token instead of a hardcoded blue —
  the same duplication rule as everywhere else, one definition of the colour.
  Still unexplained and worth one screenshot before shipping: the "flat red
  diagonal slash" in the original report. Nothing found so far draws a diagonal;
  it may simply be the ring rendering clipped inside a card with
  `overflow:hidden`, which the fix above would need to account for.
  **DONE 2026-09-11. Both defects fixed, exactly as scoped above.**
  - **Fires from a stage now, through ONE handler.** `openStage(stage)`
    (`SalesmanPremium.jsx:2697`) sets the stage and pulses the stale leads in
    it. Premium had TWO copies of `onClick={() => setActiveLeadStage(stage)}` —
    the mobile pill row (`:3015`) and the desktop rail (`:3137`) — and adding
    the glow to each separately is how the next drift starts, so both call the
    one handler. `staleIdSet` is built from the page's existing `staleLeads`
    state (`:316`, the 48h + overdue-follow-up set), so no surface gains a query.
  - **The wave stays BLUE on Premium — owner's call 2026-09-11, overriding the
    original spec above.** It was shipped red first (the spec said red, and Lite
    is red); the owner saw it and chose blue for Premium. Lite stays red, and
    that difference is now DELIBERATE, not drift — do not "fix" one to match the
    other.
    What actually changed and must stay changed is the DUPLICATION, not the hue:
    `sp-lead-glow` (`:6089`) interpolates `withAlpha(C.info, …)` instead of a
    hardcoded `rgba(59,130,246,…)`, and settles back to `C.border`. `C.info` IS
    `#3b82f6` = `rgb(59,130,246)`, so the colour on screen is byte-identical to
    what was there before — the win is that it now has ONE definition and the
    next change is one token, not four literals. Premium already imported that
    token module (`:120`); the blue was hardcoded next to the token all along.
    The `prefers-reduced-motion` fallback carried its own copy of the literal
    and now reads the same token.
  - One line beyond the two defects, same principle: the lead card's resting
    border was the literal `rgba(255,255,255,0.07)` (`:2739`) while the glow's
    last keyframe settled to `C.border`. Identical values today, and exactly the
    pair that drifts. The card reads the token now, so the wave provably lands
    on the colour the card actually rests at.
  - **The `overflow:hidden` worry was unfounded — do not "fix" it.** The class
    sits on a card with `overflow:hidden`, but that clips CHILDREN, never the
    element's own outward `box-shadow`. Lite's card is structurally identical
    (`SalesmanLite.jsx:4957`, same `overflow:hidden`) and its ring renders fine.
  - Still NOT explained, and still wants one screenshot: the "flat red diagonal
    slash". Nothing in either file draws a diagonal. Now that the ring is red
    rather than blue, the likeliest reading is that the slash WAS the intended
    glow all along, seen at a stage boundary — worth one look before anyone
    opens a second bug for it.
  - Verified: eslint clean, all 7 test suites pass, production build clean.
    NOT eyeballed in a browser from this session.

- [x] **PREM-2: "Set reminder" on the Premium pipeline card did nothing — and it
  was quietly breaking three other things. FIXED 2026-09-11.** Owner reported it
  ("pipeline stage card, reschedule or notification button doesn't work").
  **Reschedule is fine** — the booking detail sheet's reschedule is fully wired
  (`SalesmanPremium.jsx:4390-4425`: input, save, cancel). Not the bug.
  **"Set reminder" was dead, and it is the THIRD time this exact shape has bitten
  this file.** The button (`:3736`) set `followUpModalLead`, and nothing in the
  file rendered anything for it. `saveFollowUp` (`:1651`) existed with **no
  caller at all**. Same failure as PREM-B2 (test-drive sheet: state declared,
  set, never rendered) and the Link Car modal (its own comment at `:3423` says
  "nothing rendered for it, so the button did nothing at all").
  **Why this one cost more than a dead button.** `follow_up_at` was READ in four
  places in Premium and WRITTEN in none, so no Premium rep could set a follow-up
  anywhere in the product. Everything keyed on it was therefore dead too:
  - `staleLeads` (`:830`) is `overdueFollowUp && noRecentActivity` — an AND, so
    with `follow_up_at` never set it is **always empty**.
  - so the follow-ups KPI always read 0, the tab-return browser notification
    (`:1541`) could never fire, and PREM-1's brand-new stage glow pulsed
    nothing — the two reports are one bug chain, not two bugs.
  Fix: ported Lite's follow-up modal (`SalesmanLite.jsx:7504`) into Premium in
  Premium's own dark tokens, portalled per overlay rule 1, added to the combined
  `anyOverlayOpen` scroll lock (`:649`), and deliberately NOT registered with
  `useModalHistory` (overlay rule 5 — it is a lightweight popup with its own
  Cancel and overlay-click close).
  **One bug in Lite's version deliberately NOT copied:** its quick presets build
  dates with `toISOString().slice(0,10)`, which is UTC. Malaysia is UTC+8, so
  pressing "Tomorrow" before 8am local returns YESTERDAY's UTC date — i.e. it
  silently sets the reminder to today. Premium's version builds the date from
  local parts, the same way the reschedule picker at `:4390` already does.
  **Lite still has that off-by-one — see PREM-3.**
  Verified: eslint clean, all 7 test suites pass, production build clean.
  NOT eyeballed in a browser from this session.

- [x] **PREM-4 DONE 2026-09-11 — and the answer was not the one the question
  asked for. ONE shared rule, measured off the right column.**
  The question was "AND or OR?". Researching it turned up a bigger problem and
  two more copies of the rule, so the fix is a single definition in
  `src/lib/leadsHelpers.js` (`followUpStatus` / `isLeadStale` / `compareFollowUp`)
  that Lite, Premium, Salesmanpanel and the dealer board all read.
  - **FOUR definitions existed, not two:** `leadsHelpers.isLeadStale` (used by
    Salesmanpanel + `LeadGridCard`), Lite's byte-identical private copy,
    Premium's different one, and `thisWeek.js` / `OutreachHub.jsx:96` — which
    were already using the RIGHT signal while the pipeline used the wrong one.
  - **The real bug was the COLUMN, not the boolean operator.** Every pipeline
    copy measured inactivity from `updated_at`. That moves on ANY write — a
    note edit, linking a car, an AI re-score, a stage change, a trigger — none
    of which reached the buyer. So a rep who opened a lead and typed a note
    silenced its alarm for a whole stage window without calling anyone. Live
    count at the time: **16 of 68 open leads had been edited with no contact
    ever logged.** The codebase already knew this — `SalesmanPremium.jsx:1586`
    and `SalesmanLite.jsx:2229` both carry "not a contact event, so it stamps
    updated_at only" comments, and CLAUDE.md calls `last_contacted_at` the
    heartbeat of "This week". The pipeline was simply never brought across.
    The rule now measures from `last_contacted_at`, falling back to
    `created_at` so a never-contacted lead's clock starts when it arrived.
  - **It returns a REASON and a rank, not a boolean.** `never_contacted` >
    `reminder_due` > `gone_quiet`, the same order `thisWeek.js` already ranks
    by — a pipeline badge that disagreed with the documented call list would
    send a rep to a different name than the list told them to work.
    `compareFollowUp` sorts worst-first and every surface uses it.
  - Kept: per-stage windows (new 5h ... deposit_taken 72h) and OR semantics.
    Premium's AND is gone. `isLeadStale` survives as a thin wrapper so the
    existing boolean callers did not have to change.
  - Premium's lead card chip now reads the shared rule. It used to fire ONLY on
    an overdue manual reminder, and exactly ONE lead in the live pipeline has a
    reminder set — so the chip was invisible on 67 of 68 cards that needed a
    call. It says "Never contacted · 3d" / "Gone quiet · 5d" now.
  - `tests/followUp.test.mjs`, 28 assertions, `npm run test:followup`, wired
    into `npm test`. The first block is the regression guard: a fresh
    `updated_at` must NOT clear a lead contacted 40h ago. If someone moves this
    back onto `updated_at`, that is the test that fails.
  - **WHAT THIS DOES NOT FIX, stated honestly: the count is still 68 of 68.**
    The rule explains the pipeline, it does not shrink it. Measured after:
    **46 leads never contacted at all, average 73 days waiting**, and 22 gone
    quiet, average 52 days. A badge that fires on 100% of the board still tells
    a rep nothing by itself — the reason and the ranking are what make it
    usable. See PREM-5.
  - Verified: eslint clean, all 8 test suites pass, production build clean.
    NOT eyeballed in a browser from this session.

- [ ] **PREM-5: 46 buyers asked and nobody ever answered — that is the actual
  finding, and no code change fixes it.** Surfaced by PREM-4's measurement, not
  a bug report. Of 68 open leads: 46 have NO contact ever logged (average 73
  days since they enquired) and 22 have gone quiet (average 52 days). 31 of the
  68 are over 90 days old.
  Two things worth deciding, neither of them a defect:
  1. **A lead this old is not a lead.** Consider an auto-archive (or a "cold"
     bucket) past some age, so the board shows work a rep can actually do
     today. Without it the follow-up badge fires on everything and gets
     ignored, which is the state it is in now.
  2. **Is `last_contacted_at` being stamped by every path that should?** Today
     only `logCall`, OutreachHub and `handleThisWeekContacted` write it. Tapping
     WhatsApp from a card almost certainly counts as contact to the rep, and if
     it does not stamp, leads will keep reading "never contacted" after the rep
     has in fact messaged them — which would make the new reason wrong in the
     one direction that loses trust fastest. Worth auditing before adding the
     archive above.

- [x] ~~**PREM-4 (NEEDS A DECISION): Lite and Premium disagree on what
  "needs follow-up" MEANS.**~~ Superseded by the entry above. Original finding
  kept for the reasoning:
  - Lite (`SalesmanLite.jsx:1353-1357`): `overdueFollowUp || stale`, an **OR**,
    with a PER-STAGE window (`FOLLOW_UP_HOURS[l.stage] ?? 48`).
  - Premium (`SalesmanPremium.jsx:830-832`): `overdueFollowUp && noRecentActivity`,
    an **AND**, with a flat 48h.
  Consequence: on Premium a lead counts as needing follow-up ONLY if the rep
  remembered to set a date AND it lapsed AND nothing touched the lead for 48h.
  On Lite, going quiet for the stage's own window is enough on its own. So the
  same pipeline on the two products reports different numbers of leads needing a
  call — and Premium's is the far quieter one, which is backwards for the paid
  tier.
  Recommendation: make Premium match Lite (OR, per-stage hours), and lift the
  rule into ONE shared helper both import, rather than a third copy. Not done
  unilaterally — it changes what every Premium follow-up count, the KPI and the
  stage glow report, and that is a product call.

### AUTH-10: one post-login router — CODE DONE 2026-09-26, needs staging click-through
- [~] **Built: `src/utils/postAuthRoute.js` `resolvePostAuthRoute`**, used by
  LoginPage, AuthCallbackPage, AuthConfirmPage and ResetPasswordPage (guarded by
  `npm run test:postauth`). Also: every "Dashboard" link (Header,
  MarketplaceHeader, SalesmanProfilePage, useBuyerGuard, BuyerAuthPage) now
  selects `ROUTE_PROFILE_COLUMNS` — they selected only role/dealer_id/plan, so
  `isPremiumSalesman` said "no" for every Premium rep and they went via
  /salesman-lite. SalesmanLite's guard now uses `isPremiumSalesman` (it used
  plan alone while Premium also needs payment: an unpaid or expired Premium
  account looped Lite <-> Premium forever). `push_home_path` fixed live
  (migration `20260926a`). Before prod: click through password, Google, magic
  link, reset code and a signup-reminder link for dealer, Lite, Premium, linked
  salesman, manager and buyer on staging.
- [ ] Confirm `RESEND_FROM_EMAIL` is set on the edge functions — without it
  invites/setup/reminder emails fall back to Resend's sandbox sender, which
  only delivers to the Resend account owner.

### Auth hardening — asked for 2026-09-07, investigated, NOT yet built
Owner's ask: rate-limit sign-in, password reset and magic link; stop offering
the reset link after ONE wrong password (make it three); put Turnstile on every
login page. What the code actually looks like today:
- [x] **AUTH-3 DONE 2026-09-07: two of the three login pages had no brute-force throttle.**
  `login_throttle_check` / `_fail` / `_clear` (3 wrong passwords in 15 min ->
  60s lock, enforced in the DB) is wired into `LoginPage.jsx:328,351,397` only.
  Missing from `BuyerAuthPage.jsx:110` (buyer sign-in) and — the one that
  matters — `AdminPage.jsx:400`, the platform console. That is the superadmin
  credential, and it accepted unlimited password guesses.
  Fixed by one shared implementation, `src/utils/authThrottle.js`
  (`throttleCheck` / `throttleFail` / `throttleClear` + `RESET_AFTER_FAILS`),
  imported by all three pages. It takes a `client` argument because /platform
  runs on the isolated `platformClient` session — `login_throttle_clear` checks
  the caller's own `auth.uid()`, so the clear must go through the client
  holding the new session. It fails OPEN (a broken throttle must never be the
  reason nobody can sign in) and only a genuinely rejected credential counts
  against the lock — an unconfirmed email or a 5xx is not a guess, which
  matters most on the console: it is the one account that cannot ask anyone
  else to let it back in.
- [x] **AUTH-4 DONE 2026-09-07: the reset link was offered after ONE wrong password.**
  `LoginPage.jsx:371` sets `showForgotPassword` on the first failure.
  `login_throttle_fail` already RETURNS the attempt count and the page throws
  it away, so the gate is a one-line change: offer it at 3, which is also
  exactly when the 60s lock lands — "wrong password 3 times, try again in 60s
  or reset it below". Keep one exception: an account with no password at all
  (Google/magic-link user) still gets the magic link on the first try, because
  that is not a wrong guess.
  Shipped exactly that on both `/login` and the buyer page. The permanent
  "Forgot password?" button (`LoginPage.jsx:929`, `BuyerAuthPage.jsx:419`) is
  untouched — this only changed what the page VOLUNTEERS. Probed live before
  shipping: four consecutive `login_throttle_fail` calls returned attempts
  1, 2, 3 and then held at 3 while locked, so the message cannot inflate past
  three, and `login_throttle_check` refused for the whole 60s.
- [x] **AUTH-5 DONE 2026-09-07: password reset, magic link and resend had no app-level limit.**
  `LoginPage.jsx:174,205,569` and `BuyerAuthPage.jsx:86,164` call Supabase
  directly. Anyone can type someone else's address and mail-bomb them, bounded
  only by Supabase's own per-address cooldown. Note the tradeoff before
  building: a throttle keyed on a client-supplied email is also a way to lock a
  victim OUT of their own reset for the window, so keep the window short
  (15 min, self-healing) — the same accepted tradeoff `login_throttle_fail`
  already carries.
  Built as `auth_email_action_gate(p_email, p_action)` + the table it counts in
  (migration `20260907a`): sliding window per (email, action), 3 sends per 15
  min, and a REFUSED attempt does not extend the window — hammering the button
  must not push the legitimate owner's wait further out. Per action so a full
  reset bucket never blocks the magic link. Table has RLS on with zero policies
  and its default anon/authenticated grants revoked; the definer function is the
  only door, because counting rows must not become a way to ask whether an
  address requested a reset. Wired at `LoginPage.jsx:181,216,602` and
  `BuyerAuthPage.jsx:99,224`, always before the send. Probed live: 3 allowed /
  4th refused at 900s, second action kept its own budget, refusals did not
  extend, window rolled over, junk address passed through with no row, and as
  anon the gate worked while a direct table read was refused.
  Still unthrottled, deliberately out of the owner's stated scope: the signup
  confirmation resend at `SalesmanOnboarding.jsx:409`. Same gate, one line, if
  it should be covered too.
- [x] **AUTH-6 DONE 2026-09-07: Turnstile on every auth entry point. LIVE ON
  PROD — captcha toggle ON, PR #373 + #374.** All 13 auth calls carry a
  `captchaToken`. Owner tested password login and password reset on prod after
  the toggle: both work. GUEST CHAT IS STILL UNTESTED — that is the one path
  with no form and no visible widget, so test it before trusting this.
  - **TIMING — the mistake, and do not undo the fix (PR #374).** The first
    version rendered the widget with `execution: 'execute'`, which defers the
    whole Cloudflare handshake until `execute()` is called — and that call sat
    inside the submit handler. Every login and password reset on PRODUCTION
    took about ten seconds. The widget now solves at RENDER time (Turnstile's
    default) and parks the token; `getToken()` hands over the parked one and
    re-arms in the background, so the common path is instant. A captcha the
    user waits for is a captcha put in front of your own front door.
    Note for any future rollback: the slowness was CLIENT-side and had nothing
    to do with the Supabase toggle — the hook runs whenever
    `VITE_TURNSTILE_SITE_KEY` is set and Supabase merely ignores the token when
    the toggle is off, so turning the toggle off would not have helped.
  - **Token expiry is handled, and was not at first.** A parked Turnstile token
    goes stale after ~5 minutes, so someone who opened the login page, got
    distracted and came back would have sent an expired token and been told
    THEIR PASSWORD WAS WRONG. `expired-callback` drops it and earns another,
    re-arming exactly once (deliver() already re-arms when a caller waits;
    doing both abandons the challenge the first reset just began).
  - `src/hooks/useAuthCaptcha.js` — the whole mechanism. An INVISIBLE Turnstile
    widget in `appearance: 'interaction-only'` mode, exposing one imperative
    `getToken()` that returns a FRESH single-use token.
    Not the existing `<Turnstile>` component, for three reasons: (a)
    `signInAnonymously()` has no form to host a widget in; (b) a Turnstile token
    is single-use and "wrong password, try again" is a login page's normal
    path, so a token captured once into state is stale by the second attempt —
    `getToken()` does `reset()` then `execute()` every time; (c) no layout or
    light/dark work on five forms for a box that is invisible almost always.
  - Cloudflare, not us, controls whether anything is visible — do NOT wrap the
    container in `visibility:hidden`, a challenge inside a hidden element can be
    unsolvable or refused. All the hook adds when `before-interactive-callback`
    fires is a dim backdrop + body-scroll lock (overlay rules).
  - `src/utils/turnstileScript.js` — one script loader, shared by the visible
    buyer-form widget and this hook. Same site key, TWO different verifiers:
    buyer-form tokens are checked by our own `/api` routes (`lib/turnstile.js`),
    auth tokens are checked by Supabase.
  - A captcha rejection comes back as HTTP 400, the same as a bad password, so
    all three password pages test `isCaptchaError()` FIRST (`LoginPage`,
    `BuyerAuthPage`, `AdminPage`). Without that a captcha failure would spend
    one of the three brute-force attempts and tell someone their correct
    password was wrong.
  - Sites wired (13): `LoginPage` x4 (magic/reset/password/resend),
    `BuyerAuthPage` x4 (magic/password/signup/reset), `AdminPage` (platform
    console — the captcha is project-wide so the isolated `platformClient`
    needs one too), `DealerOnboarding` signup, `SalesmanOnboarding`
    signup + resend, and `useChat.js` `signInAnonymously()`.
    The 9 `signInWithOAuth` calls need nothing — a redirect flow takes no token.
  - `signInAnonymously` was the dangerous one and it is confirmed, not assumed:
    Supabase docs put anonymous sign-in on `/auth/v1/signup`, the endpoint the
    captcha guards, and explicitly recommend Turnstile on it. Missing it would
    have killed every guest buyer conversation silently.
  - NOT eyeballed in a browser, and the Cloudflare docs are blocked from the
    web session, so the exact `execute`/`interaction-only` render behaviour is
    reasoned from the Supabase docs + our working widget, not observed. Watch
    the first real login after the toggle goes on.
  - Toggle lives at Supabase → Authentication → Attack Protection (direct:
    `/dashboard/project/lemdkdizdlcirhbzqlos/auth/protection`). Cloudflare site
    key and secret key BOTH start `0x4AAA`, so the prefix cannot tell them
    apart — compare against Vercel's `VITE_TURNSTILE_SITE_KEY`; if it matches,
    the wrong one was pasted.
  - STILL TO TEST: guest chat from a logged-out browser, and a magic link.

- [x] **AUTH-9 DONE 2026-09-13: you cannot sign in on a Vercel PREVIEW URL, and
  the error blamed an ad blocker for it.** Owner hit this on
  `shift-ley4rk8vg-shift-os.vercel.app` and read "Couldn't verify you're human
  — if you use an ad blocker, allow challenges.cloudflare.com". There was no ad
  blocker. Cloudflare returns error **110200 = this hostname is not on the
  widget's domain list**, the widget produces no token, Supabase (captcha
  toggle ON, project-wide) rejects the call, and `isCaptchaError` painted the
  one generic message over it. Refreshing can never fix it.
  - WHY IT MATTERS BEYOND ONE LOGIN: the deploy pipeline in CLAUDE.md is
    "staging first, confirm on the Vercel preview". Every authenticated surface
    was unreviewable on staging — nobody could get past the login screen.
  - CODE FIX (`src/hooks/useAuthCaptcha.js`): the widget's `error-callback`
    already knew the code and only `console.warn`'d it, which is invisible on a
    phone. It now keeps it in `lastErrorCode`, and `captchaErrorMessage()`
    names the three configuration failures instead of guessing: no site key in
    this build, `110200` (hostname not listed), `1101xx` (site key invalid).
    Anything else keeps the original ad-blocker advice — that is the only case
    where it is true. Call sites: `LoginPage:369`, `AdminPage:435`,
    `BuyerAuthPage:151`. `CAPTCHA_ERROR_MESSAGE` is still exported as the
    fallback; do not point a call site back at it.
  - OWNER FIX, one time, in Cloudflare → Turnstile → the widget → Domains. Add
    the two STABLE Vercel branch aliases (verified live via the Vercel API):
      `shift-os-git-staging-shift-os.vercel.app`
      `shift-os-git-main-shift-os.vercel.app`
    Turnstile domain entries cover subdomains, which is why `old-domain` already
    covers every `<sub>.old-domain` dealer storefront and prod was never
    affected.
  - **Then always review staging on the BRANCH ALIAS, never the hash URL.**
    `shift-ley4rk8vg-…` changes on every single deploy, so allowlisting one is
    worthless a push later. `shift-os-git-staging-shift-os.vercel.app` always
    points at the newest staging deployment.
  - A separate Cloudflare "always passes" test key for previews does NOT work:
    Supabase verifies the token server-side with the real secret, so a dummy
    token is rejected there. The domain list is the only lever.
  - NOT verified from this session: whether `VITE_TURNSTILE_SITE_KEY` is scoped
    to Preview as well as Production on Vercel. Outbound fetches to
    `*.vercel.app` are blocked by the web session's network policy, so the
    built preview bundle could not be grepped for the key. If the new message
    reads "this build has no Turnstile site key", that is the answer and the
    fix is the env var's environment scope, not Cloudflare.

- [x] **AUTH-8 DONE 2026-09-07 (code): password reset is a 6-DIGIT CODE, not a
  link. NEEDS ONE OWNER STEP BEFORE IT WORKS — see below.**
  Owner reported a reset link "expired as soon as I got to work" and asked for a
  1-hour expiry. Setting 1 hour would NOT have fixed it, and this is the useful
  part to remember: the app runs the PKCE flow (no `flowType` in
  `src/supabaseClient.js:17`, and PKCE is supabase-js's default), and Supabase's
  own docs state a PKCE code is valid for **5 minutes**, is single-use, and
  "must be initiated on the same browser and device where the flow was started".
  None of that is configurable — the Email OTP Expiration setting does not touch
  it. So a reset requested at home and opened at work could never work, at any
  expiry setting. Mail scanners pre-clicking the link burn it too (Supabase
  documents prefetching as the most common cause of "expired immediately").
  A 6-digit code has none of those limits: it honours Email OTP Expiration, works
  on any device, and cannot be consumed by a scanner. Same pattern the codebase
  already uses in `BuyerEmailPrompt` for the same reason.
  - `ResetPasswordPage.jsx` — new `code` phase (email + 6 digits ->
    `verifyOtp({ type: 'recovery' })` -> the existing set-password form). The
    `expired` DEAD END IS GONE: a failed link now lands on the code form with an
    explanation instead of a full stop. Its old copy also claimed "Reset links
    last one hour", which was never true under PKCE — that wrong sentence is
    what sent the owner looking at the expiry setting.
  - `LoginPage` + `BuyerAuthPage` — copy says code not link, and the sent state
    now has an ENTER THE CODE button through to `/reset-password?email=…`.
    A code email with nowhere to type the code is the obvious failure here.
  - **OWNER STEPS — the flow does nothing until both are done:**
    1. Supabase -> Authentication -> Emails -> "Reset Password" template: replace
       the `{{ .ConfirmationURL }}` link with `{{ .Token }}` (the 6-digit code).
       Leaving the link in re-opens the mail-scanner hole, since the link and the
       code are the same underlying token.
    2. Supabase -> Authentication -> Providers -> Email -> "Email OTP Expiration"
       -> `3600` (1 hour).
  - Checked and SAFE: `create-salesman` and `invites` build their own Resend
    emails from `admin.generateLink()` (`create-salesman/index.ts:48`), so they
    do NOT use the Supabase Reset Password template and are unaffected. Their
    links are `token_hash` verify URLs, not PKCE codes, so they were never
    browser-bound either.

- [~] **AUTH-9 CODE DONE, NOT DEPLOYED 2026-09-07: setup emails claimed a
  24-hour expiry that the AUTH-8 setting makes false.**
  Two functions carried the line, not one: `create-salesman/index.ts:69` AND
  `invites/index.ts:83` (back-office manager/admin/accountant/F&I invites).
  Both now say the link is single use, do not name a duration, and point at
  "Forgot password" — which is the 6-digit code flow from AUTH-8.
  NOT naming a duration is the point: the old copy hardcoded 24 hours while the
  real number lives in a dashboard setting nobody syncs it with. That is the bug
  repeating itself, one release later.
  - Both were diffed against the LIVE deployed versions first (CLAUDE.md edge
    function rule). No drift: every structural marker matched, so there is no
    deployed-only code a redeploy would delete.
  - **STILL TO DEPLOY.** The repo change alone does nothing — these run on
    Supabase. Deploy with `supabase functions deploy create-salesman` and
    `supabase functions deploy invites`, or paste each file into the dashboard
    editor. Both must keep `verify_jwt: false` (they do their own auth check
    against the Authorization header; turning it on would break both).
    Deliberately not deployed from the web session: the MCP deploy tool takes
    the file CONTENT inline, so shipping it that way means hand-reproducing 324
    and 255 lines of account-creation and cross-tenant-authz code. The one-line
    win is not worth that class of risk on those two files.
  - CONSEQUENCE OF AUTH-8 WORTH KNOWING: Email OTP Expiration is ONE project
    setting shared by the reset code and these setup links. Setting it to 3600
    also shortens salesman/team setup links to an hour. Recoverable — the Team
    tab's "resend setup email" (`create-salesman` action `resend_setup`) issues
    a fresh one — but `invites` has NO resend action, so a back-office invite
    that goes stale has to be recreated or recovered via Forgot password.


- [x] **AUTH-7 DONE 2026-09-07: `TURNSTILE_SECRET` was NOT set on Vercel, so the
  buyer-form captcha had never verified anything.** Fixed and VERIFIED on prod —
  the probe below now returns `403 captcha_failed / missing_token`, where it
  would have returned 404 while failing open. Two traps on the way: the variable
  was first named `TURNSTILES_SECRET` (plural), which `lib/turnstile.js:15` does
  not read, and a Vercel env var only reaches a NEW deployment, so it took the
  next prod push to land. Original finding, kept because the failure mode is
  worth remembering: found from the owner's own env-var screenshot: the only Turnstile variable on the `shift-os` project is
  `VITE_TURNSTILE_SITE_KEY`. `lib/turnstile.js:16` returns
  `{ ok: true, reason: 'not_configured' }` when the secret is missing, so
  `api/enquiry.js` and `api/whatsapp-lead.js` have been waving every request
  through. The widget renders, buyers see it, nothing is checked — which is the
  worst state to be in, because it looks protected.
  FIX: add `TURNSTILE_SECRET=<Cloudflare secret>` to Vercel (check the "Shared"
  team-level tab first in case it lives there). One variable, no code change.
  VERIFY after: `curl -i -X POST https://old-domain/api/enquiry -H 'Content-Type:
  application/json' -d '{"carId":"00000000-0000-0000-0000-000000000000","name":"probe"}'`
  → `403 captcha_failed` means it is on; `404 Listing not found` means it is
  still failing open. Nothing is created either way.
  NOTE: this is the same secret Supabase needs pasted into its own dashboard for
  AUTH-6. Cloudflare secret goes in TWO places, Vercel and Supabase.

- Related, DONE 2026-09-12: **SEC-B5** — `auth_account_status` answered "does
  this email have an account here" to anyone who asked; now Turnstile-gated
  (see the full writeup further down).

### Dealer account block — owner said explicitly this is a later job
- [ ] **DEAL-1: a dealer cannot be verified even after the owner approves.**
  Latest test: approved from the platform console, the account still did not
  come out verified. Start at `set_account_suspended` / the approval write in
  `UserApprovalsTab.jsx` and check what column verification actually reads.
- [ ] **DEAL-2: the dealer record has no poskod, no SSM number, no street
  address.** Either the fields are not captured at signup/settings or they are
  captured and not persisted — check which before adding UI.
- [ ] **DEAL-3: business hours and deposit amount set in Settings do not
  appear.** Saved but not read back, or not saved at all.
- [ ] **DEAL-4: the "audit front page" controller in the Settings tab does not
  appear anywhere.** A control that governs a surface nothing renders.
  DEAL-1..4 are one investigation: they all smell like dealer settings being
  written to a column nobody reads, so triage them together, not one at a time.

### Layout / UX
- [x] **UX-1: Salesman Premium Settings was one 480px centred column.** It was
  Premium's, not the dealer dashboard's — the dealer already had the right
  shape (`SettingsTab`, `DashboardPage.jsx:1587`) and Premium had every field
  in the product stacked down one strip: verify, push, avatar, cover, viewing
  hours, twelve profile fields, four socials, selling terms, join-a-dealership
  and the tour, with nothing dividing them.
  Owner's call 2026-09-07 superseded the earlier "two columns side by side"
  spec: **same look as the dealer dashboard, separated per concern.** So it is
  the same grouped-section pattern, not a card grid — 8 sections in 4 groups
  (Profile: Public Profile / Contact & Location · Selling: Viewing Hours /
  Selling Terms · Notifications: Alerts · Account: Verified Badge / Join a
  Dealership / Product Tour), one list (`SETTINGS_GROUPS`,
  `SalesmanPremium.jsx:183`) driving a 190px rail on desktop and a drill-in
  menu on mobile. Dark tokens, not the dealer's light ones.
  Three things that had to move with it:
  - **One Save, shown in every section that owns a profile field.** The form
    state lives on the page (`settingsForm`), not in the section, so switching
    section never drops what was typed and saving from either persists both.
  - **`handleSave` now writes `telegram_chat_id`.** It did not before — the
    ONLY thing that persisted it was "Send test message"
    (`testTelegramConnection`), so an ID typed and left alone was gone on
    reload. A Save button sitting under that field which ignored it would have
    been worse than no button.
  - **Deep links name a section instead of scrolling.** `openSettings(key)` is
    the one door: the Verify-ID prompt opens `verify`, the dashboard's "add a
    bio" opens `profile` (passed down as `onEditBio` — the parent owns which
    section is open), and `/salesman-premium/merge` opens `dealership` via
    `TAB_ALIASES` rather than scrolling to `#sp-merge`. The anchor-scroll
    branch and the now-unread `tourOpenRef` went with it.
- [x] **MKT-NAV-1: no way to reach /for-salesmen from a phone.** The desktop
  marketplace nav has had a "Salesman Lite" link since it shipped; the mobile
  sheet never did, so on a phone the entry point for every agent who is not a
  dealership did not exist. Added as a plain row next to For Dealers
  (`MarketplaceHeader.jsx:505`), not an accordion — it is one destination.
  Label kept identical to desktop on purpose. Worth revisiting: naming a nav
  item after a PLAN TIER ("Salesman Lite") is the same which-one-am-I problem
  IDEA-4 describes; "For Salesmen" would pair with "For Dealers" and read as a
  destination. Not renamed unilaterally — say the word and it is one line in
  two places.
- [x] **MKT-NAV-2: the sticky filter/compare strips did not follow the
  auto-hiding navbar.** Reported 2026-09-07; already fixed earlier the same day
  in ab31a81 (PR #373) and live on prod at 45f153b, which is why re-checking
  before building anything mattered. `MarketplaceHeader` publishes its live
  height as `--mh-h` (measured, and 0 while hidden); the showroom filter bar
  (`CarListingPage.jsx:751`), its filter sidebar (`:921`) and the compare car
  strip (`ComparePage.jsx:456`) stick at `var(--mh-h, 64px)` with a matching
  `top .28s ease`, so they rise into the space the bar leaves. Hard-refresh if
  the old gap is still showing.
- [ ] **UX-2: the side tab should auto-scroll to the button that was clicked,**
  so the dropdown it opens is on screen instead of below the fold.
- [x] **UX-3: the photo count pill sat behind the back button on the car
  page.** It was `top:14/left:14` on the desktop mosaic, directly under the
  floating back/share bar. Moved to bottom-right on desktop AND mobile (mobile
  was bottom-LEFT, so the two layouts also disagreed). Bottom-right is clear of
  the centred dots (`.cdp-dots`, bottom 16px, left 50%) and of the arrows
  (`.cdp-arrow`, vertically centred). `CarDetailPage.jsx`.

### Push
- [x] **PUSH-5 DONE 2026-09-12: "ID verification submitted" never arrived as a
  phone push, and confirmed it was exactly the guess above — neither
  `submit_kyc` nor `decide_kyc_verification` inserted a notification row at
  all, so `send-push` was never the problem.** Fixed on BOTH ends of the flow
  (migration `20260912a_kyc_push_notifications.sql`):
  - **Submission → admin.** `submit_kyc` now calls `notify_ops('kyc_submitted:'
    || v_uid, …)` after the insert — same channel as new-signup/pending-listing
    alerts (Telegram ops channel + push to every superadmin), keyed per-seller
    so a resubmission inside the 15-min throttle doesn't re-alert but a
    different seller always does.
  - **Decision → seller.** `decide_kyc_verification` had the same gap in the
    other direction: once decided, the seller had no way to know except
    reloading the page. Now inserts into `dealer_notifications` (role
    dealer/owner) or `salesman_notifications` (role salesman — this is what
    covers Salesman Lite, since a solo Lite account is `role='salesman',
    dealer_id NULL` and gets routed home correctly by `push_home_path`), same
    branch `set_account_suspended` already uses. Approved → "Identity
    verified"; rejected → the actual `rejection_reason` text as the push body,
    not a generic message.
  - Both probed live inside rolled-back transactions (real profile rows, real
    superadmin claims, real `decide_kyc_verification` call) before shipping:
    a solo Lite salesman's submission produced an `ops_alert_state` row
    (proves the admin-side alert fired); a superadmin rejecting with reason
    "Photo was blurry" produced a `salesman_notifications` row of type
    `kyc_rejected` carrying that exact string as `body`, `rejection_reason` set
    on the profile, and the `kyc_documents` row purged. A dealer-role approval
    produced a `dealer_notifications` row of type `kyc_approved`. No overload
    created — `pg_proc` shows exactly one signature for each function.

### Auth — FIXED this session
- [x] **AUTH-2 (was live, blocked dealer sign-in): signing in and being signed
  straight back out** with "You hadn't used ShiftOS for 33 days, so we signed
  you out to keep your account safe."
  `useIdleLogout` kept the last-activity stamp in ONE localStorage key shared
  by every account on the browser, and nothing reset it on sign-in. Sign out,
  come back five weeks later, sign in — `check()` runs on page load before any
  pointer event can refresh the stamp, reads the 33-day-old value and signs the
  new session out. The login itself always worked; it could not survive its
  first second. Same for a second account signing in on a browser holding
  someone else's stale stamp.
  Fix: compare the stamp against `session.user.last_sign_in_at` — a stamp older
  than the login it is being applied to says nothing about that login, so it is
  reseeded instead of enforced. Plus seed on `SIGNED_IN` and clear on
  `SIGNED_OUT`. The guard is the race-free half; the listener is belt and
  braces. The 30-day window itself is unchanged and still enforced for a
  genuinely idle session.

## JPJ registration data now refreshes itself — 2026-09-05

The Market Demand tab shipped reading four year-files that had been loaded BY
HAND on 2026-09-05 and that nothing was ever going to touch again. There is no
symptom when this goes stale: the numbers still render, they are just older
every month. Migration `20260905p`, cron jobids 14 and 15.

- **Two jobs, not one, because pg_net is asynchronous.** `net.http_get` returns a
  request id and the body lands in `net._http_response` later, so a fetch and its
  parse cannot share a transaction. `reg_refresh_start()` enqueues (Mon 02:00
  UTC), `reg_refresh_finish()` drains (02:20). A response that has not arrived
  yet is left pending rather than failed, for 30 minutes.
- **Weekly, not monthly.** data.gov.my republishes the whole year-file when it
  revises anything, so a weekly pull picks up corrections and not only the new
  month. One 28MB fetch (2026's file today; it grows all year).
- **Which years: the current one, plus the previous one during Jan-Mar.** That
  window covers both late revisions to the closed year and the 1 Jan rollover,
  when the new year's file may not exist yet.
- **The truncation guard is the important part.** `reg_load_response` DELETEs the
  whole year before inserting, so a half-received body would silently wipe most
  of it and leave a table that still looks plausible. A year-file only ever
  grows, so a body under 90% of the last good load's `total_bytes` is refused and
  logged `ok=false`. Proven live inside a rolled-back probe: a 1KB body returned
  "failed: body smaller than last good load" and left all 9,087 2026 rows intact.
- Full round trip run live before scheduling: 52,571 rows and 3,048,094
  registrations unchanged, 2026 rewritten cleanly, `ok=true`. Re-running is a
  no-op, which is what makes a weekly job safe.
- `reg_refresh_queue` has RLS on and deliberately NO policy — only the SECURITY
  DEFINER job touches it. All three functions are revoked from `public`, `anon`
  and `authenticated`; verified with `has_function_privilege`, not by reading the
  migration back.
- [ ] **JPJ-1: QUEUED FOR TONIGHT (after 22:00 MYT), not yet live.** Migration
  `supabase/migrations/20261016a_jpj_refresh_alerts.sql` makes `reg_refresh_finish()`
  call `notify_ops` when a year fails (`err:jpj_refresh`) or when there has been no
  good load for 6 days (`err:jpj_stale`, catches `reg_refresh_start` never running).
  Tested on a local Postgres 16 with stubs (healthy / http 500 / parse error /
  nothing queued / old failure): one alert per bad week, none on a good one.
  After applying: confirm one overload (`select oid::regprocedure from pg_proc where
  proname='reg_refresh_finish'`) and that Monday 2026-10-19's run logs ok. Delete
  this entry then. Known gap: if cron job 15 itself stops, nothing calls the check.

## AI proxy was never metered, and would 403 the moment credits are funded — 2026-09-05

> **DEPLOYED 2026-09-05** — `ai-proxy` v21 and `chat-assist` v2. Both were
> diffed against the deployed versions first (the repo was a strict superset:
> nothing existed only on Supabase), and each kept its own `verify_jwt`
> (ai-proxy false, chat-assist true). The DB half (`20260905m`) was already
> live. The repo/deployed gap for these two is now closed.

Found while triaging the SECURITY DEFINER grants. `ai-proxy` builds its client
as `createClient(url, anonKey)` and then passes the caller's token only to
`auth.getUser(token)` — which identifies the user but does NOT attach the token
to the client. Every query it makes therefore runs as the `anon` role. Proven
against the live DB inside a rolled-back DO block:

- The `profiles` read (`.eq('id', user.id).single()`) returns **0 rows** as anon
  — `profiles` has no anon SELECT policy — so `.single()` errors and the
  function returns **403 "profile not found"** before it ever reaches Anthropic.
  Every AI feature would fail this way. It is masked today only because
  `AI_FEATURES_ENABLED = false` (`src/utils/aiFeatureFlag.js`) while Anthropic
  credits are unfunded. **Flipping that flag would NOT have turned AI on** — it
  would have produced a 403 with no obvious cause.
- `record_ai_request` came back **`42501 permission denied for function`** as
  anon, and the code only `console.error`'d it and carried on. So the shared
  400/day per-dealer quota — the one control between a dealer and an unbounded
  Anthropic bill — has never been enforced, and the usage log has never been
  written. Evidence: `ai_request_log` has **0 rows, ever**; `ai_usage` has a
  single row from 2026-05-18, before this code path existed.

- [x] **AI-1: `ai-proxy` now uses a caller-scoped client**, the same shape
  `chat-assist` already had (`global.headers.Authorization`). RLS still applies
  to every read; the difference is that the reads run as the user instead of as
  anon. `anonClient` is kept for `auth.getUser()` only, which is its correct use.
- [x] **AI-2: a usage-record failure is now a refusal, not a warning.** Both
  `ai-proxy` and `chat-assist` return 500 "could not record AI usage" instead of
  proceeding unmetered. Deliberately fail-closed: on a paid API, an unrecorded
  request is worse than a refused one.
- [x] **AI-3: `record_ai_request` is scoped to the caller** (`20260905m`). It was
  callable by any signed-in account for any dealer id, so anyone could burn a
  competitor's daily pool to zero or poison their usage log. Guard mirrors
  ai-proxy's `resolveDealerId` exactly, which is what `get_my_dealer_id()`
  already computes; verified compatible with `chat-assist`, which resolves the
  dealer identically.
- [ ] **AI-4: the DB half is now PROVEN; only the Anthropic call is unverified.**
  Probed live 2026-09-06 inside a rolled-back DO block, acting as a real dealer
  via `request.jwt.claims`, so no fake usage was written to anyone's pool:
    - 1st call -> `count=1`, 2nd -> `count=2`; `ai_request_log` grew 0 -> 2 rows,
      so the metering path writes for real.
    - seeding `ai_usage.count = 400` then calling returns **401**, which is
      `> DAILY_QUOTA` (ai-proxy/index.ts:12) -> the 401st request of a day is
      refused. The cap binds.
    - another dealer's id -> `not authorized`; another user's id ->
      `not authorized`; as `anon` -> `permission denied for function`. AI-3 holds.
    - the `profiles` read that used to 403 as anon returns 1 row as the caller,
      and a dealer reads 0 rows of another dealer's `ai_usage` /
      `ai_request_log`. AI-1 holds.
  What is genuinely left needs funded Anthropic credits: flip
  `AI_FEATURES_ENABLED` (`src/utils/aiFeatureFlag.js`) and confirm a real
  request reaches Anthropic and lands a row. Nothing in the code or the DB is
  blocking it any more.

- [x] **AI-5 (was live, salesman caps never bound): `Salesmanpanel.jsx`
  logged AI usage to a column that does not exist.** `logAiUsage` upserted
  `ai_salesman_usage` with `usage_date`; the table's column is `date`. Every
  write died `42703 column "usage_date" does not exist` straight into
  `.then(null, () => {})`, so the counter `salesman_ai_quota_ok()` reads never
  moved and the daily caps (caption 50, wa_reply 50, rescore 20, followup 30)
  have never bound for a salesman under a dealer. The upsert also wrote
  `{ [col]: 1 }` — a SET, not an increment — so it could not have counted past 1
  even with the right column name.
  Same bug was already found and fixed in `SalesmanPremium.jsx:2272`, and
  `OutreachHub.jsx:217` was always correct — this was the third fork left behind.
  Fix: call the same `increment_ai_usage(p_feature)` RPC (SECURITY DEFINER,
  keyed on `auth.uid()` + `CURRENT_DATE`, real `+ 1`). Proven live in a
  rolled-back probe: the old insert raises 42703, the RPC twice gives
  `caption_count=2`, and as `anon` it is stopped by the `salesman_id` NOT NULL
  constraint.
  `AiQuotaBadge.jsx` was already reading `date` correctly — it was truthfully
  reporting a counter that never moved, so it showed "0 / 50 used today"
  forever. It now reflects real usage.
  **Rule this leaves behind: a quota is a counter plus a writer. A cap that
  reads a counter nothing successfully writes is not a cap, and a swallowed
  error is how it stays invisible.** Three call sites for one counter is what
  let two of them drift.

## Caller-scoping sweep — 2026-09-05 (`authenticated` is not a boundary here)

Migration `20260905m`. Same family as the anon sweep below, one grant level up.
It matters because **anonymous sign-in gives guest buyers the `authenticated`
role**, so "authenticated only" protects nothing against the public on this
project — any visitor who opens a chat can call these.

- [x] **SEC-B1 (MED, was live): `get_plan_usage(p_dealer_id)` returned ANY
  dealer's commercial position** — plan, price, listing and seat caps, active
  listings, seat count, HP submissions MTD. No caller check at all. Now scoped
  to `auth.uid()` / `get_my_dealer_id()` / `is_superadmin()`; the one caller
  (`DashboardPage.jsx:1100`) already passes its own dealer id. Verified: own
  scope returns the full object, another dealer's raises `not authorized`.
- [x] **SEC-B2 (MED, was live): `get_dealer_slug_analytics(p_dealer_id, p_days)`
  returned ANY dealer's per-salesman link clicks and WhatsApp taps.** The same
  leak `get_car_analytics` had, one level up. Every caller
  (`PerformanceTab.jsx:167`, `DashboardPage.jsx:3080` and `:4309`) hands it the
  same `dealerId` it hands `get_dealer_car_analytics` on the adjacent line, and
  that function already enforced this exact guard — so the fix was compatible by
  construction. Verified: own dealer returns rows, another dealer returns none.
  The `p_days` default is 90 and was preserved; changing it would have silently
  shortened the dashboard's analytics window.
- [ ] **SEC-B3 (open, pre-existing, unrelated to the guard): `get_plan_usage`
  returns NULL for a profile whose `plan` has no `plan_config` row.** The live
  superadmin-owned dealer account has `plan = 'superadmin'`, which is not a
  plan, so the INNER JOIN drops the row and the settings card renders nothing.
  Residue of the C4 tiering split-brain. Either add the row or LEFT JOIN and
  render the caps as unlimited.
- [x] **SEC-B5 DONE 2026-09-12 — owner's call: keep the precise answer, gate it
  behind Turnstile instead of degrading the UX.** `auth_account_status(p_email)`
  was an enumeration oracle open to `anon` (and to PUBLIC, which anon inherits
  from regardless of an anon-only revoke — same trap as the share-token
  section above). Neither of the two options originally written up here was
  taken: a rate cap would have locked out the real account owner (PostgREST
  gives the function no caller IP, so it can only key on the email being
  checked), and a vaguer answer would have killed the Google-vs-password
  branch this function exists for. Third option, not written up originally:
  **reuse the invisible Turnstile challenge already built for every other auth
  call (AUTH-6)** — a scripted scraper now has to solve a challenge per
  lookup; one real person typing one email never notices, since the widget
  pre-solves on page load.
  - `auth_account_status(text)` — EXECUTE revoked from `public`/`anon`/
    `authenticated`, granted to `service_role` only (migration
    `20260912b_gate_auth_account_status.sql`). Verified with
    `has_function_privilege('anon', …)` = false, not by reading the migration
    back — the same discipline the share-token section demands.
  - New route `api/auth-account-status.js` is now the only caller: verifies
    the Turnstile token via the existing `lib/turnstile.js` (same helper
    enquiry/whatsapp-lead use), then calls the RPC with the service-role key.
    Added to `middleware.js`'s per-IP limiter (10/min) as belt-and-braces for
    the window where `TURNSTILE_SECRET` is unset and `verifyTurnstile` fails
    open — Turnstile is the real gate.
  - `LoginPage.jsx` and `BuyerAuthPage.jsx` both swapped their direct
    `supabase.rpc("auth_account_status", …)` call for the new shared
    `src/utils/authAccountStatus.js` helper, spending a fresh `getToken()`
    right before it (the token used for the preceding failed sign-in is
    already consumed by then). Both already call `useAuthCaptcha()`, so no
    new widget mount.
  - Why this can't silently break login if the server-side service-role key
    were ever wrong: the route returns null-shaped data on any failure
    (missing key, RPC error, non-200), and both callers already treat a
    falsy status the same as "couldn't determine" — it degrades to the
    generic "no account found" copy instead of throwing. Confirmed live: the
    RPC itself still returns the right shape when called with owner
    privileges (`account_exists`/`has_password` on a real email), unchanged
    by the grant edit.
  - Left alone, deliberately: SEC-A1 (leaked-password protection, Supabase
    Pro-only toggle) is a separate, unrelated decision — not folded into this.
- [ ] **PUSH-4 (LOW, design note): `push_swap_endpoint` REDIRECTS, its sibling
  only deletes.** Both treat the push endpoint as the credential, which is
  correct — `public/push-sw.js:134` calls it from a service worker where no
  session exists, so `auth.uid()` is null by construction. But
  `push_forget_device` can only DELETE (worst case: someone loses push),
  whereas this one repoints a row to a caller-supplied subscription while
  keeping the victim's `user_id`, and does an unscoped
  `delete from push_subscriptions where endpoint = v_new`. Both need the
  victim's endpoint string, which is secret, so this is low. Written down so
  it is not rediscovered as a finding: deleting is safe under a bearer model,
  redirecting is not.

## Anon SECURITY DEFINER sweep — 2026-09-05 (two real holes closed)

Migration `20260905l_anon_definer_sweep`, applied to the live DB. The Supabase
advisor lists 127 SECURITY DEFINER functions `anon` may EXECUTE; most are
trigger functions (PostgREST never exposes those) or anon-facing by design.
Three took an argument, did real work, and checked nothing about the caller.
Each was confirmed live as `anon` inside a rolled-back DO block before the fix,
and re-probed after it.

- [x] **SEC-A1 (HIGH, was live): `login_throttle_clear(p_email)` reset ANY
  email's login lockout.** Body was one unconditional
  `delete from auth_login_throttle where email = $1`, EXECUTE granted to anon.
  The 3-strike lockout `login_throttle_fail` applies was therefore removable by
  anyone, for anyone, over the public REST endpoint — call it between password
  attempts and there is no throttle. Proven as anon: target's row went 1 -> 0.
  It now reads the caller's own email off `auth.users` via `auth.uid()` and
  clears only that row, so clearing is something you EARN by logging in rather
  than something you request by naming an email. `LoginPage.jsx:397` calls it
  right after a successful `signInWithPassword`, so a session exists by then —
  verified unbroken. Anon EXECUTE revoked. Degrades safely: with no session it
  no-ops, and `login_throttle_fail` already zeroes a counter after 15 quiet
  minutes, so a lingering row can never lock a real user out.
  Worth noting alongside ACT-6: leaked-password protection is off (Pro-only),
  so weak passwords are accepted — the throttle was the only brute-force
  control on that path.

- [x] **SEC-A2 (MED, was live): `get_car_analytics(uuid[])` leaked every
  seller's per-car numbers to anon.** It aggregated `analytics_events` for
  whatever car ids you handed it, with no ownership filter and no auth check.
  Car ids are public by design (straight off `public_car_listings`), so any
  visitor could pull views, enquiries and a 7-day series for every listing on
  the marketplace — one dealer's demand signal readable by their competitor.
  Proven as anon against 5 arbitrary public listings. It was also DEAD: the
  dashboard and salesman panel both use `get_dealer_car_analytics(p_dealer_id,
  p_days)`, which HAS the ownership check (`auth.uid() = dealer` or
  `get_my_dealer_id() = dealer` or `is_superadmin()`). Superseded predecessor
  left behind with the hole in it, zero `pg_depend` rows — dropped rather than
  patched, because a second analytics entry point is the exact drift this repo
  keeps getting bitten by.

- [x] **SEC-A3 (LOW): `cron_key_matches(p_key)` was an anon-callable oracle for
  the cron key.** Long random key so not practically guessable, but a
  yes/no oracle anyone can query at network speed should not exist. Its only
  caller (`notify-chat-unread`) runs on the service-role client, which bypasses
  grants — revoked from anon AND authenticated.

- [x] **SEC-A4: defence in depth on 11 admin/ops RPCs.** `admin_list_listing_
  reports`, `admin_resolve_listing_report`, `decide_kyc_verification`,
  `get_pending_kyc`, `get_error_logs`, `get_error_summary`,
  `get_landing_page_visits`, `get_marketplace_funnel`, `get_marketplace_top`,
  `get_platform_engagement`, `broadcast_notification`. All of them already
  raise unless `is_superadmin()`, so this changed the error and not the
  behaviour — but a grant nobody can justify is how the first two holes got
  here. `get_marketplace_stats` deliberately KEEPS anon (the marketplace header
  needs it). Verified with `has_function_privilege`, never by reading the
  migration back.

- [ ] **SEC-A5 (LOW, left open on purpose): the waitlist pair still runs as
  anon.** `waitlist_lookup(p_phone)` returns queue position + referral code for
  any phone (a membership/enumeration oracle), and `waitlist_credit_referrer
  (p_ref_code)` flips `founding_member` for a code. Neither can be revoked:
  `api/waitlist.js` is a public Vercel route that builds its client with the
  ANON key, so revoking breaks signup. Credit-referrer is weaker than it looks
  — it requires the code to already have >= 1 real referral, so it can only
  re-apply a promotion that was genuinely earned, and it is idempotent. Both
  sit behind the edge rate limit (3 req/IP/5min, `middleware.js`). Real fix is
  a service-role key for that route, which is a Vercel env change (user
  action); do that and revoke both.

## Marketplace seller trust signals — 2026-09-03 (verified + sold count shipped)

`ShowroomCard` now shows the seller's sold count and an identity-verified tick,
both off `public_car_listings` (`seller_sold_count` added via
`seller_public_stats`; `dealer_is_verified` already existed and was unused).
Rationale: Drevo owns the CRM *and* the marketplace, so it can show seller
behaviour a pure marketplace cannot observe. That is the one differentiator
Mudah/Carlist cannot copy without building a CRM.

- [ ] **TRUST-1: nothing is verified yet, so the tick renders on zero cards.**
  `select count(*) from profiles where is_verified` = 0. The plumbing is live
  and correct; it lights up the moment KYC approvals start flowing through the
  platform console Review queue. Until someone is approved, the marketplace
  shows no verification at all. Start approving, or the badge is decoration.

- [ ] **TRUST-2: reply speed is NOT shipped, on purpose — the metric is wrong.**
  The obvious third signal ("replies in ~15 min") was built up to the point of
  checking the data and then dropped. `leads.first_response_at` is stamped by
  trigger `set_first_response_at` on any STAGE CHANGE off 'new', so it measures
  CRM hygiene, not replies: one seller's median "reply" is 69,275 minutes (48
  days — someone dragging a stale card), and a rep who answers on WhatsApp but
  never touches the stage scores nothing. Best seller answers 28% of leads
  inside an hour; no honest threshold gives anyone the badge. In-app chat is too
  thin to substitute (13 threads, 62 seller messages). To make it real, stamp a
  reply time from an ACTUAL outbound reply (`chat_messages` seller message, or
  the WhatsApp tap) rather than the stage change — then revisit. Do not publish
  a buyer-facing speed claim off the stage-change proxy.

- [x] **TRUST-3 — DONE 2026-09-04, and it was a live bug, not just drift.**
  The two client-side counts were ADDED together (`soldOwned + soldAssigned`),
  so every car where the seller is both owner and assignee counted twice —
  **14 of 26 sold cars live**. The mini page was claiming roughly double what
  the marketplace card showed for the same seller. `SalesmanProfilePage` now
  reads `seller_public_stats.sold_count`, the same source
  `public_car_listings.seller_sold_count` is built from, and that view does a
  `count(DISTINCT listing_id)` over the union so it cannot double-count.

## Listing reports + buyer accessibility — 2026-09-03 (SHIPPED, follow-ups open)

All of the below is LIVE on prod (`24486e8`). Follow-ups only.

- [ ] **A11Y-2: roll `useDialogA11y` out to the rest of the buyer overlays.**
  `src/hooks/useDialogA11y.js` (role=dialog + aria-modal, focus in/restore, Tab
  trap, Escape) is written and applied to `ReportListingButton` ONLY.
  `ContactGate`, `BuyerChat`/`ChatSheet` and the CarDetailPage photo lightbox
  still have none — a screen reader keeps reading the page behind them and Tab
  walks out. There are ~76 portalled overlays in total; do the buyer-facing
  ones, do NOT hand-roll per-overlay copies.
- [ ] **A11Y-3: dealer/salesman panels are unusable with a screen reader.**
  ~709 form controls, 3 real `<label htmlFor>`. Bulk in `DashboardPage.jsx`
  (152), `Salesmanpanel.jsx` (57), `LeadDrawer.jsx` (40), `CarForm.jsx` (36).
  Deliberately deferred — owner's call that a blind car seller is rare, buyers
  first. Note the codebase's image `alt` coverage is already 100% (116/116);
  an early audit claiming otherwise was a bad grep (single-line match on
  multi-line JSX tags) — do not redo that work.
- [ ] **A11Y-4: verify with a real screen reader.** Everything shipped is
  structurally correct but was never run through VoiceOver/NVDA. Check: skip
  link appears on first Tab, grid cards announce year+model+price, report sheet
  traps focus and Escape returns focus to the flag.
- [ ] **REPORT-2: is the report flag too quiet?** It moved off the photo (the
  sticky header's Heart/Compare/Share paint over that corner and
  `.cdp-mosaic-cell` is `overflow:hidden`, so it was clipped and buried) to the
  end of the price row beside `~RM x/mo`. It is now a bare `th.textMuted` flag
  at 26px. May be too faint to find on the light the old domain card.
- [ ] **OPS-1: `dealer_risk_snapshot` (designed, not built).** The admin console
  already has Errors/Activity/Posture/Alerts tabs, so signals are surfaced — but
  each queue is an island and the fraud signals in `AdminPage.jsx` (duplicate
  plate, shared phone across accounts, rejection count) are computed ad hoc on
  every page load, only for `pending_approval` listings, and thrown away.
  Proposal: nightly edge function writes one row per dealer
  (`dealer_id, computed_at, score, signals jsonb, top_reasons[]`) from data
  already collected, and calls `notify_ops()` only on a threshold cross.
  Must stay ADVISORY — it ranks the queue, it never auto-penalises, same rule
  as reports.

## Idle logout stopped stealing links + daily traffic numbers — 2026-09-04

### The compare link that went to a login page (real user, fixed)
A test user was away ~3 days, tapped a shared
`old-domain/compare?a=…&b=…` link and landed on a bare login page with the link
gone. Cause: `useIdleLogout` ended with
`window.location.href = '/login?timeout=1'`, fired from WHATEVER page the app
happened to mount on — and `/compare` is a PUBLIC route that renders perfectly
well signed out. `LoginPage` never read `?timeout=1` either, so there was no
explanation waiting at the other end.
- Signing out is now silent and **never navigates**. The reason is parked in
  `src/utils/authNotice.js` and read once by `LoginPage`, which says "You hadn't
  used ShiftOS for N days, so we signed you out to keep your account safe."
  `?timeout=1` is still honoured for tabs/bookmarks from before the change.
- The ONE exception is `pathNeedsSession()` — a page that cannot render without
  a session reloads so its own guard runs. Public pages are left alone.
- `SalesmanPremium` had no `SIGNED_OUT` listener (Lite has always had one), so
  an idle sign-out with the tab open left the panel mounted on a dead session:
  stale pipeline on screen, every write silently rejected. It has one now.

- **IDLE-1 — DONE. `IDLE_MS` is 30 days, and the number is not arbitrary.**
  24h was never a decision anyone made out loud. 30 days is NIST SP 800-63B's
  reauthentication reference for AAL1, which is precisely what ShiftOS is:
  password/Google sign-in, no MFA, no money moving through the app. Checked
  against live sessions when it changed: at 7 days, 3 of 22 would have been cut
  on the spot; at 30 days, none.
  **Also confirmed: `not_after` is NULL on all 22 live `auth.sessions` rows**,
  so Supabase has NO session time-box or inactivity timeout of its own — the
  client-side timer is the entire logout policy. Do not assume a server-side
  backstop exists.

- [ ] **IDLE-2: the actual big-league pattern is device visibility, not a
  shorter timer.** Google/Meta/Spotify never time out a session at all; they can
  afford that because you can see your signed-in devices, kill them from
  anywhere, and get told when a new one appears. We copied the convenient half
  (a long session) and none of the safety half, so IDLE_MS stays a backstop
  until these land. The plumbing already exists for both:
  - **Signed-in devices + "Sign out everywhere"** in Settings, both panels.
    `auth.sessions` carries `user_agent`, `ip`, `created_at`, `refreshed_at`.
    Needs a SECURITY DEFINER RPC to list (device + last-used only — NEVER the
    token, and truncate the IP) and one to revoke every session but the current.
    One live user currently holds **7 sessions** and has no way to see it.
  - **New-device sign-in push.** A `salesman_notifications` row IS a push
    (`trg_push_on_salesman_notification`), so this needs no edge function: fire
    on a session whose `user_agent` is new for that user. This single alert does
    more for a stolen account than any timeout value — it reaches the rep in
    seconds instead of waiting out a timer.
  Once both ship, IDLE_MS can go effectively permanent and we are running the
  big-league model rather than an imitation of it.

### Daily traffic numbers on the Premium dashboard
Owner's call, and the right one: no new section. The existing traffic strip and
My Performance rows keep their 30-day totals and gain a small green `+N` for
today beside each.
- **The reason this needed a migration at all:** `get_salesman_analytics`
  (d0..d6) and `get_salesman_minipage_daily` bucketed by ROLLING 24-HOUR
  WINDOWS anchored on `now()`, while the dashboard chart already labelled the
  last bucket "Today". At 9am, "Today" was counting from 9am YESTERDAY. Measured
  live on the busiest seller at the time of the fix: the honest KL-today figure
  was 2, the rolling window said 5. Migration `20260904f` rebuckets both by
  Malaysian calendar day (`Asia/Kuala_Lumpur`), signatures unchanged.
- Because d6 now genuinely IS today, the badges read a bucket the dashboard
  ALREADY loads — **no new RPC, no new query on the page**, and the chart and
  the badge cannot disagree because they are the same array.
- Badges show only when the number is above zero. A `+0` on every tile every
  morning teaches people to stop reading the row.
- Lite reads `get_salesman_analytics` too, so its chart was silently corrected
  by the same migration with no client change.

## SEC sweep #2 of Salesman Premium + Lite — 2026-09-04

Second pass over both panels. Four fixed and pushed; the DB and edge halves are
already LIVE (migration `20260904e`, send-telegram **v16**).

- **SEC-TG-RELAY (fixed + DEPLOYED, v16). The August fix scoped the BOT but not
  the DESTINATION, so this was still an open relay on the platform bot.**
  `send-telegram` took `channel_id` straight from the request body and never
  checked it belonged to the caller. Any account with no bot token of its own
  falls back to the platform bot (`TELEGRAM_BOT_TOKEN`) — which includes every
  solo salesman AND every anonymous guest buyer the chat flow creates. So any
  logged-in user could send arbitrary text to any Telegram chat id and have it
  arrive from the official Drevo bot: phishing our own sellers, from our own
  brand, with no rate limit. Now the destination must be one of the ids the
  caller already saved on a profile they own (`telegram_chat_id`, their own or
  their dealer's `telegram_channel_id`), else 403 `unknown_destination`; and
  `role='buyer'` is rejected outright. `DashboardPage.jsx:1369` had to change
  with it — it only persisted the channel id when a new BOT TOKEN was typed, so
  a dealer editing just the channel would now fail the test.
- **SEC-SENTRY-URL (fixed, not yet on prod).** PostgREST puts every filter in
  the query string, so `.eq("phone", phone)` (SalesmanPremium 1785/1941,
  SalesmanLite 1687/1741/2557/2745) produced `/rest/v1/leads?phone=60123456789`
  — a real buyer's number, in a URL Sentry records as an http breadcrumb and
  attaches to every error event it sends. `sendDefaultPii:false` and the replay
  masking do NOT cover breadcrumb URLs. `src/instrument.js` now scrubs PII query
  VALUES (phone/email/ic/name/address) out of breadcrumbs and span descriptions,
  keeping the key so the URL is still readable when debugging.
- **SEC-AI-NOTES (fixed, not yet on prod) — was open from the August sweep.**
  `notes` is free text a rep typed during a call and routinely holds a phone or
  an IC; it went to the AI in the clear, on all four prompts. New
  `src/utils/redactForAI.js` mirrors the DB's `redact_for_ai` (email, IC, any
  9+-digit run — a price like "45,000 - 50,000" survives, "0123456789" does
  not). `buyer_name` is dropped from lead scoring and from the follow-up
  suggestion; it is kept ONLY in the WhatsApp draft prompt, which has to greet
  the buyer by name.
- **SEC-RESTORE (fixed + migration LIVE). A dead button that also broke the
  PDPA purge.** SalesmanLite's "Reactivate" wrote `account_status`/`is_active`
  directly; `prevent_profile_privilege_escalation` reverts both, so the update
  "succeeded" with no error and the user stayed locked out — but `deleted_at`
  was NOT guarded and DID get cleared, and `purge-deleted-accounts` selects
  `deleted_at < cutoff`, which a NULL never matches. The account could then be
  neither restored nor purged: locked out forever, data kept forever. Now
  `restore_my_account()` checks the 30-day window server-side and opens a
  one-statement escape hatch (`app.allow_self_restore`, the same shape as
  `use_dealer_invite`'s `app.allow_tenant_move`). `deleted_at`, `suspended_at`
  and `suspension_reason` are all guarded now — a suspended seller could
  previously erase the reason shown to them in `SuspendedBanner`. Live check
  found 0 stranded rows, so nobody had pressed it yet.
- **SEC-INVITE-ORACLE (fixed, migration LIVE).** `redeem_invite(text)` was
  EXECUTE-able by `anon` — an unauthenticated oracle turning a guessed code into
  a dealer id, with no rate limit. Revoked from `public` AND `anon` (a revoke
  from anon alone no-ops when the grant is held by PUBLIC; a revoke from public
  alone misses Supabase's explicit default-privilege grant to anon — this one
  needed both). Zero invite rows existed, so there was no live exposure.

**Still open — next session:**
- **SEC-INVITE-ENTROPY.** `dealer_invites.code` generation was never reviewed;
  there are no rows to sample. Before the first invite is issued, confirm the
  code is long and random enough that the (now authenticated-only) redeem path
  cannot be brute-forced, and consider a per-caller attempt limit.
- **SEC-SUSPEND-GATE.** `SuspendedBanner` is an overlay, not a gate — the panel
  underneath has already mounted and fetched. It only ever exposes the
  suspended user's OWN data, so this is a product-integrity issue rather than a
  leak, but a suspended seller can still drive the app from the console.

**Checked and found SOUND this pass — do not re-audit without a reason:** every
realtime subscription in both panels is filtered to `salesman_id`/`dealer_id`
`=eq.<uid>`; no `dangerouslySetInnerHTML`, no `console.log`, `rel="noopener
noreferrer"` on every `target="_blank"`; profile saves use an explicit column
whitelist (no mass assignment); a linked salesman cannot UPDATE a dealer's
`car_listings` (no policy grants it), so the commission_amount writes are not
exploitable; the Lite -> Premium self-upgrade is already closed by
`isPremiumSalesman` (`src/utils/salesmanPlan.js`) requiring a column the user
cannot write; `panelCache.js` redaction and logout purge are correct; Sentry
session replay is fully masked.

## SEC sweep of Salesman Premium + Lite — 2026-08-30

Three findings fixed and pushed; the server half is already LIVE.

- **SEC-TG (fixed + DEPLOYED, v15).** `send-telegram` verified the caller's JWT
  but never checked the caller had any relationship to the `dealer_id` in the
  body, then used it to look up a bot token with the service-role key. Any
  authenticated user — including an anonymous guest buyer, since anonymous
  sign-in is on for chat — could send arbitrary Telegram messages through
  ANOTHER dealer's bot, and harvest the bot's `@username` off the `not_started`
  path by enumerating ids. Now derives the dealer scope from the caller's own
  profile instead of validating the supplied one, so no version of the call can
  get it wrong; a mismatched body `dealer_id` returns 403.
  Deployed as **v15**, `verify_jwt` still false (it does its own auth). Repo and
  deployed are byte-identical again — the drift trap is closed for this one.
- **SEC-CACHE (fixed, not yet on prod).** Premium wrote raw lead rows to
  localStorage and `LEAD_SELECT` is `*`, so buyer IC numbers and home addresses
  sat in plaintext on disk. Lite had redacted since forever — the helper was a
  local `const` in Lite, which is exactly why Premium never got it. Now one copy
  in `src/utils/panelCache.js`, imported by both.
- **SEC-LOGOUT (fixed, not yet on prod).** Neither panel cleared its cached
  listings/leads/enquiries/appointments on sign-out, so a shared phone kept the
  last rep's pipeline. `clearPanelDataCache()` runs on both logouts and on
  account deletion; non-PII prefs (goal, tour) deliberately survive.

**Still open from the sweep — next session should pick these up:**
- **SEC-AI-NOTES.** `SalesmanPremium.jsx:1234` sends raw lead `notes` and
  `buyer_name` to the AI for scoring. `phone` is already reduced to
  `"present"`/`"missing"`, so someone was thinking about this — `notes` is the
  remaining gap and is free text a rep typed, which can hold a phone or an IC.
  Suggested fix: run notes through the same redaction idea as `redact_for_ai`
  before they leave the browser.
- **SEC-AI-QUOTA — DONE 2026-09-04. It was NOT accounting-only, and the
  one-line fix as written would have made things worse.** Adding
  `feature: "lead_score"` moves the call from `general` (max_tokens 1024) to
  `lead_score` (512). The request was already over budget: every lead went in
  uncapped, each answer echoed a 36-char uuid plus a sentence of `reason`, and
  the busiest rep has 82 leads — roughly 3,700 tokens of reply. The response
  truncated, `JSON.parse` threw, and `catch { /* silent */ }` swallowed it, so
  **AI lead scoring silently rendered nothing for the only two reps with enough
  leads to need it.** Fixed together: score the 40 most recently touched leads,
  answer by index instead of uuid, and drop `reason` (it was stored on every
  score and rendered nowhere). Now roughly 400 tokens against 512.

**Checked and found SOUND — do not re-audit these without a reason:** all four
`get_salesman_*` analytics RPCs embed an ownership predicate; `leads` RLS
requires `salesman_id = auth.uid()` with a matching WITH CHECK (so the id-only
lead updates in both panels are NOT exploitable — missing belt-and-braces, not a
hole); `ai-proxy` pins model/max_tokens server-side and enforces a shared daily
quota; `set_my_ic` hashes with a per-user salt and nulls the plaintext. No XSS
sinks, no raw `chat_messages` read, no secrets in either bundle.

## Marketplace hero restyle — SHIPPED 2026-09-06
Merged from `claude/marketplace-hero-styling-160xcm` at its tip. Design-audit
pass on the Drevo marketplace fold.

**Only the last look shipped, and that was deliberate.** The branch's history is
five palette passes over the same lines (dark masthead -> charcoal -> light
controls -> masthead back to near-black -> wave field). Each overwrote the one
before, so merging the tip carries the final state and none of the experiments.
Owner confirmed this cut on 2026-09-06. Do NOT go looking for the intermediate
commits as separately shippable work — they are revisions, not features.

Two structural changes from the branch's FIRST commit survive into the final
state, because no later commit undid them: the search bar sits higher, and the
budget/state pill row is gone (HERO-3).

- [x] **HERO-1: built and rendered.** The gap the branch carried — never built,
      never linted, never on staging — is closed. `npm install` still fails in
      the web container (403 on `cdn.sheetjs.com/xlsx-0.20.3`, a gateway policy
      denial, see `package.json:73`), so the local build remains impossible from
      a web session. GitHub Actions "Lint & Build" and "test" are the real check
      and both passed on the merge PR. Pushed to `staging` as well.
**The marketplace header auto-hides (added 2026-09-06).** `.mh-root` was always
`position:sticky`; what it never did was get out of the way. It now hides on
scroll down and returns on scroll up via the EXISTING `useHideOnScroll` hook
(`src/hooks/useHideOnScroll.js`, already used by Salesman Premium) — do not write
a second scroll-direction hook. It is pinned visible whenever the mobile sheet,
saved-cars panel, search field or a click-pinned mega panel is open, because all
of those render from inside `.mh-root`. Deliberately no `will-change:transform`:
it establishes a containing block for `position:fixed` descendants even when
transform is none, and `SavedCarsPanel` is fixed — which is why it is a SIBLING
of `<header>` (line 474, after `</header>`), not a child. Keep it that way.

- [ ] **HERO-2: judge the near-black navbar over the light hero.** Live now, so
      this is a look-at-it item rather than a described one. Current ramp:
      `#15171c` announcement bar -> `#0f1115` navbar -> light hero (white ->
      `#F7F6F2` wave field) -> light trust strip -> light chip strip -> light
      body. Check at 375px and ~950px.
- [ ] **HERO-3: decide on the "More filters" text link.** The pill row was
      removed as asked, but that pill was the ONLY entry point to
      `AdvancedSearchModal` on this page, so the feature was kept alive as a
      plain underlined text link (`MarketplacePage.jsx:1060`) rather than
      stranded. Owner has still not confirmed they want it. If it goes, delete
      the modal wiring with it instead of leaving orphaned code.
- [ ] **HERO-4: `#F4F3EF` search bar may be too subtle at the top of the ramp.**
      The hero ground is pure white at the top, so the dimmed field has the
      least separation exactly where it sits. Check on a real screen.
- [ ] **HERO-5 (pre-existing, out of scope, worth a cleanup):**
      `MarketplacePage.jsx` has 11 unused imports that predate this work —
      `ArrowLeftRight`, `BODY_TYPES`, `BRANDS`, `COLOURS`, `FUEL_TYPES`,
      `React`, `SkeletonCard`, `TRANSMISSIONS`, `Users`, `YEARS`, `toast`.
      Verified by diff that the hero session added none of them.

## Mini page profile fields — SHIPPED 2026-09-06 (PR #364)
Merged from `claude/llm-gating-plan-tier-0t83ei`, pushed 2026-09-05 and never
merged, which is why the fields were still missing on prod.

Root cause of the reported bug: a specialization tag only entered the array on
Enter, so anything still in the text box when Save was pressed was dropped, and
the save then wrote that empty array over the profile. `get_salesman_by_slug`
was returning the column correctly — the column was empty. Fixed by
`mergePendingTag()` in `src/utils/pendingTag.js`, shared by both panels so they
cannot drift, plus an explicit Add button next to both tag inputs.

The same "typed but not committed" shape was found and fixed on handover items
in the `DashboardPage.jsx` document generator. Also shipped: Job Title editable
from Salesman Premium, `bio`/`about_text` collapsed to one field with a real
derived meta description, and a two-column mini page at 1024px+.

## POSTER-1 — Loan poster for sellers (built 2026-10-16, was IDEA-18)
Built: "Kiraan Loan" poster from a car's menu in Lite / Premium / linked-salesman panel,
Lite 3 cars a month, Premium unlimited (see CLAUDE.md "Loan poster"). Answer to SA Studio X
(sastudiox.my): RM108/yr, 3 free, background removal, flat-rate maths.
- [ ] **POSTER-2b: offer "clean background" on the loan poster** (real photo only). The
  Studio's Remove BG works again (CUTOUT-1, on the phone, `src/lib/cutout`); the loan poster
  does not use it yet. Needs a design call: the poster is a full-width photo today.
- [ ] **POSTER-3 (owner call): the public calculator's poster button.** It sits on the car
  page and /calculator, where buyers (not sellers) see it, plus dealer dashboard + F&I.
  Decide who keeps it, then draw it with the POSTER-1 engine so there is one poster maker.
- [ ] **POSTER-4: Studio "Monthly Deal" template prints "LOW DEPOSIT · FAST LOAN" and
  "BULAN INI SAHAJA" on every poster** (`carTemplates.js:246`, `:251`). "Fast loan" reads
  as an approval promise. Remove or make them editable-and-empty.
- [ ] **POSTER-6: car poster styles (owner, 2026-11-27) - WIRED, on the branch, not on staging.** Showroom (3 colours + ribbon), Story (3+ photos), Card (colour from the photo) next to Kiraan in `LoanPosterSheet.jsx`; drawing in `components/poster/renderCarPoster.js`, rules in `utils/posterStyles.js` (`npm run test:posterstyles`). Preview and download use the same function (download is 2x, no PREVIEW word). Lite gets Kiraan + Showroom Carbon (`LITE_STYLES`, client-side look gate only). Plan + mockup: `docs/POSTER_TEMPLATES_PLAN.md`. Left: 4-car sheet from Listings > Select, cut-out hero (POSTER-2b), POSTER-4 fix, owner calls on Lite styles + ribbon list.
- [ ] **POSTER-7: 2 in 1 and 3 in 1 car poster (owner, 2026-12-18) - on staging (Dec 18), not live.** From a Threads reply that answers "S70 berapa rm?" with two variants and their monthlies. Poster sheet gets "1 kereta / 2 dalam 1 / 3 dalam 1"; a model card picks 2 or 3 variants under one photo, any other car adds 1 or 2 of the seller's own listings as rows. One deposit share (10/15/20/30%), one rate, one tenure; per-car price and rebate (Live's saved rebate prefilled). Maths in `utils/comboPoster.js` (`npm run test:comboposter`, every monthly from `loanPosterNumbers`), drawing `renderComboPoster` in `renderCarPoster.js`, UI `ComboPosterPanel.jsx`. No full-loan line (POSTER-1). Premium only for download; claims `claim_loan_poster` per listing. Owner calls: Premium-only, layout. Dec 19: set in Inter to match the v4 ad; see-through photos sized by CAR-SIZE (`comboPlace`). Catalogue photos still with a background (all Honda, all BYD, Proton Persona) fill their box as photos: they need cut-outs uploaded in Console > New car prices to match.
- [ ] **POSTER-5: Gallery page 2** (up to 6 real photos, sent with the poster as one
  WhatsApp album), and translate the sheet's own UI (it is English; the poster is BM/EN).

## SIMPLE-2 — Show every Premium tab again; make what is INSIDE each tab simpler (owner, 2026-10-25)
Owner: SIMPLE-1 (2026-10-21) hid nav links from new Premium sellers until they "earned" them
(Inbox, Sold, Analytics, Loans, Outreach). "That's not what I meant by make it simple, it's the
tabs that need to be simpler." Next session:
- [x] Undo the hiding (2026-10-25, staging): every Premium tab shows from day one (`navTabs`,
  SalesmanPremium.jsx). Sidebar + phone drawer reshaped (owner: "keep the colour, just shape and
  spacing"): shared `navRow` / `navBadge`, 232px sidebar, 40px rows, 16px icons.
- [x] Lite shows every tab from day one too (owner, 2026-10-25, staging); its full tour is back.
- [ ] Then simplify the CONTENTS, one tab per session: fewer cards, one primary action,
  the rest behind ···. Start by asking the owner which tab confuses new sellers most.
  - [x] Dashboard (2026-10-25, staging): rebuilt in the `premiumDark` palette, each fact once
    (greeting, Today strip, 4 numbers, This week, Your page, Top cars, Sold). Mockup:
    https://claude.ai/artifact/98gAj72cBKupiYBkxWTNLc. Next: move the other Premium tabs onto
    `premiumDark` too, one per session, so the panel stops looking like two apps.
  - [x] Listings (2026-10-25, staging): `premiumDark`, one fact once per card. Removed the
    "Live on Drevo" strip, the page-link bar (hardcoded the old domain), the average-quality banner
    and the photo nudge (one "improve" line now); Link moved into ···; Pending / Not approved
    pills only show while they hold a car. Next in the menu: Chat, then Leads.
  - [x] Listings pop-ups (2026-10-25, staging): edit/add sheet + CarForm, car detail popup,
    loan poster in `premiumDark`; Lite unchanged. TikTok post (Studio) left for later (owner).
    Detail popup: the 5-figure strip (repeated the title line + Specs tab) removed for Lite and
    Premium on the owner's go; Engine moved into Specs.
  - [x] Chat (2026-10-25, staging): `SellerInbox` / `ChatThread` / push strip / car picker take
    `theme="premium"`; Lite (`dark`) and the dealer (`light`) unchanged. The pipeline's ChatSheet
    (opened from Leads) still uses `dark`: switch it with the Leads tab. Next: Leads.
  - [x] Leads (2026-10-25, staging): cards + rail + ChatSheet (`theme="premium"`) in premiumDark;
    the stage buttons keep their per-stage colours (owner). Removed: the source-breakdown bar
    (Analytics has it, and it said the old name), the second heat pill (AI score wins, else rule heat),
    the "Stage: X 1/7" line (the picked stage names it), "Last contact" when the follow-up line
    already says it, the rail's repeat total, the top-bar Add Lead on this tab and the mobile FAB
    (the tab header has one). Desktop: the card grid no longer scrolls inside a 100vh-300px box
    (cut the 2nd row); the page scrolls and the rail is sticky.
  - [x] Lead panel (···) (2026-10-25, staging): premiumDark; one heat pill; "Change car" once
    (beside the car, not again in the tool row); Scripts button only on the stages that have
    scripts; a future reminder reads "Follow up Mon, 26 Oct" (was "-86393s ago"). Not yet: Add
    lead / WhatsApp / Link car / Log call / reminder pop-ups. Open: the price script's monthly is
    flat-rate maths (`price * 0.9 * 1.245 / 84`), breaks HP-EIR; should use `calcMonthly`.
  - [x] Inbox (2026-10-25, staging): Bookings (list, week calendar, detail sheet) + Lead history in
    premiumDark. Owner asked: Lead history duplicates Leads (0 of the last 60 days' enquiries lacked a
    lead) but keep both. Removed: the "Bookings (N)" / "Lead history (N)" titles (the switch names
    them), the calendar's "This week" counts card (header + Needs your OK already count), the
    Pending/Confirmed pill under a heading that says it, the four colour dots on templates, the
    never-visible "Sent" template toast. Week | List moved onto the switch's row; booking cards
    grid on desktop. Still open: the blue top-bar "Add Lead" (shared chrome, every tab) and the
    sidebar are `panel`; Confirm-on-WhatsApp pop-up (`openConfirmBookingModal`) not restyled.
    Next: the lead-panel pop-ups, then Sold.
  - [x] Sold (2026-10-25, staging): Coming up, Handover board + checklist, Customers cards, aftercare
    plans in premiumDark (shared board/checklist/aftercare via `theme="premium"`; dealer + linked
    salesman unchanged). Removed repeats: handover rows in Coming up while on the Handover pill, "N in
    processing" (pill badge), "N completed" (Show completed (N)), the checklist's own progress bar,
    the Done/Pending pill beside the round tick. No amber or blue left: due = red text, done = mint.
    "Next:" chip now ends in "…" instead of cutting mid-word. Next: Analytics.
  - [x] Sold follow-up (2026-10-25, staging): a deal's checklist opens INSTANTLY (board's saved
    steps, background refresh in parallel) and as a POP-UP in Premium (owner: slow, reloaded on
    every open, too long inside the card).
  - [x] Analytics (2026-10-25, staging): premiumDark. Removed: "sold this month" (Dashboard tile),
    the WA taps + Enquiries tiles (Dashboard tile / Inbox count); four tiles -> one tap-through
    card; Recent sales moved from Listings into the commission card; sold cars out of the per-car
    table; platform bars neutral, one "Direct" note. Next: Loans, then Outreach, then Settings.
  - [x] Loans (2026-10-25, staging): ONE flow (owner picked the merge). Loan check -> "Start the
    bank application" -> application prefilled from the check; the old New application form, its
    second DSR and "cars that fit" are gone. LoanCheck + LoanDesk in premiumDark. Open: the
    application's document list still follows how the buyer earns (DOC_SETS), not the check's own
    list; making it follow the check needs a `loan_applications` column + `get_loan_share` change
    (a migration, after midnight). Next: Outreach, then Settings.
  - [x] Outreach (2026-10-25, staging): premiumDark via `theme="premium"` on OutreachHub + NudgeQueue.
    Removed (Premium only): the four count tiles, the score ring, the footer count, the repeated
    car/price and Year; UI emojis became icons for every theme. Phone list box follows screen
    height (was ~200px tall). Open: due reminders show here AND in This week on the Dashboard.
    Next: Settings, then undo the SIMPLE-1 menu hiding.
  - [x] Settings (2026-10-25, staging): premiumDark. Shared cards take `theme="premium"`
    (VerifyIdentity, AvailabilityEditor, PushToggle, ChangePasswordCard, ReferralCard,
    MyNewModels; Lite/dealer unchanged). Removed: the read-only Username box (the Google preview
    shows the link), the name repeated on the photo card and its second upload button (photo +
    cover are one card now), each card's own heading under a header that already says it, the
    desktop header's one-line description. Fixed: language buttons lit neither on "en-US";
    "Accept bookings" text now toggles the box; delete pop-up portalled.
    Next: undo the SIMPLE-1 menu hiding.
  - Owner, 2026-10-25: finish the whole Premium renovation on staging, then release it in one go.

## LOANCHECK-1 — Loan check before any bank (built 2026-10-25, was IDEA-23)
v1 BUILT, Premium only (owner): `src/components/loans/LoanCheck.jsx`, rules
`src/utils/loanReadiness.js` (`npm run test:loancheck`), copy `loanCheckCopy.js`. Entry: lead
panel, Loans tab (walk-in), status row on the lead card. Tested in a headless phone browser
(EN 375px, BM 360px): full flow, save payload, no console errors.
- `20261025d_loan_checks.sql` APPLIED 2026-10-25 18:24 MYT on the owner's "apply now", nobody
  live. Verified: anon cannot read it, a salesman writes only their own rows and own leads, one
  check per lead.
- [x] v2 (2026-12-11): buyer fills it from a link (`/semak-loan/:token`), PDPA consent, result on the lead card + panel,
  push, This week rows, 12-month purge. Migration `20261212a_loan_check_link.sql`. Not built: document UPLOAD by the buyer
  (needs a private bucket + its own PDPA review); dealer dashboard view of loan checks (owner held it); a funnel
  count of links sent / opened / finished (columns exist, no screen yet).
- [ ] v3: one bank at a time in LoanDesk, decline reasons logged; counts say which bank fits.
- Lite: a locked "Loan check before the bank: Premium" button in the lead panel opens the
  upgrade screen (owner, 2026-10-25).
- [ ] Adoption number: share of LoanDesk applications that had a check first.
Background (from the idea):
  - **IDEA-23: Loan pre-check BEFORE any bank sees the file (owner, 2026-10-25)** — from a
    Proton SA (@ashrafxproton): buyer goes to 4-5 banks, all decline because of a new job
    or high commitments, there is no guarantor, then the SA chases more documents. "Leceh
    for both sides." The reasons were knowable in the first 2 minutes; we find out last.
    Shape: (1) a 5-question pre-check in LoanDesk before "Save application": months in
    this job / confirmed?, net pay, commitments (DSR exists), own CCRIS checked?,
    guarantor available? -> red flags + fixes (bigger deposit, cheaper car via
    `budgetMatches`, longer tenure, wait for confirmation, bring a guarantor), never an
    approval. (2) Collect the WHOLE doc set once, incl. the new-joiner / guarantor
    extras, via a link the buyer uploads to. (3) Submit 1-2 best-fit banks first, not 5
    at once: pending + approved applications show on CCRIS for 12 months (BNM FAQ). (4)
    Later: counts of each bank's decline reasons across sellers (counts only) to say
    which bank takes new joiners. Constraints: no "approval chance" score; CTOS/CCRIS
    pulls need the buyer's consent; LoanDesk is Premium + dealer-linked only and has
    ~4 rows of usage, so check discovery before adding fields. Related: IDEA-12.
    **Ashraf's answer (2026-10-25): the top decline reasons are CTOS, CCRIS, no bank
    record (thin file) and late payments on other loans.** So the credit record comes
    FIRST, not job tenure: step 1 of the pre-check = "has the buyer looked at their own
    CCRIS (free, eCCRIS) and CTOS?", late payment in the last 12 months?, any bank
    account / loan history at all? Remedies: clear arrears and wait for on-time months,
    a guarantor or bigger deposit for a thin file, fix a wrong CTOS entry before
    applying. Owner's plan (2026-10-25): wk1 questions + remedies, wk2 buyer upload link
    adapted to buyer type (incl. guarantor), wk3 staged 1-2 best-fit banks using decline
    counts; adoption metric = % of finance cases with a pre-check before the first bank.
    NOT on the Live presenter: it is on a public stream, and credit questions about a
    named buyer must never be on camera. Lite lead + Premium LoanDesk + a buyer link.
    Preview + v1 scope (2026-10-25): https://claude.ai/artifact/UwjkMD6Sccyg3PDQ9WixFH

## 💡 Ideas (unrefined — capture only, not scheduled)
- **IDEA-65: Send documents inside chat, view-only (owner 2026-12-14).** A one-tap "Send documents" button in the in-app chat:
  the buyer sees the seller's documents (geran, inspection report...) only inside that chat, with no download. Copies that can be
  kept move to WhatsApp only once both sides agree the deal is going ahead, and the two people share their numbers themselves.
  Constraints found 2026-12-14: a web page cannot stop a screenshot or a phone camera (Android's app wrapper can block screenshots;
  iOS can only detect them), so the real protection is a watermark with the buyer's name + date on every page, short-lived links,
  a view log, and blurring IC / address numbers before sending. Documents live in the private `car-docs` bucket; the chat has no
  file messages yet. PDPA: the buyer only ever sees what the seller chose to send.
- **IDEA-63: Meta ads setup as a service for dealers and sellers (owner 2026-12-13).** The owner is learning Meta Ads Manager
  hands-on (first run: the Loan check 30 s ad, `marketing/ads/drevo-ad-dsr30/`, about RM30 on WhatsApp Status or Stories) so he can
  set up and run ads for business owners. Possible later: a paid add-on, or Drevo-made ad videos from a seller's own cars. Blocked on:
  real results from the owner's own test first; no claims about reach or leads until there are numbers.
- **IDEA-62: "What video to post this week" for Premium advisors (owner 2026-12-11).** Trigger: `hakimperodua` (Premium trial
  2026-11-11 to 2026-12-11) stopped signing in on 2026-11-14 and makes his own videos with Claude instead. Idea: find what video
  content works for other car salesmen and hand Premium sellers the idea. Data check 2026-12-11: 18 standalone Premium trials in 60
  days produced 2 leads in total; Hakim had 0 leads, 0 WhatsApp taps, 9 page views. The value gap is BUYERS, not features.
  Advice given: (1) do it by hand first. The owner (or a session) collects 3 working formats a week and WhatsApps them to trial users,
  and we measure who posts. (2) Only then build it: a weekly "This week's video" card in Premium, a script filled from the seller's
  OWN car rows (price, monthly via `financing.js`, `variantExtras`), ending in their bio link (BIOLINK-1). Constraints: no scraping
  TikTok (against its terms, and it breaks); never repost or copy someone else's video (copyright); quote the format, not their
  words; no invented numbers in a script (AI rule). Not scheduled.
- **IDEA-61: "This car is quiet. Want me to post it?" for the Pro plan (owner 2026-12-11), an add-on to IDEA-34 (Pro + post to socials).**
  The app spots an underperforming listing and asks the seller whether to post it to their own socials, asks a few follow-up questions
  (which photos, what to say, which networks), shows the finished post, and posts on the seller's yes. Notes: detection needs no AI, the
  rules already exist (`pickSilentCar` / `carNextStep`, `src/utils/carCoach.js`, COACH-1); the AI only drafts the caption. The seller must
  preview and press Post on EVERY post (TikTok requires a human to preview and consent; no auto-post path, same rule as SOCIAL-1). Caption
  rules from `_shared/postCaption.js` (no invented price or claim). Blocked by: per-seller social connect (not built), the Pro tier and its
  price (Zernio charges per connected account), revenue.
- **IDEA-60: "Display mode" for the iPad that stands beside a car (owner 2026-12-10).** Most dealerships put an iPad next to the car for walk-ins.
  Idea = one link that opens a bare full-screen page for ONE car (photos, price, specs, monthly figure, QR-free contact via `sellerWaUrl`),
  no header, no menu, no sign-in, nothing a visitor can tap out of; optional rotate through the lot. Why: the buyer-facing car page
  (`CarDetailPage.jsx`) has the whole site around it. Constraints: iPad Safari kiosk (Guided Access / home-screen app), screen must stay awake,
  must survive a flaky connection (saved copy like `LIVE_CARS_CACHE_KEY`), never show cost, phone number or buyer data (CDP-3), and needs
  a plain way to leave that only staff know. Not started; first answer is whether the existing car page in the installed app is enough.
- **IDEA-58: Pro = per-car, per-platform views (owner, 2026-12-10).** On each listing in the Pro tier, show where its views came from
  (Facebook, Instagram, TikTok, WhatsApp, Google, direct...) and which platform gains or gets nothing, so a seller can decide where to post.
  The data already exists: `get_salesman_channel_breakdown` returns views + enquiries per car AND channel and Premium loads it into
  `channelMap` (`SalesmanPremium.jsx:1688`), but Premium only shows it summed across all cars (`salesmanPremium/AnalyticsTab.jsx:180`);
  only the old linked panel shows one car (`Salesmanpanel.jsx:4015`). Not plan-gated today. Limits: TikTok and Instagram captions carry no
  clickable car link, so their views arrive through the bio link (the 24h `share_src` carry-over, `refTracking.js`) and mean "this platform",
  not "this post"; views need the buyer's analytics consent so they undercount; auto-post links need `?src=<network>`. Do not take
  today's summed view away from Premium.
- **IDEA-59: "Where is the calculator?" (owner, 2026-12-10)** — 5 sellers asked where it is. The Live calculator is only a small "Live presentation" chip on the seller's OWN mini page (`SalesmanProfilePage.jsx:1204`, owner-only); neither dashboard has an entry, so one seller did their live calculation on the Premium mini page's buyer calculator (`PageCalculator.jsx`), which is not made for that. Likely fix: a clear "Calculator / Go Live" entry on the Lite + Premium dashboards and nav, named for what sellers call it, plus a first-run pointer. BUILT 2026-12-10 (owner picked one name: "Calculator (Live)"): red button in the Dashboard hero, Lite + Premium; the old row in Your page is gone. Left: the page calculator gets no "present" mode.
- **IDEA-57: Drevo as lead source for new-car advisors, "own Proton search" (owner 2026-12-07, pasted strategy write-up).** Pitch: sell RM35 as "Drevo brings you customers", not "a CRM". Most of the spine EXISTS: `/new-cars/:brand` (BRAND-HUB), `/new-cars/:brand/:model` (NEWCAR-PAGE: variant + colour, monthly, advisors list), the pick rides into the lead (NEWCAR-PICK), advisor pages `/s/:slug`, per-seller views/taps. Do NOT build the write-up's second URL tree (`/proton/saga/...`): it would duplicate the hubs and split ranking. Gap (2) BUILT 2026-12-07 as LEADPROOF-1 (docs/FEATURES.md), Premium only, on the session branch. Real gaps: (1) a STATE filter on a model's advisor list + `/new-cars/:brand/:model/:state` pages, only where 2+ advisors with a live card sit in that state (never an empty page); (2) "leads from Drevo this month" proof on the advisor's dashboard, by source page; (3) a monthly per-advisor report push. Supply on 2026-12-07: Proton 10 advisors (all with a live card; KL / Penang / Selangor + unset), Perodua 2, Jaecoo 2, Honda 1, Toyota 1 (no card). Variant pages + "paid placement" not advised: variants are chips on the model page (thin duplicate pages), and pay-to-rank breaks the "sort by Near, never filter" rule. Not scheduled.
- **IDEA-56: automatic dealer workflow, not a manual DMS (owner 2026-12-06, from the Chew Used Car pilot plan).**
  Why: the dealer dashboard records work staff still do by hand. Idea = Drevo does the repeat work around a sale (enquiry intake,
  answers from live stock, viewing booking, handover checklist chasing, ad content) and a person only does the human parts.
  Most pieces already exist: `ai-proxy`, `chat-assist`, `scheduled_nudges` + `fire_due_nudges()`, `create_lead_from_whatsapp`,
  `post_sale_tasks` + `trg_sync_customer_expiry`, `get_booking_slots`, `zernio-post`, `docs/DREVO_ACTION_PLAN.md`.
  Blocked on: (1) owner rule "AI drafts, a human sends" (CLAUDE.md) vs any instant auto-reply, (2) discovery at the dealer (no real numbers yet),
  (3) buyer data to an overseas model needs the PDPA s.129 steps, (4) WhatsApp Cloud API needs Meta opt-in (we use human `wa.me` today).
  Rename `dealership_id` in the pilot doc to our `dealer_id`; do not add a second tenant key.
  Follow-up (owner 2026-12-09): looked at DeepSeek Harness (`dsh`, MIT, developer preview, breaking changes promised). It is a LOCAL
  agent app (web UI on 127.0.0.1) for one operator, not a server part for a multi-dealer DMS. Fit = an internal tool for the owner at
  most; the dealer automation stays in the DB (triggers, cron, `ai-proxy`). Never run community plugins on a machine holding a
  Supabase service-role key or buyer data.
- **IDEA-55 (owner, 2026-12-05): a header for the Recon mini page.** Floated mid-chat, not yet specified: a slim top bar (seller name or photo, section links, WhatsApp) that stays while scrolling. Open question: the page already has a section strip (Cars / Calculator / Handover / FAQ) and a bottom WhatsApp bar, so a header must replace one of them, not add a third. Recon style only (`page_site.style`), Standard unchanged. **Follow-up (owner, 2026-12-05): copy the layout of a social-media profile (TikTok: cover, round photo on it, name + handle, stats row, bio, one button, tab icons, 3-column photo grid with a number on each tile, bottom bar) for the page; probably a third page style instead of a header.** Layout pattern only: no TikTok logo, name or colours; stats stay measured (cars for sale, sold, reply time), never followers.
- **IDEA-54: a seller with hundreds of units, cars AND motorbikes (owner 2026-12-04, from a real prospect).**
  Why: a recon seller can hold 600+ cars and 200+ bikes in a PDF stock list. Three gaps, none built: (1) no motorbike support at all
  (no vehicle type, brands, specs, filters or marketplace tab); (2) Premium caps live cars at 30 (`plan_config.listing_cap`), dealer plans
  at 30 / 80 / 150, so 800 units fit nowhere; (3) no bulk import (spreadsheet or PDF), and the recon page list has no paging or filters.
  Do before any build: ask the seller how many units they would really list, and whether bikes are worth a vehicle-type column in
  `car_listings` + `public_car_listings` (one batched DROP + CREATE). Never quote a plan or cap to them that does not exist.
- **IDEA-52: show the brand's staff ID card (Proton / Perodua / Toyota / Honda / Jaecoo advisors) on the car page + mini page (owner 2026-12-02).**
  Why: the card is what advisors already hand to customers, so it is the trust signal buyers know. Blocked on three things before any build:
  (1) a card is a PRIVATE document (photo, full name, staff number, often a phone): never publish the raw picture, CDP-3 + PDPA;
  (2) nothing checks brand employment, so a seller-uploaded card is a claim, not a fact: it may only be labelled "shown by the seller",
  never "official / authorised" (NEWCAR-1 rule), and a brand's logo on a page we host needs the brand's permission (trademark);
  (3) the real check is a HUMAN review by the owner of the uploaded card, after which `is_verified` already says "Verified by Drevo".
  Cheapest version: owner reviews the card privately in the ID-check queue, public page shows a brand badge + "Verified {brand} advisor", no image.
- **IDEA-53 (owner, 2026-11-29): Penang dealership partnership pilot + "Car Health Checklist" (plan doc `drevo_penang_dealership_network_plan.md`, pasted in chat).** Start with ONE small Penang dealer (20+ cars): Drevo digitises stock, photographs it, publishes listings, tracks enquiries; dealer keeps price, deal and money. Pilot free, commission/fees only by written agreement. Expand 1 -> 3 -> 5 -> 10 dealers only once the first workflow repeats. Owner works Tuesdays physically, other days remote; cannot drive, so dealer staff move cars. Product pieces named: (1) a guided, mobile Car Health Checklist inside the DMS (sections: identity, exterior, tyres, engine bay, drivetrain, suspension/brakes, interior, history/docs) with explicit statuses (inspected - no issue seen / issue seen / not inspected / not accessible / undetermined / document verified / professional assessment attached), each point carrying photo, who, when, method; (2) inspection photos kept apart from marketing photos; (3) a Vehicle Media Studio (poster, short video, spec sheet from one record); (4) stock status with "last confirmed by / when"; (5) a dealer self-service upload portal; (6) unique link per video -> listing -> CRM source tracking. Constraints: already half-exists (`AppraisalChecklist.jsx` = 8 areas Good/Fair/Poor on `stock_units.appraisal`; TRUST-11 wants a named standard; dealer Add car pop-up; Drevo Studio; `?src=` attribution), so EXTEND it rather than build a second checklist, and the plan's own status list replaces Good/Fair/Poor. Never label a car accident-free / flood-free / mileage-verified without evidence (the plan says so; Article copy rule already forbids unchecked claims). Needs legal advice on inspection wording before any public "verified" claim; an experienced mechanic must set the standard (TRUST-11). Real-world steps (dealer visit, written permission) come before code. Not scheduled until the owner picks a slice.
- **IDEA-49 -> ASSIST-1: seller assistant, IN-APP (owner 2026-11-28, Telegram dropped: 2 of 17 sellers use it, sellers live in WhatsApp).**
  BUILT (Premium only, not on staging yet): Assistant button beside the bell opens a feed (`src/components/assistant/AssistantFeed.jsx`,
  rules in `assistantRules.js`, words EN+BM in `assistantCopy.js`, `npm run test:assistant`). Groups: Needs you (pending bookings with
  Confirm / Reschedule / WhatsApp, unread enquiries, chats, car questions), Worth a look (the silent car with Share again / Make a poster /
  Keep it 14 days / Snooze 3 days, and a morning brief of counts), Done (with Undo). Keep / Snooze are DEVICE-ONLY (`xd_assistant_<uid>`).
  MARKETING (same day): Premium feature list line + plan card lines + /for-salesmen FAQ + the "What you get" tour step (`public/for-salesmen/tour-assistant-{en,ms}.webp`, real component on sample data; re-shoot when the feed changes) all say Assistant. SHIP THEM WITH THE FEATURE, never before it.
  NOT built: (1) step 1, find why 2 new sellers got through signup with no push device and nudge the active seller with no installed app
  (counts 2026-11-28: 17 active sellers, 8 with push, 4 of the 9 without are gone 30+ days); (2) real alert rules in the DB (quiet lead,
  push for the silent car), after midnight; (3) calm the overdue-handover noise (100 of 192 notifications in 30 days); (4) typed chat/AI box.

- **IDEA-50 (owner, 2026-11-28): ask a new seller to share their page link to Threads before they reach the dashboard.** A call-to-action at the end of signup, after "Create my page" and around the lead-alerts step (`LeadAlertsStep`), so the first thing a new seller does is post their `drevo.my/s/<slug>` link. Why: free reach at the moment they are most excited, and Threads is where sellers already are. Open: use the platform share sheet or a Threads intent link, copy-ready caption (no invented claims, EN + BM), link carries `?src=share` (`shareVisits()`), and it must never block or delay entering the dashboard (skippable, same rule as a gate with no way out losing the signup). Not scheduled until the owner decides to build it.
- **IDEA-51 (owner, 2026-11-29): a seller feedback pop-up the owner fires from the console, whenever wanted.** Asks sole sellers (Lite + Premium)
  "what feature do you want?", "how was your experience?", "any problems?". Why: the owner learns what sellers want without WhatsApp chasing.
  Checked 2026-11-29: nothing like it exists. USAGE-1's `UsageConsentHost` is a once-only consent pop-up, Console > Broadcast writes to the bell
  (not a screen pop-up), and the seller Feedback tab is buyer feedback. Reuse the USAGE-1 host pattern (only on the seller's own dashboard, not over
  a Live, not in the first day, closing asks again later). Needs: a console "Send survey" with the questions + audience (Lite / Premium / all),
  one answer per seller per survey, a console results page, and a "don't ask me again" switch. Answers are the seller's own words, readable by superadmin only.
  **BUILT 2026-11-29 as SURVEY-1 (not on staging, migration `20261129c_seller_surveys.sql` QUEUED, not applied, not probed: no local Postgres in the session).**
  Console > Marketplace > Surveys (`src/components/platform/SellerSurveysTab.jsx`): draft, edit, Send, Stop asking, Copy, Delete, answers by All / Lite / Premium.
  Pop-up `src/components/survey/SurveyHost.jsx` (Lite + Premium panels only, 40 s after load, not in the first day, Not now = 3 days on the device,
  "do not ask again" stores a skip). 8 ready-made questions + your own (stars, yes/no, pick one, own words, EN + optional BM). Named by default, anonymous
  when the survey allows it. Rules + limits: `src/utils/sellerSurvey.js` (`npm run test:sellersurvey`), mirrored in `_survey_questions_ok`.
  TO DO: apply after midnight MYT (nobody live), probe in a rolled-back transaction (anon refused, non-superadmin refused, buyer refused, a Lite seller
  does not get a Premium survey, anonymous answer stores user_id NULL), run `get_advisors` (security), then ship. Not built: a push when a survey goes out.

- **IDEA-48 (owner, 2026-11-25): a "sales advisor website" style Premium page (seen on Threads: a Toyota SA's personal site, post by `kmrzmn`, screen recording from the owner).** Sections seen: a promo-of-the-month table, a model picker (variant list with price + colour switcher), "from the showroom to your door" (distance/time to the buyer's town), and a monthly-instalment calculator before the bank. Owner: "we can do this for the pro plan of salesman". Most of it exists already: model pages (`/new-cars/:brand/:model`, NEWCAR-PAGE), `BudgetFinder.jsx`, `financing.js`, PAGE-PRO page (`/s/:slug`). Gaps: a promo table (promos expire, so it must be typed by the seller with a date, never stored as a price), a per-seller instalment calculator on the page, a delivery-distance block. Constraints: copy the ORGANISATION idea only, never their look, words or photos (see POSTER-1 rule); Premium only; rebates are device-only/never server prices (NEWCAR-1); never worded as bank approval. Not scheduled until the owner picks which section.
  - **Progress 2026-11-25 (later, PAGE-SITE 2, owner: "all three in one go", section order + on/off, no stock/AI car photos in new sections):** built on the session branch, not on staging: promos of the month (seller-typed, END DATE required, hides itself, ticker + board), a model > variant > colour picker for new-car advisors (`site/ModelPicker.jsx`, same cards + variant store as the car page), "from <town> to your door" (seller-typed km + minutes, labelled their estimate), and Settings > `PageSiteCard.jsx` (promos, towns, order + on/off). Rules: `src/utils/pageSite.js` (`npm run test:pagesite`). Data: ONE jsonb `profiles.page_site` via `set_my_page_site`, read by `get_agent_site(slug)`; migration `20261125b_page_site.sql` QUEUED, not applied (validator tested on a local Postgres 16: 10 cases + set/get round trip). Until applied the page shows its default sections and the editor says saving is not available yet. Open: with a model picker AND the car grid AND the calculator the same cards show three times for an advisor; owner call whether the grid hides when the picker is on. Still not built: "book a meeting" with no car, linked-salesman dealer brand, seller-leaves rule.
  - **Model picker v2 (2026-11-25, from the owner's Proton-advisor reference):** tabs with "from RM", photo stage with photo thumbnails + body type, colour dots, spec strip (engine / power / torque / seats; range + battery for an EV), all variants, the seller's own note per model (`page_site.notes`, in the same queued migration `20261125b`, Settings editor "Your take on each model"), and "Not sure which model?" (questions BUILT FROM THE ADVISOR'S OWN LINEUP: shape, people, fuel, what matters most, monthly budget; a question the data cannot answer is not asked; the pick shows from the first answer and refines; no-match names the answer to change). Rules + facts: `src/utils/modelPick.js` (`npm run test:modelpick`): shape / fuel / people / budget band are rules, "what matters most" only orders what is left; an unknown seat count never rules a car out (seats are blank for every Toyota + Honda row; safety/boot/economy data is patchy by brand, so no safety or space question yet); budget bands come from the advisor's OWN models' monthly estimates; every line quotes spec-sheet data, never "best". One batch call (`useNewCarInfos`) feeds the tabs + helper. Colour changes the WhatsApp words, not the photo (one photo set per model).
  - **Progress 2026-11-25:** calculator section + section chips + whole-car photos built on the session branch (PAGE-SITE, `PageCalculator.jsx`, `PageNav.jsx`, `pageCalc.js`), not on staging.
  - **Research 2026-11-25 (owner: "normalize it so every dealership wants it for their salesmen"):** abroad it is a paid add-on (LeadLocate, LandingGarage ~US$14/agent/month, CarWizard, digital business cards) = a page + scheduler, not tied to a CRM. In Malaysia SAs build their own (perodua-sales.com, ilacardealer.com, toyotasale.my directory, AutoDeal SA pages). Dealers' fear = a salesman builds a following on dealer customers and leaves with it; their policies require permission + ownership rules. Perodua warns of scammers posing as SAs taking deposits to personal accounts, so a verified, dealer-linked page is a trust feature. Gaps found: (1) no "book a meeting" without a car (`api/booking.js:35` requires `carId`); (2) a linked salesman's page carries no dealer brand / dealer promo; (3) no rule for what happens to a page when a salesman leaves; (4) no per-salesman page stats for the dealer. Owner call pending: when a linked salesman leaves, does the page redirect to the dealer, move to the next salesman, or stay with him?
- **STOREFRONT-1 (built 2026-11-20, on staging, not on prod; hero video fields live since `20261120a` was applied 2026-11-20):** dealer site (`<sub>.drevo.my`). Done: inventory (Hot deals + Browse) now follows the hero instead of coming after About / Reviews / Why / Stats (`HomePage.jsx`); canonical tag is the dealer's own address, not `drevo.my`; the hero no longer says "verified vehicles" for every dealer (`HeroCarousel.jsx`); hero video returned by `get_dealer_profile_by_subdomain` (in the queued migration, drop + create + grants, tested on a local Postgres). Still open: section show/hide toggles (page order is fixed, only words are editable), `custom_domain` does nothing, Meta pixel / Google tag field (needs a marketing consent level + Privacy update first), team + map. Default Why/How/CTA text DONE 2026-11-20 (`src/utils/storefrontCopy.js`): a dealer site shows only what the dealer wrote, a blank section is hidden with its header/footer link, the old default ("Scam Protection: every car is verified", "I negotiate") can no longer appear; footer Browse Cars -> /cars, footer "For Dealers" removed. The owner's `vyth` test site still has that default SAVED as its own text (Settings > Storefront). Trade-in form DONE 2026-11-20 (`TradeInSheet.jsx` from the Get in Touch section, `api/enquiry.js` `kind: 'trade_in'`, words in `src/utils/tradeIn.js`; lead note "Trade-in: 2018 Perodua Myvi, about 85,000 km", enquiry source `trade_in`). The storefront "WhatsApp Me Now" button's `logEnquiry` (`HomePage.jsx`) WORKS (corrected 2026-11-20; an earlier note said the database refused it): `enquiries_public_insert` allows a nameless tap row, proved as anon in a rolled-back probe. It makes no lead, by design. Zero `homepage_cta` rows because dealer sites had 6 page views in 60 days (all `vyth`). No change. Finance check DONE 2026-11-20, as "Check my loan", NOT "pre-approval" (only a bank approves; CPA 1999 s.10): `LoanCheckSheet.jsx` from Get in Touch, 3 steps (pay, record, car), result = the salesman Loan check's engine (`assessReadiness`) in the buyer's voice, or cars that fit the 35% rule when no car is picked; no IC, payslip or credit report; `api/enquiry.js` `kind: 'loan_check'` builds the lead note on the server from the checked answers (`src/utils/loanEnquiry.js`, `npm run test:loanenquiry`), enquiry source `loan_check`. Consumer Credit Act 2025 Schedule 3 (per law-firm summaries; the Act's own text was unreachable from the session) does not list passing an enquiry to a dealer. `AutoDealer` schema on the dealer home DONE 2026-11-20 (`src/utils/dealerSchema.js`, shared by `HomePage.jsx` and the crawler page in `api/og.js`; no rating, no hours, no email).
- **STOREFRONT-2 (owner decision 2026-11-20, IN PROGRESS: stages 1-3 on staging, not on prod): mix-and-match dealer site ("Rubik's cube").** **Full scope: `docs/STOREFRONT_PLAN.md`** Stage 1 DONE 2026-11-20 (sections split out of HomePage, no visible change). Stage 2 DONE 2026-11-20 on staging (Storefront > Layout: order + on/off, saved in `profiles.storefront_layout`); migration `20261120a` APPLIED 2026-11-20 (owner, SQL Editor; also added MET-1 event types, `get_marketplace_search`, the hero video fields), owner tested saving on staging: works. Also fixed: "By the numbers" could show the happy-customers figure under Cars Sold. Stage 3 DONE 2026-11-20 on staging: top banner Slides / Split / Showroom wall and cars Grid / Rail / Spotlight, picked under Look in Storefront > Layout (`sections/versions.js` names them; Split + Wall + Spotlight show only facts from the car rows). Next = stage 4 (three versions of the remaining sections, fonts, presets, Shuffle, same-town check). (2026-11-20: five layers, sellable alone at RM100/month; 5 owner decisions before stage 5). Owner: each dealership must look different from its competitors. Plan: split the inline sections of `HomePage.jsx` (1,960 lines) into components; 3 versions (A/B/C) per swappable section (hero, about, why-us, stats, how-it-works, contact); dealer picks a version of each + the order; cars and contact details are always on. Performance rules: only the chosen version loads (one lazy chunk each), everything below the first screen loads late, hard cap 3 versions per section, no heavy effects or libraries in a version, choice stored as one small JSON on `profiles` and validated against a fixed list (new column joins the next migration). Every version shares spacing, type scale and the brand colour so any mix looks designed; add live preview + Shuffle. Stages: (1) pull sections out with NO visible change and prove it, (2) saved choice + lazy loading, (3) three hero versions + mock screenshots, then one section at a time. Also folds in the open STOREFRONT-1 items: hide empty sections automatically, remove the shared default Why/How/CTA copy, brand colour applied everywhere (default gold = never chose).
- **MET-1 (built 2026-11-20, on staging, not on prod; its migration part of `20261120a`, APPLIED 2026-11-20):** new buyer metrics `search_run` (what was asked + result count, 0 = no match), `listing_impressions`, `signin_prompt` / `signin_done` (the buyer sign-in wall), `car_saved` (`lib/analyticsEvent.js`, `src/utils/searchTracking.js`, wired in `CarListingPage.jsx` trackBrowse, `buyerAuth.js`, `SignInSheet.jsx`, `useSavedCars.js`); dealer Traffic card shows contact taps + searches (`PerformanceTab.jsx`). **`analytics_events` has a CHECK on event_type: apply `supabase/migrations/20261120a_analytics_event_types.sql` after midnight or every new event is refused (it also lets the already-sent `enquiry` + `listing_view` through; they were being dropped).** Still to do: `booking_submit` / `chat_start` events, page-speed (LCP) metric, server-side dedupe + bot filter on `car_view`, `store_visit` flag set before the send is known, exit rows double the write volume, analytics_events has no retention job (check indexes `(dealer_id, created_at)`).
- **NOTES-1 (owner 2026-11-20, built, on staging, not on prod, migration `20261120b_account_notes.sql` QUEUED for after midnight):** private notes + tags per account in Console > Accounts, so the owner can run 100 sellers without remembering the small promises. Own table `platform_account_notes` (superadmin-only RLS; NOT a column on `profiles`, a seller can read their own row). UI: `src/components/platform/AccountNotes.jsx` ("Your notes" in the account record, tag chips + free text + Save), one line of tags + note under each row, notes and tags are searchable. The box stays hidden until the migration is applied (the table read fails quietly). Migration tested on a local Postgres 16 copy (admin read/write, seller + anon refused, 9 tags refused), not on the live DB. First notes to enter: `ausfedaus` paid RM35 on 2026-11-20, keeps RM35 while he stays (founding payer), new features first. Later, if wanted: a follow-up date + "due today" list.
- **STOREFRONT-2 phase B (2026-11-21, local commits, not on staging), migration `20261121a_storefront_phase_b.sql` QUEUED for after midnight:** adds `brands` / `browse` / `sold` to `storefront_layout_ok` and creates `get_dealer_recent_sales` (anon + authenticated, car + month only). After applying, set `DB_PHASE_B = true` in `src/utils/storefrontLayout.js` in the same release, run the read-only checks at the end of the file. Until then the three sections stay switched off (nothing breaks either way). Tested on a local Postgres 16 copy (new ids saved, unknown id refused, sold car returned with month + photo only, a switched-off dealer and cars over 12 months returned nothing, anon can call it, PUBLIC cannot), not on the live DB.
- **STOREFRONT-2 phase C (2026-11-21, local commits, not on staging), migration `20261121b_storefront_delivery_gallery.sql` QUEUED for after midnight, AFTER `20261121a`:** creates `storefront_deliveries` (handover photos, consent stamped by the DB, no update path), `_storefront_editor`, three `car-images/deliveries/<dealer_id>/` storage policies, `get_dealer_deliveries` (anon + authenticated), and adds `deliveries` to `storefront_layout_ok`. After applying, set `DB_PHASE_C = true` (and `DB_PHASE_B`) in `src/utils/storefrontLayout.js` in the same release and run the read-only checks at the end of the file. Tested on a local Postgres 16 copy (32 probes), not on the live DB. Owner calls still open: Terms/Privacy wording for dealers publishing buyer photos, a buyer-facing takedown link.
- **ACCT-COUNT-1 (owner 2026-11-20, built, on staging, not on prod, migration `20261120c_account_activity_counts.sql` QUEUED, apply with `20261120b` after midnight):** Console > Accounts counted archived cars (`ausfedaus`: 23 shown, 10 on his page, 13 archived by his own "Delete"). `get_account_activity` now returns `listings` without archived, plus `archived` and `brands` (brands of available + reserved cars, most cars first, max 6, case merged). Console shows brand badges under the email, "N removed" beside the car count, and "Brands on their page" + "removed by seller" in the record (`AccountsTab.jsx`). Drop + create (the return columns changed), grants asserted. Tested on a local Postgres 16 copy, not the live DB. Until applied the console reads as before (the new bits just do not show).
- **IDEA-43 (owner, 2026-11-20): see which features sellers actually use, to decide what to cut.** Not surveillance, a "need to know" list. Direction (not built): one console page that counts, per feature, how many sellers used it in the last 30 days, computed from tables that already exist (leads, appointments, loan_checks, loan-poster claims, seller_live_state, salesman_listings, nudges, studio saves, push devices), so NO new event firehose (IO-1: writes are the disk cost) and no per-person click trail (PDPA). Counts only; an individual's name shows only inside their own account record. Blocker: a feature with no stored footprint (e.g. opening a tab) cannot be counted without new tracking: decide per feature whether it is worth one small counter.
  Research 2026-11-20 (live DB, 17 onboarded sellers): sellers using each feature (30 days where the table has dates, else ever): Stock records 12, Cars listed 12, Alerts on 8, App on home screen 8, Live presentation 7, Deal sheet 6, Leads added 5, Chat threads 5, Handover steps 4, Lead stage moves 4, Customers 4, Features dealer cars 3, Bookings 3, Loan check 3, Add-on catalogue 3, Dealer documents 2, Loan poster 2. ZERO rows ever (nobody used, or nothing is stored): Studio saved designs, follow-up nudges, AI captions, AI WhatsApp replies, seller notes. No stored trace at all (needs a counter to know): Performance, Outreach, Feedback tabs, Budget finder, Studio exports. Law: PDPA s.7 needs a notice of what is collected and why; our Privacy policy already lists "to run and improve the platform" (`src/legal/legalDocs.js:88`), so counts per feature are covered; a per-person usage view is personal data and should be said in the notice. The web search found nothing on usage analytics specifically: have it checked against the PDPC guidelines before any per-person tracking.
- **IDEA-44 (owner, 2026-11-21): buyer-side AI like Autotrader's, as a plain-wording search, not a chatbot.** Autotrader (US) has a Shopping Assistant on search + car pages; Autotrader UK starts from words ("Big boot", "Family cars", 13 categories); US/UK/Canada also have a ChatGPT app. Only search summaries were read (their hosts are blocked in the sandbox), so check their own pages. Direction: a "describe what you want" box on /showroom where AI turns the words into the filters we already accept (`src/config/marketplaceConfig.js` whitelists), so it never talks to the buyer or quotes a price and fits the AI trust rule (2026-08-23). A chat assistant on car pages needs an owner call first (answers only from listing data, never price / loan / approval). ChatGPT app = later, needs listing volume. Not built, not scheduled.
- **IDEA-47 (owner, 2026-11-22): "Sold" handover photos in Salesman Premium.** Salesmen post a photo with the buyer and the car at handover (the owner sent a Perodua SA's TikTok one). Direction: a Premium section where the seller uploads these, shown on their `/s/:slug` page as proof they really sell cars. Do NOT build a second version: the dealer "Happy customers" design already exists (`sections/Deliveries.jsx`, `DeliveryPhotos.jsx`, migration `20261121b`, gate `DB_PHASE_C`, still QUEUED) and its rules carry over: the buyer's face is personal data (PDPA s.6 consent tick, s.38 delete in one tap), no buyer name / phone / plate, caption rules in `src/utils/deliveryCaption.js`. New problem for sellers: the number PLATE shows in these photos (in the owner's sample it is half covered by a heart sticker), so the upload needs a plate BLUR tool (owner, 2026-11-22: "just add a blur tool"; drag a box over the plate, blur baked into the saved image on the phone before upload, so the original never reaches the server). Could tie to a won deal (`customers` row) so only real sales get a photo. Needs: owner decision, then extend `20261121b` to salesmen rather than a new table.
- **IDEA-46 (owner, 2026-11-22, from a 9-month-old plan): "My Garage" for car OWNERS, the buyer dashboard.** Today a buyer's /account is saved cars, price alerts, chats and a push switch; nothing for after they buy. Owner's old plan had four parts: (1) car health + records: mileage, last engine oil, last gear oil, manual/auto, tyre age, service history, upgrades; (2) garage showcase: make/model/year/nickname, photo + video gallery, mod timeline; (3) social: likes, comments, share, follow a garage, profile with followers/following/posts grid; (4) a Sell button that turns the garage car into a listing. Advice given: build (1) + (4) only, as the retention loop (oil/road tax/insurance reminders bring the owner back; the Sell button feeds stock; a won deal's `customers` row could pre-fill the car). Skip (3) for now: a social network needs thousands of users before it feels alive and adds moderation work. Not before: buyer traffic exists to make it worth it; seller revenue comes first.
  Research (owner, 2026-11-27, asking sportscar owners on Instagram what they use for records): #1 = a man who owned a Civic FK8 and a Mustang GT500 and may have moved to a Corvette (multi-car, buys and sells often, the high end, not a typical owner). Asked how he proved history to the buyer when he sold: "Photo" (photos in chat, no booklet, no app). Still to ask: what he uses to track servicing / road tax / insurance dates, and where he sold. Also ask 1-2 ordinary used-car owners before building.
- **IDEA-45 (owner, 2026-11-21): sounds on the website.** Owner: "start adding sounds". Not decided what kind. Limits: browsers block sound until the visitor taps, iPhones on silent play nothing, and buyers browse in public or at work, so a sound on the marketplace would surprise people. Safer starting point: short, quiet sounds on the seller's own app (a new lead, a sale marked won), with an off switch. Needs: what the sounds are for, who hears them, and our own sound files (no copied app sounds).
- **VARIANTS-1 (owner 2026-11-21, migration `20261122a_car_variants.sql` QUEUED, not applied):** one row per real variant (`car_variants`: brand, model, generation, trim, nominal engine cc, fuel), `car_listings.variant_id`, definer-only `get_or_create_car_variant`. Soft catalogue: rows come from real cars, buyers see only variants with a live car, the strict locked form stays parked. Backfills the 80 marketplace cars (43 spellings -> 31 variants; Premium = Premier, JBL = option, GR Yaris one model); the Vios `AUDIT-TEST` (2035) stays unlinked. Tested on a local Postgres 16 stub (counts, idempotent find-or-create, guest / buyer / anon / direct insert refused); NOT probed on the live DB. Apply after midnight, nobody live, then add `car_variants` to `docs/ARCHITECTURE.md`. Next: make `tools/stocklist/stocklist.py` call `get_or_create_car_variant` so the 256-car import links variants, then the form picker (Year > Brand > Model > Variant, Carlist-style).
- **STOCKLIST-GAPS (owner 2026-11-21):** cars made by `tools/stocklist/stocklist.py create` carry only what the PDF says, so some fields come in blank: fuel (only filled when the PDF says Hybrid), engine cc (e.g. Stepwagon), transmission, a real colour name ("Pearl"), a full registration date ("Mar 2025"). CarForm needs a "fill in the gaps" step: for a seller's car, list the blank fields that matter to a buyer and let them fill each in one tap, shown from the car's card or a to-do on Listings. Not built; check the form for an existing completeness check (`carListingScore`, `src/utils/carCoach.js`) before adding a second one.
- **SOCIAL-BULK (owner 2026-11-22), consent half built (2026-11-22: now ONE standing answer for ALL the seller's cars, now and later, `social/socialStanding.js`, stored in `profiles.starter_tasks.social_all`; a yes quietly marks every later publish, a no is final) on the session branch, not on staging:** bulk Status > Available in Inventory asks the social question ONCE for every own car it published (`bulkStatus`, `DashboardPage.jsx`; `askSocialConsent({ids})`; the sheet saves each car through `set_listing_social_consent`). NOT built: posting in bulk from Console > Social. Why it needs an owner call: TikTok wants a human preview per post, `zernio-post` allows 10 live posts per 24h (`DAY_LIMIT`), so 150 cars = about 15 days whatever the button does, and `get_social_queue()` is capped at `limit 100` (a migration, after midnight, nobody live). Next step if wanted: a Console 'Post next 10' button that opens each preview in turn.
- **STOCKLIST-DEALERS (owner 2026-11-22): doing the stock-list import for every future dealership.** `tools/stocklist/` is the owner's hand-run tool, not self-service. Reusable for any dealer: the form rules (10-photo minimum, only values the car form accepts, sheet photos last, cost on `stock_units`) and the car-saving half of `create`. Specific to the first supplier: the PDF column positions (`stocklist.py` ~line 39), `markup.csv`, `model_map.csv`, the Drive photo links and the owner's Google login. It writes to whichever account is signed in, so another dealer means signing in as them or being invited. Plan: (1) first few dealers = copy the script and write one parser per supplier format (also the done-for-you setup pitch); (2) once real dealers use Drevo (dealer dashboard still has none, DASH-TEST) = an in-app CSV / pasted-list import where the dealer maps their own columns and uploads their own photos (IDEA-42 option 1). Never scrape a dealer's Mudah / Carlist page without checking their terms.
- **STOCKLIST-FUEL (2026-11-22):** fuel filled in the DB where the model / chassis code makes it certain (Supra, MX-5, JCW, Countryman C, 911, Alphard AGH40 = Petrol; Crown Crossover TZSH35 + Crown Sport AZSH36 = Hybrid, the Sport had been saved as Petrol). STILL BLANK on purpose, owner to confirm: Land Rover Defender 90 `SALEA6AX7R2246104` (petrol or diesel), MINI Cooper 2021 `WMW32DK0502R54921` (could be the electric SE). Engine size still blank on 13 cars; proposed from the model, not applied: Crown Crossover 2400, Supra RZ 3000 / SZ-R 2000, 911 3000, JCW 2000, Countryman C 1500; MX-5 and the two above unknown.
- **DUPES-1 (owner 2026-11-22: "delete the extras with the least data"):** the stock script re-created 11 cars the owner's other accounts (`premiummotors`, `airymotors`) already had live, because `create` only checks the signed-in account's VINs. Done in the DB: the 11 new copies (no leads, no views, no features) were ARCHIVED (not hard-deleted: a real delete unlinks 33 tables) and their empty stock records removed, because an archived car keeps an `in_stock` stock record that would inflate stock and P&L; 18 older archived failed-run leftovers lost theirs too. LEFT for the owner: (1) Lexus IS `ASE30-0011130` is SOLD in the dealer account (5 leads) and still AVAILABLE on `airymotors` (12 leads, 251 views): one of them is wrong; (2) GR86 `ZN8-047153` on `premiummotors` has an old unpublished copy with a description but NO photos; (3) one archived leftover still has a stock record. Fix to make: `stocklist.py create` should check the VIN across ALL the owner's accounts, not just the signed-in one (a duplicate-by-VIN check on `public_car_listings` is not enough, it hides unpublished).
- **SPECS-1 (owner 2026-11-22: \"take the risk, use Google, per year and variant\"), DONE for 174 of 175 unpublished cars:** horsepower, cylinders, seats, doors, WLTC fuel use, engine size, each from the source for that trim and year, row by row in `tools/stocklist/specs_sourced.csv` (Toyota = Toyota Japan dated sheets, high confidence; Honda + Suzuki + BMW press = official; Lexus, MINI JCW/S, MX-5, Supra, GX, RX300, Cayenne, Jimny Sierra = catalogue sites or non-Japan data, MEDIUM, marked in the file). Rules kept: year-matched sheet (the Nov 2026 Alphard / Land Cruiser sheets show later revisions: not used); hybrid hp = ENGINE output; only blanks are filled, nothing overwritten (one correction: Jimny JB64W engine 1500 -> 660). STILL BLANK: boot size (0 of 175; no sheet prints it), fuel use on 41 cars (GR Yaris + GR86 need the gearbox verified; Lexus, Jimny, MX-5, MINI, Cayenne not found), GX550 seats, Supra doors, and the 2021 MINI Cooper (`WMW32DK0502R54921`, no variant, nothing safe to fill). Also needed: the Cayenne and that MINI have NO variant, which would change their specs. Toyota keeps dated sheets at `toyota.jp/pages/contents/<model>/<folder>/pdf/<model>_spec_<YYYYMM>.pdf` (some months 404).
- **COLOURS-1 (owner 2026-11-22: "keep it simple, easy for SEO and visitor filtering in the showroom"): ONE colour list.** `COLOURS` in `src/utils/carFormOptions.js` (13: White, Black, Silver, Grey, Red, Blue, Brown, Beige, Gold, Green, Orange, Yellow, Maroon) is now the form's swatches AND the showroom filter (`marketplaceConfig.js` imports it). They had drifted (the form had Beige, the filter Maroon), and the PDF's 'Pearl' matched neither, so those cars never showed under a colour filter. `stocklist.py` maps PDF words onto it (`COLOUR_WORDS`: Pearl to White, Quartz to Silver, Gun Metal to Grey, Bronze to Brown). 58 unpublished cars were fixed in the DB on 2026-11-22. STILL OPEN: about 23 live/sold cars still say 'Pearl' (and 'Off Blue' / 'Dark Blue'), so a buyer filtering White misses them; same mapping, owner's go.
- **STOCKLIST-FORM (owner 2026-11-21), mostly done 2026-11-22, on the session branch, NOT on staging, not click-tested:** (1) DONE: step 6 shows the stock sheet's `options` text as tickable chips ("From your stock sheet") that tick into Features (`renderFeatures`, `CarForm.jsx`). (2) ALREADY EXISTED: a new listing takes state + city from the seller's profile, then the dealer's (`CarForm.jsx` location prefill effect); if a new listing still comes up blank, the profile row has no state/city, check that. (3) STILL OPEN: auction grade / house need an OCR scan of the sheet photo; the script only moves sheet photos last. (4) Cause found + fixed: the last step's Publish/Save button was DISABLED (no words) while a required field was blank (most likely Base price on a solo seller's car whose cost sits on `stock_units`), so it looked dead. It now stays pressable and a toast names the missing field and jumps to its step (`editBlockers`, `handleSubmit`). Owner: re-test the black Civic on staging.
- **STOCKLIST-MATCH (owner 2026-11-21: "make sure the script and database rows match first"):** the car form reads `vin_number` (CarForm.jsx:1029) and the script used to write only `vin`; DB today: 43 rows have `vin`, 66 `vin_number`, 29 only `vin_number`. The form also shows `mileage` 0 as EMPTY (CarForm.jsx:1018) and only knows body types Sedan/SUV/MPV/Hatchback/Coupe/Pickup (`src/utils/carFormOptions.js`), fuel Petrol/Diesel/Hybrid/Electric, transmission Auto/Manual, 12 colour swatches, countries Japan/UK/Australia/Other. `stocklist.py` now writes only those words and prints `!! form would show this empty` per car. Still open: `CAR_DATA` (`src/data/carData.js`) lacks Honda Stepwagon, Toyota GR Yaris and Nissan Fairlady Z; the form has no Convertible body (MX-5 saved as Coupe); one place should own `vin` vs `vin_number` (a trigger that copies one into the other, then drop `vin`).
  Open: the Vios test car is a SOLD deal (2 leads, 1 booking, customer + handover rows), so hiding it needs the owner's Undo sale (`undo_car_sale` needs a signed-in owner) then Archive.
- **USAGE-1 (owner 2026-11-20, built from IDEA-43, on staging, not on prod, migration `20261120d_usage_consent.sql` QUEUED, apply after `b` and `c`):** seller feature-use counts with a permission popup. `seller_usage_consent` (a seller reads only their own answer; written only by `set_usage_consent`, sellers only), `get_feature_usage()` (superadmin only, last 30 days, ONLY sellers who said yes, counts never names, 17 features, a row even when nobody used it). Popup: `src/components/usage/UsageConsentHost.jsx` (+ `usageConsentCopy.js`, EN + BM), mounted in `App.jsx`; shows once, only to a signed-in seller on their own dashboard routes (never on the public page a Live runs from), 25 s after load, not over another pop-up, not in their first day; Yes / No are stored, closing it stores nothing and asks again in 7 days. Console page: Marketplace > Feature use (`FeatureUseTab.jsx`), warns when fewer than 5 said yes. Counts nothing new: reads rows that already exist. Tested on a local Postgres 16 copy (a "no" seller is left out, buyer + anon refused, seller cannot read the counts). Features with no stored trace (Performance, Outreach, Feedback, Budget finder) are not countable yet. Popup sender check 2026-11-20: Console > Marketplace > Broadcast is on prod and works (`broadcast_notification`, 7 sent, last 2026-11-05); it writes to the bell (+ the push trigger), it is NOT a screen pop-up, and there is no seller rating pop-up.
- **IDEA-42 (owner, 2026-11-20): win the ~70% of dealers who sit on Mudah.my / Carlist.** The giants give dealers a listing, not a system (leads, handover, P&L, team). Drevo does, so the pitch is the system, not another portal. Research so far: no public posting API on Mudah / Carousell / Carlist / Meta Marketplace (Mudah auto-syndicates to Carousell since 2026-08-20, which is one partner deal for two portals). Options to weigh, none chosen: (1) cheapest switch = import the dealer's own cars (CSV / pasted list, never scraping their Mudah page without checking Mudah's terms), (2) done-for-you setup like the seller offer, (3) ask Mudah / Carlist about a feed partnership, (4) work the dealers as prospects in Console > Prospects (human WhatsApp, PDPA). Blocker: the dealer dashboard still has no live users (DASH-TEST).

- **IDEA-41: Drevo as the clean, no-ads marketplace for high-value cars (owner, 2026-11-16)** — owner looked at
  motortrader.com.my (ads in the way of a Ferrari listing, watermarked photos, all-caps cut-off titles, pastel pills,
  a pure-red "CONTACT NOW" on every card, "0 - 4k" km bands) and called the Malaysian marketplace underserved. Angle:
  most live Drevo stock is RM170k-900k recon from KL agents, exactly the buyer who notices clutter. A public "no
  third-party ads, ever" promise + the marketplace redesign previewed 2026-11-16 (one card, crimson gradient,
  structured titles). Constraint: design alone does not win buyers, stock count does (40 live cars vs thousands); a
  no-ads promise also closes off ad revenue for good, so it is an owner call before it is ever stated publicly.
- **IDEA-40: "Build your own deal" + "Send my deal" on the car page (owner, 2026-11-16; seen at AutoBandit.com, US, by @raffimoosh)** — a buyer
  picks deposit + tenure on a car, presses submit, and the seller gets a lead with those terms filled in. AutoBandit's pitch: dealers
  list cars with the monthly price, the buyer "builds their own deal", then picks up the car and signs. Drevo already has the pieces
  (`financing.js`, `BudgetFinder.jsx`, Live presenter chips); the missing step is the buyer's submit. Small version: a button on the car
  page that files a lead (existing `resolve_lead_salesman` + lead notes + push), no new table. Limits: never worded as an approval ("the
  bank decides", HP-EIR rules); no lease (US product); the JPJ transfer needs both people in person, so "online" ends at the handover.
  Owner: draft only, "just an idea we can copy over"; the focus is the dealer dashboard redesign first. Not scheduled.
- **IDEA-39: Drevo AI, a WhatsApp AI sales assistant (owner, 2026-11-15)** — a seller talks to an assistant in plain
  language ("hottest leads", "move Ahmad to negotiation", "post my Civic tomorrow") and gets a morning briefing;
  tools over the existing CRM, Claude Haiku 5.5 (US$0.10 in / 0.50 out per MTok, checked in the claude-api skill),
  Zernio for posts; plans Free / Pro RM49 / AI RM99 / AI Plus RM149 (CLAUDE.md "Founding price" says Premium is RM35
  now). Blockers, verified 2026-11-15: (1) CLAUDE.md "AI trust boundary": AI drafts, a HUMAN sends; the concept's
  "eventually send customer replies" and Phase 5 break that rule; (2) SOCIAL-1: sellers no longer post, the OWNER
  presses Post on Drevo's own Pages, TikTok needs a human preview, so "Post my Civic tomorrow" cannot be built as
  written; (3) WhatsApp Business API: Meta's terms from 15 Jan 2026 bar AI-provider/general-purpose assistants, but allow
  a business using AI for its own workflow; read Meta's own terms before building, a 8:30 briefing is business-initiated so
  it needs an approved template and costs per message; (4) Telegram is already integrated (`send-telegram`,
  `telegram-notify`), free and no 24h window, BUT only 2 of 14 sellers have it linked (2026-11-16) while all 14 have a WhatsApp number: WhatsApp is the channel sellers actually use; (5) a shared `ai-proxy` exists
  (`FEATURES`, `supabase/functions/ai-proxy/index.ts:9`) and the AI must read `chat_messages_ai`, never raw chat;
  (6) 0 logged payments on 2026-11-15: do not build before people pay for Premium. Not scheduled.
  **FUTURE, step 0 (owner said keep it, 2026-11-15): hand-sent "top 3 to call" test sent by WHATSAPP by hand (owner's own number, no Meta setup), no code.** For 5 working
  days the owner sends the message below at ~8:30 to the 2 sellers who have real leads, built by eye from This week
  (`src/utils/thisWeek.js` ranking: never replied > due reminder > going quiet / renewal > trade-up; one line per
  PERSON). Format, EN: "Good morning, {seller}. Your top 3 to call today: 1. {buyer first name}, {car}: asked {n}
  days ago, no reply from you yet. 2. {buyer first name}, {car}: you said you would follow up on {date}. 3. {buyer
  first name}, {car}: quiet {n} days since your last message. Open Drevo: {link}". BM: same lines, "Selamat pagi,
  {seller}. 3 pelanggan untuk dihubungi hari ini:". Rules: first name + car only (NO phone, IC, address or chat text:
  Telegram is a third party, CDP-3 / PDPA); every line states a real count or date, never a guess; no price,
  instalment, discount or approval; fewer than 3 real leads = send fewer, never pad; nothing to say = send nothing;
  the link is built from `SITE_URL` (`src/config/site.js`), never a typed domain; it only tells the SELLER who to call,
  the seller messages the buyer. Success check after 5 days, asked by message: "did you call any of them?" and "would
  you pay to keep getting this?". If both sellers act on it, then build the same text from `thisWeek.js` + a WhatsApp
  Cloud API send (needs Meta business verification, a NEW dedicated number, one approved utility template, each seller's
  opt-in, token in an edge function secret, webhook signature check) behind a cron guarded by `where exists` (IO-1),
  no AI. Start the Meta setup in parallel with the hand test: approval has lead time.
  **UPDATE 2026-11-16 (owner): NO WhatsApp for now. Build the assistant as a CHAT INSIDE the Premium + dealer dashboards,
  and pull Zernio analytics / DMs / comments / likes into Drevo.** Budget scoped in chat (1-2 salesmen + 1 dealer):
  Zernio is per CONNECTED ACCOUNT (first 2 free for the whole Drevo team, 3-10 $6 each, 11-100 $3 each; Drevo's own
  Facebook Page + TikTok already use the free two; inbox, comments, analytics, webhooks included; first 10,000 sent
  messages a month free), about RM100 a month lean to RM215 full; AI (Haiku 5.5, US$0.10 / 0.50 per MTok) about RM15-60
  a month. Rules: the assistant runs as the USER's login (RLS), never the service role, so a linked salesman cannot ask it
  for buy prices; social comments / DMs are untrusted text (prompt injection) and personal data of third parties: redacted
  view for the AI like `chat_messages_ai`, read-only tools first, a human sends every reply; Zernio inbox is a SEPARATE
  connect from posting (extra permissions screen for the seller, test); list Zernio + networks in Privacy / DPA before
  launch. App stores: Play yes later, Apple not now (see chat 2026-11-16); stays paused until revenue (MOBILE note).
  **How a seller connects (owner asked 2026-11-16):** the owner has ONE Zernio account + ONE API key (edge function secret).
  Sellers never get a Zernio login. Seller taps Connect in Drevo -> edge function `zernio-connect` (planned, NOT built;
  only `zernio-post` exists) finds/creates the seller's Zernio PROFILE (`externalId` = owner id) and returns `authUrl` ->
  seller logs in on Facebook/TikTok's own page and approves -> Zernio keeps the token, Drevo keeps ids only -> webhook
  `account.connected` (signature + event-id dedupe) -> `social_accounts`. Every connected account is billed to the owner.
  No own Meta/TikTok developer app needed; consent screen is co-branded with Zernio. Inbox/DM access is a SEPARATE connect
  from posting (a second permissions screen): test with the owner's own Page before promising it. Details:
  `docs/DREVO_ACTION_PLAN.md:140-150`.

- **IDEA-38 -> BUILT 2026-11-15 as NICKNAME-1 (CLAUDE.md "Seller nickname"; staging; migration `20261116b_seller_nickname.sql` QUEUED, not applied). Left: an in-app search by nickname, a nickname step in signup, the nickname on the share-card picture.** Original scope: **IDEA-38: A nickname / social media name for sellers (owner, 2026-11-15)** — a seller's
  `full_name` is the only name Google sees, and sellers already stuff brands into it ("Fedaus Perodua Sales",
  "HAKIM PERODUA"). Add ONE field, `profiles.nickname` ("your social media name", e.g. fedaus), on every plan (Lite too:
  being found is never gated). Show "@fedaus" under the name on `/s/:slug`, add it to `agentPageDescription` + JSON-LD
  `alternateName` + the Settings search preview + the share card; in the TITLE only when it fits 60 chars. Rules:
  2-30 chars, letters/numbers/dot/underscore, unique case-insensitive among sellers (`unique index`, like
  `profiles_slug_unique`), no phone number (CDP-3), no official / authorised / verified / drevo / admin, cannot equal
  another seller's page name. NOT the page name: `slug` is locked on purpose (`guard_profile_slug`) because it is the
  `?ref=` attribution key (`resolve_lead_salesman`), the analytics key (`analytics_events.salesman_slug`), the invite
  code and every link already shared on TikTok. There is NO seller search on Drevo today (searched `pg_proc`), so
  "users can find" = Google first; an in-app search by nickname is a later phase. One migration (queued for the
  midnight window) + `agentSeoIssues` gets one line "Add your social media name".

- **IDEA-37 -> BUILT 2026-11-15 (Week | Month | Year switch + click-any-number breakdowns + broker commission inside gross; staging; migration `20261116a` queued). Not built: leads / views by period (Overview reads only the newest 300 leads, needs its own count query), manager Overview KPIs by period are done but untested live. NO history table, by the owner's call: a new product has no past.** Original scope: **IDEA-37: Overview by week / month / year, with last year to compare (owner, 2026-11-15)** — a
  Week | Month | Year switch on Overview money, each compared with the period before AND the same period last year.
  Reuse `ownerMoney()` (it already totals one month by key): make it take a date window, so no new formula appears.
  Blockers and decisions: (1) most dealers have NO last-year data in Drevo (platform started mid-2026): last year needs
  an owner-only `dealer_history_months` table (units, sales, gross per month, labelled "imported", role-checked) filled
  by a 12-row form or the existing Excel import; (2) weekly numbers swing on 2-3 cars: show units and RM, no % trend
  under a minimum sample; (3) history uses today's cost settings (floor plan, overhead), say so; (4) leads / views by
  period need an aggregate RPC (Overview reads only the newest 300 leads); (5) broker commission is not in carPnl
  yet, so gross ignores it: add a `broker` cost line first (needs a per-car broker commission read a manager can
  also use). Full write-up was given in chat 2026-11-15.

- **SOCIAL-1 follow-ups (shipped 2026-11-13: Drevo's own Facebook Page + TikTok, console Social queue)** — sellers are asked
  once after submitting a car; the owner posts approved, consenting cars from Console > Work > Social (CLAUDE.md
  "Drevo's OWN pages"). Still open: (1) an in-app switch for a seller to WITHDRAW consent (today: message us, the
  sheet says so); (2) dealers' cars go live without owner approval, so they are never asked: decide whether to
  include them; (3) a Malaysian lawyer should read Terms s5 (photo licence, moral rights) and the Privacy/DPA
  additions (`src/legal/legalDocs.js`); (4) Instagram + Threads code is dormant, `PUBLISH_PLATFORMS` in
  `supabase/functions/zernio-post/index.ts` switches them back on; (5) per-seller connect and a paid Pro tier are
  PARKED (`supabase/parked/pro_tier.sql`): a Pro seller must never be let into `zernio-post` while it posts to the
  OWNER's accounts, and do not take money for it before a seller's own accounts can really be connected (CPA 1999
  s.10). Cost maths for Pro: Zernio $6/account for accounts 3-10, $3 for 11-100, $1 after; 2 accounts per seller
  is about RM33/seller at 3 sellers, RM26 at 50 (USD about RM4.1).

Raw ideas as they come up in conversation, so none get lost. Not vetted,
not scoped, not prioritized — just parked here until picked up on purpose.

- **IDEA-36 -> BUILT 2026-11-15 as BROKER-1 (see CLAUDE.md "Brokers"; code on branch `ccr-73d57ff9-pwm10o`, migration `20261115a` APPLIED 2026-11-15 and its SQL file deleted from the public repo, code on staging, nothing click-tested in the UI). Owner todo: click-test on staging with one real dealer + one Premium broker, legal read of Act 500 / CPA before the first broker pays, SSM first.** Original note: **IDEA-36: Broker network for dealers (owner, 2026-11-14, from a "copy the West" feature list)** —
  the one real gap after checking that list against the code. A dealer invites outside brokers,
  each gets a private stock sheet link (no cost prices, revocable at once, including stock already
  shared), registers a buyer against a car so two brokers cannot claim the same buyer, and the
  dealer sees the commission owed per broker. Why: it is how Malaysian dealers already move stock
  (WhatsApp stock lists to brokers), and nothing in the app covers it (`seller_type='broker'` is
  only a label on a standalone seller). Reuse: `salesman_listings` (feature without a lead),
  `resolve_lead_salesman`, the exclusivity lock, `close_deal_at_price`. Constraints: the dealer
  dashboard has no live users yet, so the SQL parks until a dealer is signed; the stock sheet is a
  bearer link, so it must be a SECURITY DEFINER function taking the token (share-token rules);
  check the commission/agency wording against real law before any payout feature. The rest of the
  list was already built (inventory P&L, CRM, roles, bookings, storefront sections, team health) or
  blocked: custom domains per dealer (Vercel Hobby + sign-in per origin), online booking deposits
  (PAY-2, no SSM entity), WhatsApp/Facebook lead intake (Meta business verification), valuations
  and vehicle history (no data source), multi-branch (no dealer to design it with).
  **Pricing (owner, 2026-11-15: "charge brokers"):** no new plan. Browse + one dealer + a few dealer cars
  on Lite; buyer registration with the 14-day hold, several dealers and the full car allowance in
  Premium (it is "working the lead", CLAUDE.md Lite vs Premium split). Do NOT charge before at least
  one real dealer's stock is connected (selling access to stock that does not exist = misleading
  offer), and do not take a cut of commission (deals close on WhatsApp, Drevo cannot enforce it).
  Never pay or reward a broker for bringing another broker (Act 500). Legal read of Act 500 and CPA
  1999 s.9/s.10 still to do (a web search on 2026-11-15 did not return the statute text); SSM
  registration comes before any payment is taken.

- **IDEA-35: AI-generated "one to one" photos for the new-car models (owner, 2026-11-12)** — the 13
  Toyota/Honda models in `new_car_models` have 0 photos (`new_car_model_media`); idea is to generate
  them with AI instead of sourcing real ones. Why it is parked, not built: the owner's own worry is
  that AI makes an off-brand car (wrong grille, badge, lamps, wheels per trim), and a price list
  shows a car AS the variant being sold. CUTOUT-1 already rules AI out of drawing the car. Rights
  rule for any photo: owner took it or has the brand's written permission. Safer routes: ask Honda
  Malaysia / UMW Toyota marketing for press images in writing, or shoot in a showroom. If tried
  anyway: one model, side by side with an official photo, reject on any badge/grille/lamp/wheel miss.
- **IDEA-34: A "Pro" tier above Premium, with Post to socials in it (owner, 2026-11-12)** — Post to
  socials (ZERNIO-1, Zernio) goes in a new Pro tier, not Premium. Why: Zernio charges per connected
  account across the whole team (2 free, then $6 each for 3-10, $3 each for 11-100, card required),
  so every seller who connects Facebook + Threads costs us money, and Premium is RM35. Open: Pro price
  (must cover ~$6-12/seller/month plus margin), what else Pro holds, and where the Lite/Premium locked
  rows point (today the Lite row says "Premium": `src/pages/salesmanLite/ListingsTab.jsx`). Blockers:
  per-seller connect is not built (test rig posts to the owner's accounts only, allowlist
  `ZERNIO_TEST_USER_IDS`), a plan needs a `plan_config` row + entitlement helper (DB migration,
  after midnight), and a card on Zernio. Plan + findings: `docs/DREVO_ACTION_PLAN.md`.
  **Scope draft (2026-11-12, owner asked "what else"):** four networks (Facebook, Instagram, Threads,
  TikTok; TikTok approve-each-post, photo title 90 chars, no link). Automation: post when a car goes
  live, new "price drop" post, take down on sold (FB/Threads only), one-tap repost of a SILENT car
  (`pickSilentCar`, `src/utils/carCoach.js`), schedule the week. Sales: comments/DMs on posts become
  pipeline leads (needs `leads.lead_source` CHECK + 'social'; AI drafts, a human sends), per-network
  `src=` on the post link so Analytics shows leads from socials. Cost: 4 accounts/seller = $12-24/mo
  at Zernio's tiers. Open: price, dealers vs solo sellers first, TikTok audit state, privacy page + PDPA s.129
  line before any inbox work.
  **2026-11-28 (owner): sell-first decision.** Build the Pro feature so it exists, market it, connect accounts only once a seller
  pays (Zernio bills per CONNECTED account, so nothing costs until then; owner sends the seller a connect link, never asks for
  passwords). Zernio really costs $6/account at 3-10 accounts platform-wide, $3 at 11-100 (first 2 free): a 3-account seller is
  about RM80 then RM40 a month, not RM25 (re-check Zernio's page before fixing a price). Own-built posting (Meta + TikTok apps) costs
  $0/account but needs Meta Business Verification + app review and a TikTok audit (unaudited = private posts only, 5 users/day):
  start those free applications in parallel, swap in behind the same `social_posts` queue once volume justifies it.
  DONE: "Seller Pro" interest card on /plans only (`salesmanPricingCards(lang, { withPro: true })`, `src/utils/plans.js`), RM200/month
  PLACEHOLDER (`PLAN_CONFIG.salesman_full.proPrice`), button = "Register interest on WhatsApp" to `OPS_WHATSAPP`, badge "Coming soon",
  nothing charged. NOT on /for-salesmen on purpose. Never turn the button into "Buy" before the feature works (CPA 1999 s.10).
  **2026-11-13 later: the seller-facing Pro work was PARKED** when posting moved to the owner's console (SOCIAL-1,
  CLAUDE.md "Drevo's OWN pages"): no seller posts any more, so nothing to gate. `supabase/parked/pro_tier.sql`
  keeps the entitlement table; the lock screen, `proPlan.js` and the console Pro buttons were removed. The notes
  below (price, margin, the shared-workspace danger) still apply the day per-seller connect is built.
  **Decided 2026-11-13 (owner): Pro is paid upfront, NO free trial, no pay = no use.** Built: lock screen +
  menu item always shown (`ProLockedSheet.jsx`), words + price in `src/utils/proPlan.js` (RM129/month
  PROPOSED, USD about RM4.1, Zernio $6/account for accounts 3-10, $3 for 11-100, $1 after: 4 accounts per seller
  is about RM74/seller at 3 sellers, RM57 at 10, RM34 at 50, RM25 at 100), entitlement table + RPCs queued in
  `supabase/migrations/20261114a_pro_tier.sql` (NOT applied: after midnight, nobody live), console buttons
  "Log RM129 Drevo Pro" / "Revoke" in `AccountsTab.jsx`. **Pro does NOT open `zernio-post`:** that function
  posts to the OWNER's Zernio accounts, so a paying seller would post on the owner's Page. Wiring Pro into it
  waits for per-seller connect (docs/DREVO_ACTION_PLAN.md Z1). Do not take money before the seller's own
  accounts can really be connected (CPA 1999 s.10: selling a feature that does not exist yet).
- **IDEA-33: Real Puspakom data on a car page (owner, 2026-11-09)** — pull a car's Puspakom
  inspection result so "Puspakom passed" is a fact we checked, not a seller's claim (the same
  gap that took three article CTAs down). Blocker: Puspakom has NO public API (checked
  2026-11-09; GiCheck app is consumer-only). Their "Pendaftaran Vendor" post is procurement
  (tenders/RFQ to SELL them goods and services), not developer access. Only route is a direct
  data-sharing / partner agreement with Puspakom (DRB-HICOM group), which needs a company,
  traffic numbers and PDPA terms first. Revisit once there is revenue.

- **IDEA-32: "Share & earn" made visible (owner, 2026-11-04)** — seen on a dealer app: a
  "Share & Earn RM500" button on every car listing. Two halves: (a) SA-refers-SA: the reward
  already exists (`ReferralCard.jsx`, 30 days Premium per invited seller who pays twice, max 12
  a year) but sits in Settings; surface it as a "Share & dapat 1 bulan free" button on the live
  report and Dashboard. Keep it free months, never cash (Act 500; RM500 = 14 months of a RM35
  seller). (b) Buyer-side "share this car, earn RM" = a seller paying strangers a cut of a car
  sale: needs a legal check (referral fees on car sales, PDPA on whoever is shared to) and the
  SA's employer's OK before any build.
- **IDEA-31: Old-Siri style voice commands, no LLM (owner, 2026-11-03)** — a fixed set of
  commands learned from example phrases (intent + slots, like pre-LLM Siri), not a chatbot.
  Best fit: the Live presenter, where the seller's hands are busy and they are already
  talking: "nombor tujuh" / "show seven" opens #7, "deposit sepuluh peratus", "tujuh tahun",
  "contact on". Maybe later a seller command bar ("add a car", "who do I call today").
  Why: free (no AI bill), fast, works offline, cannot invent a price (it only presses buttons
  that already exist). Constraints: browser speech-to-text sends audio to Google on Chrome and
  is weak on iPhone; mixed BM/English hurts accuracy; a seller talks non-stop on a live, so it
  needs push-to-talk or a wake word or it fires by accident. Test first: ~30 example phrases
  per command from 3 real sellers, measure how often it picks the right one.
  **Text first, in Premium (owner, same day):** an "Ask" box where the seller types "how am I
  doing", "what should I fix", "which car is dead", "who do I call". Matched to ~10 intents
  learned from example phrases (BM + English + typos). Each answer is a short sentence built
  from maths that ALREADY exists (`salesPerformance.js buildSalesPerformance` / `buildInsights`,
  `carCoach.js carNextStep` / `pickSilentCar`, `thisWeek.js buildThisWeek`) plus a button to the
  screen that shows it. Skips the speech problems entirely. Rules: it never computes a new
  number (one fact, one source); an unmatched question says "I can answer these:" + chips,
  never a guess; no question text leaves the phone. Risk: it repeats Performance + This week
  in a different place, so it must be a shortcut INTO them, not a third report. Test: log
  (on device) which questions sellers type for 2 weeks before adding intents.

- **IDEA-30: Dealers first, their own site with no Drevo link (owner, 2026-11-03)** — sign
  dealerships before salesmen, and give each a website (the `<sub>` storefront) where their own
  marketing lands, with no link back to the marketplace on it. Why: sellers want buyers, and a
  dealer already spends on ads; the site is what they would pay for. Blocked by: the slow
  database (Supabase Pro first), and the dealer dashboard has no live users (CLAUDE.md DB
  migrations rule), so this is a sales test before it is a build.

- **IDEA-29: Moving loan poster for Premium (owner, 2026-11-01)** — the Kiraan Loan poster
  (POSTER-1) as a short video instead of a still: the photo drifts, the price lands, the
  9/7/5 monthly figures count up, the seller's name slides in. Made for WhatsApp Status and
  TikTok, where a moving post gets watched and a still gets scrolled past. Premium only (Lite
  keeps the still poster, 4 a month). Gotchas: a browser records WebM, which iPhone
  WhatsApp will not play, so it must be made as MP4 (WebCodecs + an MP4 muxer, on the phone,
  no server cost); keep it 6-8 s, portrait 1080x1920; reuse the Live presenter's motion
  rules (slow, large moves, no confetti) and the same numbers from `loanPoster.js`. Open
  question answered: a video, with simple editable templates. Owner wants a PREVIEW in
  chat first, not app code (2026-11-01): the /poster-lab prototype was pulled back out.
  Five designs agreed for preview (artifact "Moving loan poster - preview"): 1 Classic, 2 Beats
  for TALL photos (full-bleed), 3 Beats for WIDE photos (photo whole in a band), 4 Stretch (light
  card, photo edges stretched to fill, words fixed, hard cut every 2.5s; motion modelled on a
  paultan ad the owner sent, our own type and colours), 5 Calculator (deposit 0-30% slides, monthly
  rolls, then 9/7/5 years, take-home pay with the 35% rule always printed). All inside the TikTok
  safe zone except Classic. Premium entry SHIPPED to staging 2026-11-01: car ··· menu > Moving poster
  (`src/components/poster/MotionPosterSheet.jsx` + `motionPoster.js`), above TikTok post; Lite shows
  it locked (upgrade screen). Next: MP4 export (WebCodecs, not WebM: iPhone WhatsApp).
- **IDEA-28: Seller "status", shown as the glowing ring round their photo (owner, 2026-11-01)** —
  the coloured ring a Premium page now draws round the seller's photo (PAGE-PRO) could carry
  a short-lived status, like a WhatsApp / Instagram story: "New stock today", "Live at 9pm",
  "At the showroom till 6". Tapping the ring opens it. Why: gives buyers a reason to come back
  to the page and gives the ring a job. Blocked by: needs a place to store it with an expiry
  (a table or columns + a cron to clear old ones), and a rule on what may be posted (no
  phone numbers, no price promises). Future project, not scheduled.
- **IDEA-27: Luxury showcase, "premium eyes" (owner, 2026-10-31)** — a car at RM700k+ gets
  asked "Want premium eyes?" On yes it ALSO appears on a luxury-only showcase: its own look,
  no RM20k cars around it, and its own booking (private viewing / concierge appointment
  instead of the public Book a Viewing). We take a commission when it sells from there
  (owner knows the rules). Live 2026-10-31: 6 cars at RM700k+, 14 at RM300k+ (of 78), top
  RM1.96m, so the slice is real. Claude's view: start as a SECTION of the main domain
  (`/luxury`, own design), not a second website: a new domain starts with zero Google trust,
  a second brand mid-rename (BRAND-1), second login. Split it out later if it earns it. Open:
  **Entry is the car's STORY, not its price (owner, 2026-10-31):** a used M3/M4 at RM600k
  is expensive, not luxury; a CS, low mileage for its age, good history is. So price only
  decides who gets ASKED; a person (console Review queue, same as listings) lets a car in
  against a short checklist: special variant (CS, GT3, limited run), mileage low for the
  year, service history, owners, docs checked (`docs_verified`, superadmin-only). The
  seller writes the story when applying. Curated beats a count: 3 real cars > 14 dear ones.
  Still open: the price that triggers the ask, how a sale is proven
  to have come FROM the showcase (tag the lead at booking; `leads.lead_source` CHECK needs a
  new value, and the won-trigger records the sale), and pairing it with IDEA-26 (d), the
  off-platform ad, since luxury buyers mostly are not on marketplaces.

- **IDEA-26: Beat Carlist for sellers: better car info first, then bumps that hit the
  RIGHT buyer (owner, 2026-10-31)** — a seller paid Carlist RM250 to bump a BMW M5 F90 CS
  (~RM900k) and got zero buyers: a bump shows the car to everyone, and the M5 buyer is not
  scrolling a feed of RM20k Sagas. Two steps, in this order:
  1. **BUILT 2026-10-31 as COACH-1 (on staging, NOT live; see CLAUDE.md).** Still open from
     this step: the weekly push to sellers who do not open the app (needs a cron, release after
     midnight). Original note:
     **Per-car info Carlist never gives (free, wins sellers now).** A plain "why no buyers"
     read per car: "40 views, 0 taps = price or photos" vs "3 views = nobody sees it, share
     it". Where views came from (channels exist), saves + questions (FEEDBACK-1), Find me
     posts it matches, budget-finder searches it would fit (counts only), JPJ demand for the
     model (IDEA-6 data). Built on `listingScore`. A per-car drop-off funnel (photos ->
     price -> WhatsApp) needs NEW consented events: `viewProgress` stays device-only.
     **Every read ends in an action plan with a button that does it (owner, 2026-10-31)**,
     never a bare number: "3 views -> nobody sees it: post the link on your socials" [Share
     sheet, link carries `?ref=<slug>&src=share`]; "40 views, 0 taps -> buyers look and
     leave: add photos / check the price" [opens Edit at that step]; "don't bump yet, only 2
     buyers looked in this price range -> share first" [Share]. The app talks like a sales
     manager: what happened, why, the one thing to do today.
  2. **Matched bumps, paid per result.** (a) The bump is shown only to buyers whose OWN
     signals fit (price band they browse, budget they typed, models viewed), matched ON THE
     DEVICE: the server sends the bumped pool, the phone picks, no buyer data leaves it
     (PDPA, same rule as REVISIT-1). (b) The seller pays per real WhatsApp tap / chat /
     booking, capped, not per day; taps deduped per device or rivals can burn a budget.
     (c) We REFUSE to sell a bump with no audience ("2 buyers looked above RM500k this
     month") - the honesty Carlist does not offer. (d) Supercars: the buyer is off-platform,
     so the "bump" is a Studio reel run as a Meta/TikTok ad at car-enthusiast/high-income
     audiences, ad cost passed through + our fee.
  Supersedes IDEA-1 (region is one signal of many). BLOCKED on traffic for step 2:
  2026-10-31, last 30 days = 379 car views across 79 cars, 3 WhatsApp taps (consented
  analytics only, so an undercount). A bump on that sells nothing; step 1 + SEO-PLAN first.
  Payments are manual (PAY-2 parked), so a per-result charge needs a gateway or a prepaid
  credit balance. Check Malaysian ad rules (ASA Code / CMA s.233) before (d).

- **IDEA-24: Own the deal record, not the traffic (owner, 2026-10-28)** — beat Mudah/Carlist
  by being where the SALE is recorded (lead source -> won -> sold price -> gross -> F&I ->
  handover -> renewal), which they never see because the deal leaves them for WhatsApp. Pitch to
  dealers: "which ad money actually sold cars, and what you made on each". Money without AI:
  dealer seat subscription, then partner revenue (warranty, insurance via a PIAM-registered
  partner, bank referral). BLOCKED on legal checks before any commission: Consumer Credit Act
  2025 (in force 1 Mar 2026; unlicensed credit business up to RM5m fine; credit service
  providers must register), PIAM agent registration + no premium rebates, PDPA consent before
  any buyer data goes to a bank/insurer. Also blocked on supply: dealer dashboard has no users
  yet (see the parked-SQL rule); first metric = % of leads with an outcome recorded.
- **IDEA-22: Ad videos recorded from the real Live presenter (owner, 2026-10-25)** — the
  presenter can be driven by a script in a headless browser and recorded to MP4 (done once for
  the LIVE-MOTION / LIVE-JUMP demo, with stand-in photos). Use it for Drevo ads: real cars, the
  monthly number rolling as a deposit is tapped, jumping between cars. Blocked now: the cloud
  session's network cannot reach Supabase storage / wsrv.nl, so real photos do not load (host
  must be allowed in the environment's network settings). Watch: only photos the seller took
  (model-card stock photos need the brand's permission, Copyright Act s.36), no phone number on
  screen, say "Drevo" not the old name, and an ad's monthly must be the presenter's real maths with
  "the bank decides". Portrait 1080x1920 for TikTok/Reels.

- **IDEA-21: Beat SA Studio (sastudio.my) on posters, with cheap AI (owner, 2026-10-23)** —
  their site (owner's screenshots): free = 3 watermarked loan posters/month, 1 template;
  PRO RM47/mo "early bird" RM14/mo (RM42/3 mo, RM108/yr, no auto-renew): unlimited, 10
  templates (cash, car colour swap, buyer's name on poster, compare 2/3/4 cars), uploaded
  dealer pricelist, WhatsApp bot that does the sums, live calculator with a viewer request
  queue, AI ad posters at RM2.50-3.50 a credit (1-3 cars + FB/IG caption). Claims 35k
  posters. Their samples print "full loan" and RM0 deposit, which our POSTER-1 rules ban.
  Cheap AI path checked 2026-10-23: background cut-out in the BROWSER (open model, free
  per image, licence must allow commercial use: BRIA RMBG is non-commercial, BiRefNet
  claims MIT, confirm upstream) or Photoroom API ~US$0.02/image; AI scene behind the REAL
  car ~US$0.02-0.04/image (Gemini 2.5 Flash Image / FLUX Kontext); caption via ai-proxy.
  Never let AI draw the car or print the numbers (wrong car = misleading ad; numbers come
  from financing.js). remove.bg self-service API shuts 1 Dec 2026, so POSTER-2 must not
  be fixed on remove.bg. Our edge they lack: seller page, leads, chat, marketplace, EIR maths.
  2026-10-29: drawn backdrops behind the cut-out shipped for Premium (BACKDROP-1, see
  CLAUDE.md). The paid AI scene is the open half: parked until revenue covers ~RM0.10-0.18 each.

- **IDEA-20: Sell the loan calculator on its own, ~RM25 one-time (owner, 2026-10-23)** —
  owner met a seller who paid RM300 for a bare Excel file (basic instalment maths, no
  insurance). Proof sellers pay for a calculator. Ours (Live presenter: EIR, insurance
  estimate, rebates, budget reverse maths, posters) is far better. Open questions before
  building: (1) Live is FREE on Lite today (owner, 2026-10-18), so "sell the calculator"
  means re-gating it or a separate standalone product; (2) RM25 one-time sits under
  Premium's RM35/month and can pull buyers away from it; (3) payment is still manual
  (WhatsApp + DuitNow + console log, PAY-2 parked), which makes each RM25 sale costly to
  collect. Alternative raised: use "the RM300 calculator, free" as the Lite signup hook.
  Owner's ceiling if sold alone: RM20 ("it's just code, no API no auth"). Catch: with no
  login, the first buyer can forward the file or link to every seller group, so it sells
  once per group chat; locking it to an account turns it back into a Lite signup.

- **IDEA-19: "Get verified" asks only after the first car, and comes back on a
  rhythm (owner, 2026-10-18)** — closeable, then returns after a gap (owner's
  sketch: skip 2 days, then 1 day). Today: the checklist's last row (INTRO-1), and
  once the checklist is gone `SellerIdCard` returns, closed = 7 days
  (`src/utils/verifySnooze.js`). Open questions before building: shrinking gaps nag
  harder each "no" for an OPTIONAL badge (backoff 2 -> 5 -> 10 days, or re-ask on a
  buyer event such as the first enquiry, may fit better); the snooze is per device.

- **IDEA-16: "Post once, everywhere" for solo sellers (2026-10-11)** — from a
  seller's chat: he takes his own photos and wants one place that posts them to
  Marketplace/socials daily. Half exists: `src/utils/sharePack.js` already turns a
  listing into per-platform copy, but only the dealer dashboard uses it; Lite and
  Premium do not. Blockers: Facebook Marketplace and Mudah have no posting API for
  sellers, and bot-posting breaks Meta's rules, so the honest build is one-tap
  copy + photos per platform with the seller pressing post (same "human sends"
  line as AI). Real photos only, never AI-made car images.
- **IDEA-17: Article "Stop losing commission to another rep" (2026-10-11)** — a
  real pain from a seller whose sale was taken; the boss said "at least he bought
  with us". Angle: a timestamped lead record is your receipt (lead created_at,
  ref link attribution via `resolve_lead_salesman`, chat history). Must not
  promise Drevo makes a boss pay; it only proves who had the buyer first.
  Different from the existing `KomisenSalesmanArticle.jsx` (how commission is
  calculated). Search check 2026-10-11 (GSC export 2026-10-05): zero impressions
  for anything like "losing commission to another rep"; sellers search in Malay
  ("komisen jual kereta" 46 impr, pos 9.9), and the existing komisen article has
  360 impr at pos 8.3. So: add this as a section INSIDE that article, not a new
  page, and use the story itself for social/carousels.
- **IDEA-15: Seller-only "Top salesmen in Malaysia" ranking (2026-10-06)** — owner:
  a leaderboard only signed-in sellers can see (no buyers), so reps know their
  rivals and can learn from the top. Blockers/notes: (1) too few to rank today
  (2026-10-06: 11 salesmen, 4 with a sale in 90 days, 15 cars sold) — a "Top 10"
  of 4 people is a joke and names the ones at the bottom; wait for scale. (2) Wins
  are self-reported (a lead moved to `won`), so a ranking on sold count rewards
  fake wins; rank only on things we MEASURE (`get_agent_reply_time`, platform
  leads answered, wins tied to a platform lead/chat). (3) Names opt-in (PDPA:
  their numbers are their personal data; dealers may not want their reps
  poached) — everyone else sees only their own percentile. (4) The "learn from
  the top" half is the real value: show WHAT top reps do differently (reply time,
  follow-up speed, photos per listing) as habits, not just who is #1. Fits the
  Performance tab (`salesPerformance.js`) rather than a new surface.

- **IDEA-14: "Verified Proton/Perodua sales advisor" tick (2026-10-06)** — owner:
  ask brand SAs on Premium for proof and show a brand-verified badge. Checked:
  no government licence exists for car salespeople in Malaysia; the "licence" is
  the brand's own staff ID (Perodua: a daily-refreshing QR code). Blocker: a
  "Verified Proton" tick using the brand name/logo without the brand's OK risks
  passing off / Trademarks Act 2019 and s.16 Trade Descriptions Act 2011 (false
  claim of approval by a person). Safe version: badge says Drevo checked the
  employer ("Works at <dealer>, checked by Drevo"), plain text, no brand logo,
  re-checked periodically since SAs change dealers. Fits `is_verified` /
  `verified_by` on profiles (see Agent page trust signals in CLAUDE.md).

- **IDEA-12: Salesman -> dealer loan desk handoff (restructured 2026-10-05)** —
  FOR SALESMEN UNDER A DEALER (owner's call). The rep picks banks on the loan
  comparison, presses "Send to loan desk", and the buyer's file + documents +
  chosen banks land in the dealer's F&I officer / admin queue (`FIPanel.jsx`).
  The officer submits through each bank's OWN channel (CIMB Auto Dealer App,
  the bank's HP marketing exec, MAE) - ShiftOS cannot submit into a bank - then
  logs each bank's answer, and the rep sees it live on the lead.
  Found while scoping: this is a SPLIT BRAIN today. Salesman side writes
  `loan_applications` (Salesmanpanel.jsx:6726, LoanDesk.jsx); dealer side reads
  `deal_financing` (FIPanel.jsx:607, LeadDrawer.jsx, HPBoard.jsx). No trigger
  bridges them (`trg_sync_lead_loan` only copies onto `leads`), so a linked
  rep's loan work never reaches the F&I board. Build = one table / one bridge,
  not a third copy. Live usage tiny (2026-10-05: 4 loan_applications, 7
  deal_financing, 1 fi_officer account), so the merge is cheap now.
  Market check: CIMB's Auto Dealer App already gives dealers submit + real-time
  status for CIMB only; Malaysian DMS products (HTC ERP, MERP, GreenFlow) cover
  in-house HP / accounting, not multi-bank tracking. ShiftOS's angle = one
  board across ALL banks + the docs collected from the rep in one place.
  Constraints: PDPA consent before IC/payslips go to each bank; documents in a
  storage bucket with dealer RLS, never email; BNM allows banks to pay the
  DEALER a handling fee (max RM600/case) and nothing else, so no bank fee to us.
  Standalone agents (no loan desk) are a separate, later question.

- **IDEA-11: Used-EV battery health certificate + valuation (2026-10-03)** —
  the first wave of 2022-24 EVs is hitting resale; some lost ~45% in two years
  and buyers stall on battery uncertainty (each 1% of State of Health ~1.2-1.6%
  of value). A trusted SOH report per car (workshop partner + diagnostic tool),
  then a price guide built on SOH. Constraints: brand-specific diagnostic
  access (BYD etc.), needs a physical partner, Carsome could bolt it on.
- **IDEA-10: A CarEdge for Malaysia (owner's own buyer-side brand, 2026-10-02)**
  — buyer's advocate: free price guide + calculators + content, paid "deal
  check" / negotiation help, takes no dealer money. Gaps vs the US: new-car
  prices are near-fixed, so the money is in used/recon; no VIN/invoice data
  feed exists, so a price guide needs its own data. Blockers: (1) conflict of
  interest — the same owner runs Drevo/ShiftOS, which dealers pay; CarEdge's
  whole pitch is "no dealer money", so keep it a separate brand + entity and
  disclose; (2) insurance comparison/recommendation needs a BNM Approved
  Financial Adviser licence (FSA 2013) — stay out of it or partner; (3) never
  copy CarEdge's warranty upsell without checking it isn't insurance.

- **IDEA-1: Regional bump (paid visibility, by state/region)** — instead of a
  flat "bump my listing" button, let a salesman/dealer see (from their own
  dashboard analytics) which state/region is sending them the most views,
  and pay to bump specifically for that region — more eyes where the buyers
  already are → better CVR. Should support picking multiple regions.
  Needs real design work (pricing, how "region" is inferred per viewer,
  UI). BLOCKED on scale: owner's read is that bumping needs a real
  inventory base (~1k+ listings) before the infra is worth building — the
  marketplace doesn't have that yet, so this stays an idea, not a build.
  (Came up 2026-08-19 while fixing the /for-salesmen comparison copy —
  the old copy wrongly implied Mudah/Carlist charge "per listing"; the
  real model is per-bump, which is what sparked this.)

- **IDEA-2: True WhatsApp Business API integration — in-app inbox +
  reply-based lead scoring + AI that carries a conversation over days** —
  owner's framing (2026-08-23): stop competing on "content" (views/likes
  are vanity metrics — "fishing with a net that's broken," most viewers
  were never going to buy) and instead give sellers real buyer-intent
  data. Three asks, all blocked on the same root cause:
  1. **In-app chat, not deep-links.** Technically possible via the
     WhatsApp Business Platform (Cloud API) — a real product, not what
     `wa.me` deep-links do today throughout `SalesmanPremium.jsx` /
     `SalesmanLite.jsx`. Needs Meta Business verification, a WhatsApp
     Business Account, and approved message templates for anything sent
     outside a 24h customer-service window; billed per conversation. The
     approval/verification process is the real cost here, not the code.
  2. **Auto lead-scoring by reply rate.** Impossible today — WhatsApp
     opens outside ShiftOS and nothing comes back in, so the app never
     sees whether a lead replied. Only becomes buildable once inbound
     messages land via a Business API webhook; reply-rate/response-time
     would then feed the existing AI scoring (`ai-proxy`, see
     `SalesmanPremium.jsx:1024`).
  3. ~~AI that stays on-message for days, sending unsupervised.~~
     **SCRATCHED by owner 2026-08-23: "who would want to talk to an AI when
     buying a car, they need trust."** Correct call — a car is a high-trust,
     high-ticket purchase; a buyer who suspects they're texting a bot instead
     of a person stops trusting the thread, which kills the exact channel
     that closes deals. Not pursuing an AI that messages buyers unsupervised.
     What survives: AI drafts + times the nudge ("day 3, no reply, here's a
     suggested message"), a human still reviews and hits send — same pattern
     as the WA-reply drafting Premium already has
     (`SalesmanPremium.jsx:2008`). Keeps a real person on every message a
     buyer receives while still killing the "forgot to follow up" problem.
  Bigger vision behind this: move sellers past views/likes as their only
  signal — surface real intent (saved_cars, price_alerts, WA-tap-without-
  reply, repeat visits, photo/scroll engagement) the way AutoRaptor's
  equity-mining/lead-scoring does, but from Drevo's own buyer-behavior
  data. Not scoped — Meta Business verification is a real gate, not just
  a code change — needs its own design pass before it's a dev task.

- **IDEA-3: Dashboard AI copilot — one chatbot that knows the user's own
  data, for questions and small actions** — owner's framing (2026-08-29):
  a chatbot in the dashboard that "knows every data the user's got" so it
  can handle small things, instead of scattered one-off AI buttons. BLOCKED
  on AI tokens not being loaded yet (same root cause that just forced the
  three existing AI features — chat draft/ask, OutreachHub AI draft, AI
  Caption Writer — into "coming soon", see `src/utils/aiFeatureFlag.js`),
  and on cost/scope design before it's a dev task. Recommendation when this
  gets picked up: do NOT build a general chatbot with the whole DB dumped
  into its context — expensive per call, goes stale, and is a multi-tenancy
  risk if it ever reasons past what one dealer_id is allowed to see. Scope
  it instead as a natural-language front end over metrics ShiftOS ALREADY
  computes server-side and scopes correctly (`gm_pnl_snapshot`,
  `get_salesman_analytics`, the "This week" call list, `gm_salesman_scores`)
  — the AI calls those as tools, never queries raw tables itself, so it
  can't invent a number (same no-hallucinated-price/revenue rule as every
  other AI feature) and can't cross a tenant boundary. Start read-only
  ("how's my pipeline this week", "who have I been ignoring", "what's my
  GP this month") — no write actions in v1; a write path is a separate,
  much bigger trust design (undo, confirmation, audit trail) that
  shouldn't block shipping the Q&A layer. Reuse the existing
  `salesman_ai_quota_ok()` daily-cap pattern rather than inventing new
  metering, since at RM35/month the whole Premium tier price has to cover
  the Claude API cost per user.
  Second half of the ask (2026-08-29): it should also be a creative partner,
  not just a Q&A layer — listing copywriting and ad copy that's actually
  better than what a seller would write themselves. This one's a different
  shape from the metrics Q&A above: it needs the CAR's own data (brand,
  model, year, mileage, price, condition, included services), not the
  dealer's business metrics, so it's closer to the existing AI Caption
  Writer (`SalesmanPremium.jsx:2173`, currently "coming soon") than to
  `gm_pnl_snapshot` — likely the same feature, generalized: caption writer
  today only serves one preset shape (WA/TikTok/IG/FB caption); "creative
  partner" implies also full listing descriptions, and maybe critiquing an
  existing listing's photos/copy and suggesting what's weak about it. Scope
  later alongside the metrics copilot — same funding blocker, same
  per-listing quota pattern as `feature="caption"` already uses.

- **IDEA-6 - BUILT 2026-09-05: JPJ market demand (data.gov.my registrations)**
  Shipped as the **Market Demand** tab in the dealer dashboard's INVENTORY
  group (`src/components/MarketDemandTab.jsx`, wired in DashboardPage.jsx).
  Renumbered from IDEA-5, which was already taken by the /plans work.
  - **NO SECRETS anywhere.** data.gov.my needs no key, no auth, no
    registration. Nothing added to Vercel or Supabase env vars.
  - Ingestion is `pg_net` from the database itself - Supabase's network can
    reach data.gov.my even though the Claude web sandbox cannot. The whole
    50 MB CSV lands in ONE request, so no chunking. Two steps, two separate
    transactions (pg_net is async). Procedure: `tools/jpj/README.md`.
  - One rollup table `reg_car_month` (month, maker, maker_canon, model,
    model_key, colour, fuel, body_type, n) - deliberately ONE table, not the
    two originally planned, so no two rollups can disagree. `model_key` is a
    GENERATED column mirroring keyOf() in src/utils/modelKey.js.
  - Loaded 2023-2026(Jul): 3.05M registrations -> 52,571 rollup rows, zero
    malformed rows. Refresh monthly; data.gov.my runs ~1 month in arrears.
  - **NEW REGISTRATIONS ONLY, not ownership transfers** - but recon imports
    get a first plate, so they ARE here: Alphard 57k, Harrier 18.6k, Vellfire
    14.2k, Lexus RX 12.2k over 4 years. That is this platform's segment.
  - Still open: what share of a given model's rows are recon vs CBU. Needs a
    different signal - the source has no recon flag.
  - Known data gap, surfaced honestly in the UI: JPJ does not break out
    performance variants (a BMW M4 is counted inside "4 Series"), so those
    models get a "not tracked separately" note rather than a zero.
  - `state` includes "Rakan Niaga" (dealer stock, no real state) and it is a
    large share - excluded from everything; there is no state view yet.
  - NOT built, and deliberately: no price/valuation anywhere on this page.
    The source has no price column, so any figure would be invented.

- **IDEA-4: One account, one door — stop making people classify themselves
  at sign-in** — owner's framing (2026-08-30), triggered by a real new user:
  a friend was told to "log in as a buyer" and reported ending up in the Lite
  dashboard. Her row is a correct buyer (`role='buyer'`, no listings, no
  leads, nothing written), so no data was wrong — the confusion is the
  product's. Today sign-in asks people to pick a door BEFORE they are
  identified: the header dropdown offers `/buyer-login` and `/login`
  ("Access your dashboard"), and the main marketplace nav has a link
  literally labelled "Salesman Lite" (`MarketplaceHeader.jsx:290` →
  `/for-salesmen`). Nobody arriving thinks "I am a buyer account" — they
  think "that is my Google account" — and both doors run the same Google
  OAuth anyway, so the choice buys nothing and costs comprehension.
  Owner's deeper point: one email = one account = ONE role
  (`profiles.role` is a single column), so the two doors imply a
  buyer/seller split the data model does not actually have. The trap that
  follows: a buyer who later wants to sell has no upgrade path at all and
  would need a second email.
  Direction when picked up (not scoped yet): collapse to ONE sign-in, ask
  what someone wants to do only AFTER auth and only when the account has no
  role yet; and treat selling as a capability an existing account can gain,
  not a different identity requiring a different address. Note this is a
  product/UX change, distinct from the plain routing bug found at the same
  time (five hand-copied ROLE_ROUTES maps that drop `buyer`, so a buyer
  reaching `/salesman-lite` or `/salesman-premium` is sent to `/dashboard`,
  which has no role guard to bounce them back) — that bug should be fixed
  on its own regardless of whether this redesign happens.

- **IDEA-5 — BUILT 2026-08-30 (`/plans`, `src/pages/PlansPage.jsx`). One plan
  page for every seller tier, and deliberately NO buyer card on it** — owner's framing (2026-08-30), following the one-door sign-in
  work: a single "create an account" surface listing Salesman Lite (free),
  Salesman Premium (RM35), and the dealer tiers (RM299/599/1199/2999), replacing
  the scattered entry points (`/for-salesmen`, `/shiftos#pricing`, the Get
  Started dropdown, `/choose-plan`). Owner's open question was whether buyers
  should also pick a "buyer plan" there.
  Recommendation on that question: no. A plan is something you pay for or that
  caps what you can do, and buyers have neither a price nor a cap, so a "Buyer —
  Free" card next to Dealer Pro reframes browsing as a product tier and revives
  the same "which one am I?" question the merged sign-in door just removed. It
  also leaks the seller funnel: every visitor gets a legitimate reason to click
  the cheapest card and leave. Buyers should reach an account only through the
  thing they were already doing (save a car, message a seller), never a tier
  choice — the saved-cars hook already does the right shape here
  (`useSavedCars.js:10/17` works logged out in localStorage, then migrates the
  rows on sign-in at `:21-30`).
  Prerequisite, not optional: AUTH-1 below. This page is the surface that would
  turn the anonymous-session-becomes-a-seller hole into a routine occurrence.
  SHIPPED as described, buyer card excluded. `/signup`, `/register` and
  `/onboarding` now redirect here instead of straight into Salesman Lite signup
  (App.jsx), `/choose-plan` renders the same page, and the header's two-way
  "Get Started" dropdown collapsed into one link to it. Prices and caps are
  derived from `PLAN_CONFIG` via `src/utils/plans.js` rather than retyped, so
  what we show and what the caps enforce cannot drift. AUTH-1 was closed first,
  as required. Dealer Group (RM2999) is intentionally not listed — it has no
  onboarding route.

- **IDEA-7: "Easy Fill AI" — paste a spec sheet, the listing form fills itself
  (plan-gated)** — owner's framing (2026-09-05): sellers retype the same
  WhatsApp/broker blurb into the 8-step `CarForm.jsx` every time. Paste the raw
  text, an LLM extracts chassis / mileage / colour / price / options as JSON,
  the form populates. Gate it because every press costs money per request and a
  free Lite account would spam it.
  Two corrections to the sketch it came in with, both because the platform
  already has this plumbing:
  - **The tier column already exists: `profiles.plan`.** Values are
    `salesman_lite | salesman_full | dealer_starter | dealer_growth | dealer_pro
    | dealer_group` — not `free|premium|dealer`, so a gate written against
    `plan in ('premium','dealer')` matches nothing and locks everyone out
    including the people paying. `src/utils/planConfig.js` mirrors the
    `plan_config` table; gate on `PLAN_CONFIG[...]`, i.e. paid tiers =
    everything except `salesman_lite`. (Note for anyone reading C4 in CLAUDE.md:
    that item says the collapse target is `selected_plan`. It is not —
    `selected_plan` was DROPPED from the live table, the surviving column is
    `plan`, and `enforce_listing_cap` reads it via `plan_config`. Verified
    against the live DB 2026-09-05.)
  - **Do NOT deploy a standalone `extract-car-listing` edge function that calls
    api.anthropic.com directly.** `supabase/functions/ai-proxy` is already the
    one Anthropic entry point: it verifies the caller's JWT, resolves their
    dealer scope, pins model + `max_tokens` PER FEATURE server-side, and enforces
    the shared 400/day quota (`salesman_ai_quota_ok()`). A second function is a
    second copy of the auth check, the key and the token budget, and CLAUDE.md's
    "AI call capped to fit max_tokens" trap lives there too. This is a new
    `FEATURES` key (e.g. `listing_extract`) plus the plan check, not a new
    function.
  Still open when picked up: which tiers get it (Premium at RM35/month has to
  cover its own Claude cost — same funding question as IDEA-3), whether the
  frontend hides or disables the button for Lite (a disabled button with "upgrade
  to use" is an upsell, a hidden one is not), and the extraction prompt's price
  rule — "188" meaning RM188,000 is a convention in one seller's messages, not a
  universal one, and mis-reading it writes a wrong price onto a public listing.
  Frontend check is UX only; the gate is the server.

- **IDEA-9: Buyer-side features as the traffic engine (2026-09-25)** — owner:
  roughly 10 buyers per seller, the product serves sellers well and buyers
  thinly; what can Drevo give buyers that Carlist/Mudah do not? Shortlist,
  all proven outside SEA:
  1. MOVED to FINDME-1 below (owner said go, 2026-09-25).
  2. Per-listing deal context (CarGurus): asking price vs
     `market_avg_price` (on 33/36 live cars, but only ~7 comparables each,
     so it needs a minimum-sample rule), days listed, price-drop history
     (`previous_price` is 0/36; would need a price-change log from now on).
     Open question: sellers pay, and a "high price" label upsets them.
  3. Reviews only from buyers who actually bought (`customers`, created by
     the won-trigger), which Carlist/Mudah cannot know.
  4. Real running cost per car (Edmunds/KBB cost to own): road tax by engine
     size + fuel. Road tax rates must be checked against JPJ first; no
     insurance or loan-rate estimates (no-invented-numbers rule).
  Already built for buyers: AFFORD-1, price alerts, saved cars, chat,
  compare, loan calculator. Constraint: 36 live cars, so buyer traffic
  lands on thin stock; idea 1 is the one that works while stock is thin.

## FINDME-1 — "Find me" posts: buyers post what they want, sellers answer (decided 2026-09-25)
Owner's design: a signed-in buyer (no guests) opens `/find-me`, fills a short
form (brand, model, years, budget, state, short note) and posts. Each card has
"See details" and "I have it". A non-seller who taps "I have it" is asked to
become a seller; an approved seller gets a chat with the buyer and can send one
of their cars into it as a card. Replaces the "wanted requests" sketch in IDEA-9.
Guardrails (owner agreed): max 5 sellers per post, one chat per seller per post,
10 new post chats per seller per day, only approved + active sellers can reply,
buyer shown as "Buyer in <state>" until THEY reply (PDPA s.8), post pages noindex,
buyer can mark "Found it", posts expire after 30 days, board link hidden until it
has posts. Lead is created on the buyer's first reply (`chat_after_message`),
source `find_me`.
- [x] Step 1 — DB: DONE 2026-09-25, live (migration `find_me_posts`, file
  `supabase/migrations/20260925b_find_me_posts.sql`). Tested as anon, buyer,
  approved salesman and pending dealer in a rolled-back run (10/10 checks).
- [x] Step 2 — buyer UI: DONE 2026-09-25 (staging). `src/pages/FindMePage.jsx`
  (board + `/find-me/:id`, post form, sign-in sheet, Found it / Close post,
  "Your posts" incl. found/expired), `src/utils/findMe.js` (titles + DB error
  text), `src/config/findMeCopy.js` (shared with `api/og.js`: `/find-me`
  indexable explainer, `/find-me/<id>` noindex). Header Browse menu has
  "Find Me a Car" ALWAYS (not gated: the page holds the form, so it is never
  an empty dead end). Sign-in return: `setPostAuthReturn` /
  `consumePostAuthReturn` in `src/lib/buyerAuth.js`, now honoured by /login
  password sign-in and /buyer-signup too (before: OAuth callback only).
  Basic seller "I have it" also shipped so it is testable: message sheet ->
  `find_me_reply` -> `ChatSheet`; non-sellers get a join sheet.
- [x] Step 3a — "Send a car": DONE 2026-09-25 (branch, not yet in prod).
  Car button in the composer (sellers only) -> `CarPickerSheet.jsx` -> card
  bubble in `ChatThread`. Works in every chat, not just Find me. Migration
  `20260925c_chat_send_car.sql`: `chat_can_send_car` (one rule for policy +
  picker, now honours the exclusivity lock and the thread's dealer),
  `chat_sendable_cars` (post-matching cars first), and `chat_after_message`
  fills a blank `leads.car_listing_id` with the sent car so a Find me win
  flips the car to sold.
- [x] Step 3b — inbox labels: DONE 2026-09-25. Seller rows read "Find me:
  <post>" (`chat_post_subjects`, migration `20260925d_chat_post_labels.sql`);
  buyer rows read "Your post: <post>" and link to `/find-me/<id>`
  (`get_my_chat_threads` gained the post columns).
- Photos in chat (Part B): scoped 2026-09-25, owner said NOT now. Scope was:
  seller-only, private `chat-media` bucket, signed URLs, body text "Sent a
  photo", `compressImageFile` (strips GPS), "List this car" nudge after a
  photo in a Find me chat. Do not build until the owner asks.
- Guest sign-in: the in-place upgrade (`updateUser`) was REMOVED from
  BuyerEmailPrompt (buyers were not receiving Supabase auth mail), so a guest
  who signs in to post starts a new account and their guest chats stay behind.
  The sign-in sheet says so. Revisit only if auth mail is fixed.
- Later: fold the showroom price-alert bell (`CarListingPage.jsx:804`) into the
  post form as "also email me when one is listed".
- [ ] FINDME-2 (owner 2026-12-20: "start alert and privacy", plus profile pictures): PR into staging, migration
  `20261221a_find_me_alerts_privacy.sql` WRITTEN NOT APPLIED. Why: the only real post (10 Dec) waited 10 days with no
  reply because nothing told a seller; and the form said only the name reaches a seller while the reply also copies
  phone + email into the seller's Leads. Order on release night: apply the migration, then ship the frontend (see
  `docs/FEATURES.md` FINDME-2). Next on the owner's list (review doc 20 Dec): new-car mode with prefill from model and
  Deals pages, comparable structured offers, a 24h no-reply follow-up.
- [ ] FINDME-3 (owner 2026-12-20: "Build it"): new or used, monthly or total budget, cash or loan, when, trade-in,
  body type on the Find me form; new posts go to the brand's new-car advisors, used posts to sellers with used/recon
  stock. PR on top of FINDME-2, migration `20261221b_find_me_new_used_form.sql` WRITTEN NOT APPLIED (run after
  `20261221a`). Not done: prefilling the form from the model page and Deals "Ask advisors" buttons.

## AFFORD-1 — "Can I afford this?" — BUILT 2026-09-13

Was IDEA-8. Button next to the price on CarDetailPage (both the mobile M2
price row and the desktop sidebar price block — both blocks updated so they
don't drift) opens `src/components/AffordabilityCheck.jsx`, a popup where the
buyer (incl. anon) types net income + existing commitments and gets a DSR-based
read: comfortable / manageable / stretched, plus disposable income left over.

Decisions made when scoping it (owner confirmed both):
- **Fully client-side, nothing persisted.** No new table, no anon-write RLS
  surface — salary/commitments never leave the browser. Revisit only if this
  is ever turned into a sign-up hook ("save your result").
- **Detailed category breakdown was tried and pulled same-day.** The 4-field
  version (car/bike loan, personal loan, credit card, other) felt like asking
  an anon buyer for more personal detail than a quick self-check warrants —
  reverted to one "existing commitments" total. `computeAffordability()` only
  ever takes a final total, so this stayed a UI-only change.
  Same fix also caught: the input `Field` was declared INSIDE
  `AffordabilityCheck`'s function body, so it was a new component identity on
  every render — React remounted the `<input>` on each keystroke, which is
  why typing dropped focus (and the mobile keyboard) after one character.
  `Field` is now hoisted to module scope, taking its styles as a prop.
- **Reuses `calcMonthly` (`src/utils/financing.js`), not a new loan formula.**
  Same number already shown next to the price everywhere else on this page —
  avoids adding a THIRD disagreeing calculator on top of the drift
  AUDIT_DEALER_DASHBOARD.md's L8 already documents between FinancingCalculator
  and the dealer-side inline calc. Cars over `HIGH_VALUE_THRESHOLD` (RM300k)
  get a "talk to the seller" message instead of a number, same as the rest of
  the page.
- **Never renders as approval/rejection.** DSR bands are labelled "a common
  rule of thumb... not a bank decision" in the UI copy itself
  (`affordability.js` DSR_BANDS comment + the disclaimer line in the popup) —
  same AI-trust-boundary rule as everywhere else on the platform.
- Talk-to-seller CTA inside the result reuses the page's existing
  `enquiryClick`/`enquiryLabel` (already passed to `BuyerChat`) rather than a
  new WhatsApp link, so it opens the same contact flow as the rest of the page.

## CHAT-EMAIL — BUILT 2026-08-31 (see CLAUDE.md for the rules)

Shipped on `claude/buyer-notification-emails-n0yv8d`. Backend is LIVE on the
production Supabase project; the frontend is only on the branch.

Live already: `sync_identity_from_auth_user` (auth.users AFTER UPDATE),
`chat_after_message` email de-dup, `email_unsubscribe`, `cron_key_matches`,
`profiles.notify_email_opt_out` / `notify_unsub_token`,
`chat_threads.buyer_email_notified_at`, edge function `notify-chat-unread` v2,
cron jobid 13 (*/30). Existing unread threads were stamped as already-notified
so the first run cannot email anyone about days-old replies.

**BLOCKED ON TWO SUPABASE DASHBOARD SETTINGS — the capture flow cannot work
until these are done:**
1. Auth -> Email Templates -> "Change Email Address": the body must include
   `{{ .Token }}` (the 6-digit code). While it only carries a link, a buyer has
   no code to type — the prompt falls back to the cross-tab listener, which only
   works if they open the link in the same browser.
2. Auth -> Attack Protection -> turn on CAPTCHA (Turnstile). This is the guard
   against guest-account spam; per-user rate limits are defeated by rotating
   anonymous sign-ins, which cost a spammer nothing.

**Still open, deliberately not built:**
- **The collision case has no email channel.** A buyer whose address already has
  an account is declined (no merge, on purpose) and therefore gets no unread
  emails on that thread. The safe way to cover it is a one-time claim token
  minted in the anon session and redeemed after a real sign-in
  (`claim_guest_threads(token)`) — proof of both sides, no takeover surface.
  Only worth building if that case turns out to be common.
- **Per-dealer volume caps on threads/messages** in the shape of the existing
  40-chat-leads/hour guard. Per-uid caps do not hold against account rotation.
- **ACT-VERIFY-CHAT-EMAIL.** The send path is verified end to end for auth and
  query (cron key 200, wrong key 401, `{"sent":0}` with the backlog suppressed)
  but no email has actually been delivered yet — nothing qualified. Reply to a
  buyer thread, wait 30 min, confirm the email arrives and the unsubscribe link
  works.
- Never run `npm run build` expecting it to pass in a web session: this sandbox
  cannot `npm install` (the proxy blocks `cdn.sheetjs.com`, an `xlsx`
  dependency). Staging is the first real build.

## ⚠️ USER ACTION REQUIRED — remind every session until done

- [ ] **ACT-META-VERIFY — start Meta Business verification (owner, added 2026-09-26).**
  Blocks the WhatsApp inbox (WA-2). Full checklist under WA-1 in Dev tasks. Short
  version: (1) tell the agent whether the business is Sdn Bhd or an enterprise;
  (2) SSM doc with the legal name typed into Meta EXACTLY as printed; (3) utility
  bill or business bank statement in that name, under 3 months old; (4) an
  @old-domain email + verify the domain in Meta Business Settings; (5) 2FA on
  the Meta account. Agent side before App Review: update `/privacy` to name the
  company and cover WhatsApp messages, and build a thin WA-2 prototype for the
  screencast.

> **ACT-VERIFY-PUSH DONE — owner confirmed on a real phone, 2026-09-07.**
> Notifications arrive immediately. `send-push` v18 (urgency `high`, TTL capped
> at 24h) is what fixed it; the server side was never slow (measured 193ms).
> If delivery ever looks slow again, the suspects in order are the device
> (Android battery optimisation on the installed PWA, or permission granted but
> the app restricted in the background), then the per-endpoint status now
> logged by v18 in the Supabase function logs — not the sender.

> **ACT-DEPENDABOT DONE — all 5 alerts cleared 2026-08-30.** `npm audit` now reports
> 0 vulnerabilities. Two bumps in `package.json`: `pdfjs-dist` ^5.7.284 -> ^6.3.289
> (the only production-reachable one — arbitrary JS execution from a malicious PDF,
> GHSA-hq66-cqwq-w95j, live at `src/pages/ImportStockPage.jsx:4` where dealers upload
> supplier PDFs) and `vite` ^5.4.21 -> ^7.3.6 (clears the other 4: two vite path
> traversals, a Windows NTLM leak, and the transitive esbuild dev-server advisory —
> all dev-server only, none shipped to production).
> **Vite 7, not 8, on purpose.** `@vitejs/plugin-react@5.1.4` peer-supports vite only
> up to `^7.0.0`, and vite 8 drops its `esbuild` dependency for rolldown. Vite 7 clears
> every advisory (they all cap at `<=6.4.2`) with no plugin majors. `.nvmrc` is 20.19.1
> which satisfies vite 7's `^20.19.0` engine, so no Node bump was needed.
> The `cdn.sheetjs.com` 403 is a hard org egress policy denial, still unfixable from a
> web session — but it turned out NOT to block this work: `npm audit` talks only to the
> registry, and `npm install --package-lock-only` reuses the existing `xlsx` lock entry
> instead of refetching the tarball. That is the workaround for any future dep bump here.
> To actually build/test, `xlsx` was pointed at a throwaway local stub for the install
> only; `package.json` and the lock's `xlsx` entry were restored byte-identical before
> committing (verified — the lock diff does not touch xlsx).
> Verified: production build clean, eslint clean, 21 perf + 10 tour tests pass, and a
> runtime smoke test confirmed pdf.js v6 still honours every API `ImportStockPage` uses
> (getDocument/numPages/getPage/getTextContent/getAnnotations, `transform` row
> reconstruction and Drive link-annotation extraction).
> NOT verified from here: the import-stock flow in a real browser. Worth one manual pass
> with a real dealer PDF and an xlsx before trusting it, since the xlsx half of that page
> could not be exercised at all with the stub in place.

- [ ] **DEP-1 — mostly cleared 2026-10-09: 19 -> 11, 0 critical left.**
  `npm audit fix --package-lock-only` (no xlsx download needed for that step) bumped
  shell-quote/concurrently, proxy-addr, dompurify (the one that runs in the browser,
  DashboardPage), sharp, source-map-js, brace-expansion, fast-uri. Lint, build and
  `npm test` pass. LEFT, all build-time only, none ships to users: the Tailwind 3
  watcher chain (braces/micromatch/chokidar/fast-glob/postcss-*) — only Tailwind 4
  clears it, a real migration, not a bump; and `@capacitor/cli` (xcode/uuid) — needs
  Capacitor 9, do it alongside the next native-build session.
  Original entry: the "0 vulnerabilities" above is STALE — it is 8 again (checked
  2026-09-11). Not a regression in our code; these are new advisories
  published against dependencies we already had. GitHub's Dependabot counts 9 on
  the default branch (it counts differently from npm).
  **None is production-reachable, which is why this is a scheduled bump and not
  a drop-everything:** `express`/`body-parser`/`qs` are only used by
  `server/index.js`, and `.vercelignore` excludes `server` AND `tools` from the
  deployment; `sharp` is a devDependency; `js-yaml`,
  `postcss-selector-parser`, `fast-uri` and `fflate` are build/dev transitives.
  Production is a static Vercel build plus `api/` functions, and none of these
  ship into it.
  3 high (`fast-uri` SSRF/host-confusion, `js-yaml` CPU, `sharp` libheif),
  4 moderate, 1 low. `npm audit fix` claims to clear all of them, so this is
  likely one short session — but run the full build + tests after, because that
  is what the last bump caught.
  **Read ACT-DEPENDABOT above before starting: `npm install` cannot complete in
  a web session** — `xlsx` is pinned to `cdn.sheetjs.com` and org egress 403s
  it. Point `xlsx` at a throwaway local stub for the install only and restore
  `package.json` + `package-lock.json` byte-identical before committing (verify
  with `git diff` showing zero changes to both). Confirmed still true and still
  the workaround, 2026-09-11.

- **ACT-1: Enable TOTP in Supabase dashboard — PARKED, owner reconfirmed 2026-09-07 ("keep it until Pro comes, we have no way to do it now"). Do not nag.** — 2FA (SEC-1) will not work end-to-end until the TOTP factor type is enabled: Supabase → Authentication → Settings → Multi-Factor → enable **TOTP**. Until then, the "Enable 2FA" button in Settings will error on enroll. Owner is deferring this until revenue/Supabase Pro (treats it as a paid feature — note: standard app-based TOTP MFA is typically free on Supabase; the paid MFA add-on is Phone/SMS, which we are avoiding anyway — worth re-checking billing before permanently shelving). Interim idea from owner: keep Gmail/Google link verification and add an email verification code as a lightweight second factor. NOTE (2026-08-05): TOTP is NOT deprecated — Bank Negara's RMiT (28 Nov 2025) bans **SMS OTP** as a standalone factor, not TOTP. TOTP (authenticator-app codes, RFC 6238) is offline/device-local and is one of the regulator's recommended interception-resistant replacements, so it stays the correct choice here. Do NOT enable Supabase's Phone/SMS OTP factor. Passkeys (FIDO2/WebAuthn) are the gold standard but are not a native Supabase MFA factor yet.
> **ACT-13 DONE — verified end to end 2026-08-29.** Anonymous sign-ins are on and guest
> chat works for the first time. It had been recorded as done on 2026-08-24 but the
> dashboard toggle was never SAVED, so `signInAnonymously()` was refused and every guest
> got the "Chat isn't available right now" screen — 0 anonymous users out of 23 across
> five days, and nobody noticed because the chat had never been exercised by a human.
> Proof it is fixed, read from the live database after the toggle was saved: 1 anonymous
> user, 1 anonymous thread ("Guest 8C37"), and the buyer's first message produced a real
> pipeline lead (`lead_source='chat'`, car linked, rep attributed).
> The safety guard is verified and must stay: `handle_new_user()` forces `role='buyer'`
> on any anonymous session, so a guest can never be created as a dealer.
> Lesson worth keeping: a config toggle recorded as done is not done until something in
> the data proves it fired.

- **ACT-2: Decide on full 2FA enforcement (SEC-1b)** — Client-side 2FA only challenges the password login path. Google OAuth and magic-link logins are NOT challenged. True enforcement across all auth methods needs RLS policies keyed on `aal2` so the database rejects aal1 sessions. Confirm if/when you want this hardening built.

> **ACT-4 DONE — owner confirmed 2026-09-07.** `VITE_GOOGLE_CLIENT_ID` is set and
> Google One Tap is live for marketplace visitors.
> **This makes BUY-D live, and BUY-D said to fix it BEFORE enabling ACT-4.**
> `GoogleOneTap.jsx:122` calls `ensureBuyerProfile` with no consent argument,
> because the popup is Google-rendered and our PDPA tick box cannot go inside
> it. So every One Tap signup now creates a buyer with no recorded consent.
> Live count at the time of writing: 14 buyer profiles, **1 with consent
> recorded and 13 without** — most of those 13 are anonymous guest-chat users
> (expected, they were never asked) and 6 predate the consent gate (BUY-E), so
> this is not proof One Tap caused any of them. It is proof the column is
> mostly empty and that the one signup path that cannot ask is now switched on.
> Fix is in BUY-D: a one-time consent step on a One Tap account's first
> landing, or suppress One Tap until the marketplace consent line is
> acknowledged. Promoted out of the nag list into real work — see BUY-D.

- **ACT-6: Enable Leaked Password Protection — PARKED, owner reconfirmed 2026-09-07 (same answer as ACT-1: waiting on Pro). Do not nag.** — Supabase → Authentication →
  Settings → Password → turn on **"Check against HaveIBeenPwned"**. Until then,
  signups/resets accept known-breached passwords. One toggle, no code. NOT DOABLE on the
  free tier — the HIBP check is a Pro-plan feature. DEFERRED until revenue starts and
  Supabase Pro is acquired; do not keep surfacing it as an actionable toggle until then.
  (Flagged by the onboarding security audit, 2026-07-20; marked blocked 2026-08-05.)

- **ACT-7 (optional): Migrate auth to PKCE flow** — the Supabase client currently
  uses the implicit flow (tokens land in the URL hash, which can leak via history/
  referrer). PKCE is best practice but switching `flowType` changes how the
  email-confirm and password-reset links are parsed (AuthConfirmPage/token_hash,
  ResetPasswordPage/`type=recovery`), so it needs its own tested pass — do NOT
  flip it blindly. Deferred from the audit to avoid regressing reset/confirm.

- **ACT-9 (dev-only): vite 5 -> 8 major upgrade** — vite `5.4.21` + its esbuild
  carry HIGH/MODERATE **dev-server** advisories (path traversal, dev-server CORS,
  Windows fs.deny bypass). Production is a static Vercel build, so it is NOT
  affected — the risk is only a developer running `npm run dev`. The fix is the
  breaking vite@8 major; do it as its own tested upgrade, not folded into a
  security push. (Audit follow-up, 2026-07-20.)

- **ACT-10: Add CAPTCHA (Cloudflare Turnstile) to public write forms** — F5 of the
  marketplace security review. The DB-side flood caps are in (create_lead_from_whatsapp
  per-dealer cap, car_hunts/leads/error_logs rate limits), but DB throttles keyed on a
  client-supplied identifier are bypassable — the real proof-of-human control is a
  CAPTCHA. Steps: (1) Cloudflare → Turnstile → create a widget, get the site key +
  secret; (2) Vercel env `VITE_TURNSTILE_SITE_KEY=<site key>`; (3) Supabase edge secret
  `TURNSTILE_SECRET=<secret>`; (4) render the Turnstile widget in ContactGate + the
  car-hunt/enquiry forms and pass the token to a small verify step (edge function or
  inline verify against siteverify) before create_lead_from_whatsapp / hunt insert.
  Until done, public lead/hunt writes rely on DB rate limits alone. (Audit F5, 2026-08-03.)
  STATUS 2026-09-07: steps (1), (2) and (4) are done — widget live on ContactGate
  + the enquiry modal, verified in `api/enquiry.js` / `api/whatsapp-lead.js`.
  Step (3) was NEVER done: `TURNSTILE_SECRET` is absent from Vercel, so the
  verify fails open and none of it enforces. See AUTH-7. Auth entry points are
  covered separately by AUTH-6.

- ~~ACT-12: three values to set before push notifications can deliver~~ — **RESOLVED,
  verified live 2026-08-24.** Re-checked against the code per this file's own lesson
  (below) before re-nagging, instead of trusting the 2026-08-16 note. All three are done:
  1. VAPID_PRIVATE_KEY is valid — probed `send-push` directly (`net.http_post` from SQL) with
     no secret: got a clean `401 unauthorized`, not `vapid_misconfigured`. The function boots.
  2. PUSH_SHARED_SECRET matches Vault — same probe WITH `x-push-secret: get_push_secret()`:
     `200 {"sent":0}` (0 because the probe used a fake user id, not because it rejected).
  3. VITE_VAPID_PUBLIC_KEY is set on Vercel — inferred, not checked in the Vercel dashboard
     directly (no access from here): a real buyer subscription row exists dated today, and
     the frontend gates `subscribe()` on this env var being non-empty, so a subscription
     existing at all means it's set. `cron.job` id 7 (`appointment-reminder`, every 5 min)
     shows a REAL delivery today: `{"sent":1,"failed":0}` at 10:57 UTC. Push works end to end.
  If push ever looks dead again, verify like this before re-opening ACT-12 — don't take a
  stale TODO note's word for it.

> Reminder protocol: while ACT-2, ACT-9 or ACT-10 remain here, surface them at session start and whenever security/auth/import/dependency work is touched. (ACT-3, ACT-5 and NEW-8 completed 2026-08-05. **ACT-8 was found ALREADY COMPLETE and removed 2026-08-15** — `package.json` AND `package-lock.json` both resolve `xlsx` to `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, and `vercel.json` CSP already whitelists `cdn.sheetjs.com` in connect-src; it had been sitting in this list as a blocked user-action for weeks after the fact. **ACT-12 verified RESOLVED 2026-08-24** — see entry above; drop from this nag list. ACT-1 and ACT-6 are deferred until revenue/Supabase Pro — do not nag until then; owner reconfirmed both 2026-09-07. **ACT-4 and ACT-VERIFY-PUSH confirmed DONE 2026-09-07** — both dropped from this list; ACT-4 leaves BUY-D live, which is now real work rather than a warning.) LESSON: verify an ACT item against the code before re-surfacing it — a stale nag costs a session's attention every time.

## Dev tasks

---

### NEWS-1 — news posts from the console (owner, 2026-12-27)
Built on staging: Console > Work > News + `supabase/functions/zernio-news` + `_shared/newsRules.js` (`npm run test:news`).
- [ ] Owner's word: deploy `zernio-news` (new function, superadmin only; nothing posts without a press).
- [ ] Owner: check which of Facebook / Instagram / Threads show as connected on the News screen.
- [ ] Release the screen to drevo.my on the owner's word.

### MARKETING-1 — Drevo's own Threads, through Zernio (owner, 2026-12-05) — SUPERSEDES THREADS-1's Meta-app setup
STATE at end of 2026-12-05 session (read this first):
- Threads account `drevo.my` is connected in the owner's Zernio workspace (Default profile). Facebook Page `Drevo.my` DROPPED OUT of Zernio the same day
  (cause unknown); car posts to Facebook fail until reconnected (owner: skip for now). TikTok is still connected. A card is on file (3rd account = about US$6/mo).
- `zernio-marketing` edge function is DEPLOYED (v1, verify_jwt, superadmin only, owner said "do now" at 09:27 MYT, nobody live). Rules: `supabase/functions/_shared/marketingRules.js`,
  test `npm run test:marketing`. The deployed copy of the rules file has its comments stripped; logic is identical.
- 21 week-1 drafts (Sun 6 - Sat 12 Dec, 08:15 / 12:45 / 20:45 MYT, advisors + recon lanes alternate) sit as Zernio DRAFTS tagged `mk` (+ `mk-advisors` / `mk-recon`), planned
  time in each post's `metadata.at` (Zernio shows a draft's date as "created now"; always read `metadata.at`). Review page: https://claude.ai/artifact/9zTuoZSVWXoz7xiEniBp2c
  (private to the owner). The owner asked to see them and approved ONE test post only.
- POSTED: #1 https://www.threads.com/@drevo.my/post/DgjHi-9jTO_ and #3 https://www.threads.com/@drevo.my/post/DgjSn7SCg8H (2026-12-05). The other 19 week-1 drafts were
  SCHEDULED on the owner's "make a schedule and auto post every day" (2026-12-05): Sun 6 - Sat 12 Dec at 09:15 / 12:45 / 21:00 MYT (research: Buffer 2.5M posts, weekday
  mornings 9-11 strongest; 21:00 kept for sellers after showroom hours). Sessions reach Zernio directly: env `ZERNIO_API_KEY` (a separate key, strip `< >`), zernio.com allowed.
  Scheduled tasks: one-off check of the first link comment (Sun 6 Dec 13:20 MYT) + every Friday 09:41 MYT: draft next week, owner approves, then schedule.
- The function could NOT be called from a session (needs the owner's console login), so `draft` / `approve` through it are UNTESTED. The drafts were made straight in Zernio with the same
  rules; `approve` = `PUT /posts/{id}` with `{isDraft:false, scheduledFor}`, publish now = `{isDraft:false, publishNow:true}` (worked for #1).
- Not yet tested: the first-comment link (`platformSpecificData.firstComment`) - draft #2 / #8 carry one; try one when the owner agrees.
Next, in order:
- [ ] Ask the owner: approve the other 20 drafts (all, or edits first)? Then schedule at their `metadata.at`. Ramp: 3/day week 1, 5 week 2, 7 week 3, 10 from week 4 (only if replies + profile visits grow).
- [ ] Draft week 2 (5 a day) from what worked; read Zernio analytics (`/v1/analytics`) per post first. Keep the two lanes; posts in Malay with English where sellers use it; no emojis.
- [ ] Console Work > Marketing tab (`src/components/platform/MarketingQueueTab.jsx`, nav entry in `AdminPage.jsx` next to Social): list / edit / approve / cancel / takedown through `zernio-marketing`,
  results per lane (replies, visits with `src=threads&c=`). Mock-data screenshots (phone + desktop) before it counts as done.
- [ ] Redeploy `zernio-post` (repo fix: `listMine` reads Facebook + TikTok separately, so Threads posts never fill its 100-post page; matters at ~100 Threads posts, about 5 weeks).
  Run `get_edge_function` first: the live `_shared/postCaption.js` is the OLD short version, the repo's is newer; deploy both together after a diff.
- [ ] Owner: reconnect the Facebook Page in Zernio when ready (costs one more account).
- [ ] Owner: add one line to CLAUDE.md that marketing posts are a separate path from the "never auto-post cars" rule (SOCIAL-1). Not done: owner call.
- [ ] Retire `tools/threads/` (direct Meta API + public queue.json) once the Zernio path is proven; update THREADS-1 below.
Rules that bite: never the old name; no phone number; no "verified / inspected / official / guaranteed"; no competitor names; no "was RM49"; no loan-approval promise; no link in a post body
(first comment only, `/for-salesmen` or `/plans`, `?src=threads&c=<lane>`); no invented stats, no fake personas or testimonials; no team-size claims. Never post through a browser.
Owner replies to comments himself; Claude can draft replies. AI drafts, a HUMAN approves, every week.

### THREADS-1 — Threads auto-posting: AI drafts, owner approves, posts on schedule (started 2026-10-31)

Runbook: `tools/threads/README.md`. Script: `tools/threads/threads.mjs` (official
Threads API, dry run unless `--live`). Queue: `tools/threads/queue.json`.

- [x] Posting script + queue + rules test (`npm run test:threads`).
- [ ] **Owner: which account** (personal or a Drevo brand account).
- [ ] **Owner: one-time Meta setup** (README "One-time setup"), token saved as an
  environment secret. Blocks everything below.
- [ ] Run `threads.mjs whoami` to prove the token, then post ONE approved test post.
- [ ] Voice: read the owner's last ~14 days of posts (needs `threads_basic`), write the
  pillars (topics) and a short voice guide into the README.
- [ ] First weekly batch of 5-7 drafts for the owner to approve.
- [ ] Scheduled tasks: publish due posts (a few times a day) + weekly insights + draft.
  Publishing writes `queue.json` back, so the task must commit and push it.
- [ ] Decide if drafts should leave the public repo (README "Gotcha").

### SESSION 2026-09-26 — WhatsApp into the CRM + owner prospecting CRM (scoped, nothing built)

Framing correction: Premium + dealer dash already HAVE a CRM (pipeline, This
Week, nudges, OutreachHub, Customers, Handover). The gap is that WhatsApp —
where the deal actually happens — is invisible to it: a `wa.me` tap leaves the
app and nothing comes back. Fix that, don't build a second CRM.

- [ ] **WA-0 — Tap tracking (no Meta needed, ship first).** Every `wa.me` tap
  from a lead surface stamps `leads.last_contacted_at` + a `lead_activities` row;
  on return to the tab, one-tap "Did they reply? Yes / Not yet". Feeds This Week
  and the Performance tab reply-speed metric, which is garbage today (see the
  69,275-min "reply" note above). Search every `wa.me` in Premium/Lite/
  Salesmanpanel/LeadDrawer and route through ONE helper.
- [ ] **WA-1 — Owner action: become a Meta Tech Provider.** Weeks, not code. Blocks WA-2.
  Owner needs: (1) SSM doc whose legal name matches EXACTLY what is typed into
  Meta (Sdn Bhd: e-cert/Notice of Registration + SSM company profile for the
  address; enterprise: Form D/E, not expired); (2) proof of address/phone in
  the business name <3 months old (utility bill or business bank statement);
  (3) a business email on the old domain domain + domain verified in Business
  Settings (fastest path); (4) 2FA on the Meta account; (5) Meta app with the
  WhatsApp product; (6) App Review for `whatsapp_business_messaging` +
  `whatsapp_business_management` with a screencast of a working prototype, so
  a thin WA-2 prototype must exist first; (7) privacy policy URL — `/privacy`
  exists (`src/pages/PrivacyPage.jsx`) but names no company and says nothing
  about WhatsApp messages: update before submitting (same URL serves the store
  listings). New builds must use Embedded Signup v4.
- [ ] **WA-2 — WhatsApp Coexistence inbox.** Seller connects their existing
  WhatsApp BUSINESS app number via Embedded Signup (Malaysia supported, ~15 min,
  keeps using the phone app; history syncs). Webhook -> edge function ->
  `wa_messages` (body + `body_ai` redacted, same rule as chat) matched to a lead
  by `normalize_my_phone`; new number = new lead via `resolve_lead_salesman`.
  Shows in the existing SellerInbox, not a new screen. Replies from ShiftOS only
  inside the 24h window; AI drafts, human sends (Meta also bans general-purpose
  AI bots). Personal-WhatsApp users must move to the free Business app first.
  Cost: inbound + 24h replies free (from 2026-10-01 free up to 1,000/number/mo);
  marketing templates ~RM0.35 each — we never need to send those. Supersedes the
  "never worth it for a solo agent" verdict in RAPTOR notes (pre-coexistence).
- [ ] **WA-3 — Reply-based scoring** (IDEA-2 item 2) once WA-2 has data.

- [x] **OPS-CRM-1 DONE 2026-09-26 (branch, not yet on staging/prod).** Platform
  console > People > Prospects (`src/components/platform/ProspectsTab.jsx`),
  tables `platform_prospects` + `platform_prospect_activity` (migration
  `20260926c`, applied live). DB triggers own: phone normalize + unique, waitlist
  -> prospect, signup with matching phone -> linked + `signed_up`, contact on a
  do-not-contact prospect refused. Probed as anon / salesman / superadmin.
  Follow-up: a "Follow up today" count on console Home.

---

### SESSION 2026-09-23 — Dealer dashboard + storefront sweep, AI agent scope, CSI tab (scoped, nothing built)

Found by querying the live DB, not by reading code — every count below is real.

#### Bugs — FIXED 2026-09-24 (staging), one open decision
- [ ] **SWEEP-1 follow-up (OWNER DECISION): the 12 won deals whose car is back on
  sale.** The guard stops NEW cases; these 12 existing rows are untouched because
  each one needs a call: was the sale real (put the car back to sold) or a test
  click / fallen-through deal (undo the sale)? List them with
  `select l.id, c.brand, c.model, c.status from leads l join car_listings c on
  c.id=l.car_listing_id where l.stage='won' and c.status<>'sold'`.
- Also seen, not fixed: one car (`67b534ce…`) carries 3 won leads, last touched
  June, before the sibling-lost fix (H8). Resolve with the 12 above.
- Shipped: SWEEP-1 guard + Undo sale (`20260924a`, `src/utils/undoSale.js`),
  SWEEP-2 Overview stages, SWEEP-3 mark-sold asks closer/price/commission,
  SWEEP-4 No-show buttons + `ask_viewing_outcomes()` cron, SWEEP-5 hero duplicate
  enquiry removed, SWEEP-6 backfill (`20260924c`). The 18 sold cars already at
  RM0 commission still need the dealer to enter it (edit car -> commission).

#### Dashboard communication sweep 2026-09-24 — fixed (staging + live DB), 2 open
- [ ] **OWNER ACTION: every AI feature is down — `ANTHROPIC_API_KEY` edge secret.**
  `ai-proxy` answered 4 of 4 calls on 2026-09-23 with a 500 and has never written
  a row to `ai_request_log`. The only 500 path that logs nothing is the missing-key
  check (`supabase/functions/ai-proxy/index.ts:124`), and it runs before usage is
  recorded — which matches the empty log. Set the secret in Supabase -> Edge
  Functions -> Secrets, then try AI Manager once. `sales_manager`/`crm_assist`
  still pin the deprecated `claude-sonnet-4-20250514` (AGENT work retires it).
- [ ] 1 deleted account due for purge can go through tonight (02:30 UTC) now that
  `sync_delete_stock_on_listing_delete` is definer (`20260924e`); check
  `purge-deleted-accounts` logs tomorrow for "Database error deleting user".
- Shipped: Team tab sold/commission (`price` column that doesn't exist), salesman
  handover-overdue alerts (`salesman_notifications.dealer_id` doesn't exist) +
  one roll-up per person per day (`expiry-reminders` v13), account purge, enquiry
  bell link (`enquiries` tab gone -> `crm`, + legacy tab aliases), recon jobs for
  managers (`20260924f`), viewing-outcome bell link (`20260924g`), sale price/date
  kept through the stock<->listing sync (`20260924d`).

#### AI-AGENT — scope (owner decision 2026-09-23: the AI MAY reply to buyers)
This REPLACES the "AI drafts, a human sends" rule in CLAUDE.md for the chat
channel only. Rewrite that CLAUDE.md section in the same PR that ships AGENT-1.
- **Where it plugs in:** `BuyerChat` / `chat_threads`. Dealer storefronts and the
  marketplace render the SAME `CarDetailPage` + `BuyerChat`, so one integration
  covers every dealer site with no per-site work.
- **AGENT-1 — AI replies in chat.** Server-side (edge function), tools that read the
  DB: get listing, availability, free viewing slots, book viewing (creates the
  appointment + lead through the existing trigger), capture name/phone, hand off.
  Per-dealer toggle: off / after hours / always. Buyer is told it is an assistant.
  A human reply takes the thread over for good.
- **AGENT-2 — lead extraction.** After each AI turn, a structured-output call fills
  the lead: budget stated, cash/loan, trade-in yes/no, timeframe, preferred viewing
  time, objections. Stored as lead fields + one activity note. This is how chat
  becomes pipeline data instead of a transcript nobody reads.
- **AGENT-3 — dealer inbox.** The dealer dashboard has no chat inbox (only
  `ChatSheet` from a lead). Add one so the dealer can watch what the AI said.
- **AGENT-4 — weekly insight digest (AI Manager tab + one push).** Nightly batch
  over extracted lead data + `analytics_events`: demand the dealer does not stock
  ("5 buyers asked for a Vios under RM50k, you have none" — ties to Market
  Demand), top objections, reply speed, why deals were lost, CSI themes. Every
  line quotes a real count and has a minimum sample, like the Performance tab.
- **AI must NOT:** state any discount, instalment, loan approval, trade-in value,
  deposit or number it cannot read from the DB; negotiate; answer complaints or
  CSI detractors (human only); write money fields (P&L, commission, price) — it
  may suggest, never save; see raw `body` (reads `chat_messages_ai` only) or IC
  numbers; message a buyer outside a conversation the buyer started.
- **Model:** decide Haiku 4.5 vs Sonnet 5 after testing on real threads. Also
  retire `claude-sonnet-4-20250514` (deprecated) in `ai-proxy/index.ts:20-21`
  and `chat-assist/index.ts:23` — raise their max_tokens (Sonnet 5 counts ~30% more).
- **WhatsApp** is a later step: needs a Meta-approved business number per dealer;
  verify Meta's current AI-reply rules before starting.

#### CSI-1 — Customer Satisfaction tab (dealer dashboard, Operations group)
- **Trigger:** the handover step `handover` ticked done -> a DB trigger creates a
  `csi_surveys` row (dealer_id, customer_id, lead_id, salesman_id, token, sent_at,
  answered_at, answers). A 2nd touch at +30 days ("how is the car?") catches
  post-purchase defects, the main used-car complaint.
- **Send:** the salesman gets a ready WhatsApp message with the survey link and
  presses send (buyer-facing, outside a chat the buyer started -> human sends).
  Email when `customers.email` exists.
- **Survey page** `/survey/:token`, 5 questions, no login: recommend 0-10, the
  salesman 1-5, car matched the listing (yes/partly/no), paperwork speed 1-5, free
  text. Read/write ONLY through a SECURITY DEFINER function taking the token as an
  argument (share-token rules in CLAUDE.md); never return the token as a column.
- **"Post as a review?"** opt-in writes a `reviews` row with `verified_purchase =
  true` — the column exists and nothing can set it honestly today. Real sales
  become the marketplace's only verified reviews.
- **Tab:** score trend, per salesman, per question, response rate, comments.
  Hide averages under 5 answers. A score <= 6 fires a `dealer_notifications` row
  (= a push) so the owner calls within a day.
- Volume today: 26 customers, 2 handovers marked done — CSI also depends on
  handovers actually being ticked, so surface "unticked handovers" in the tab.

---

### SESSION 2026-09-05 — CarDetailPage competitor audit (Mudah + Carlist), scoped

A competitor teardown of Mudah and Carlist was run against `CarDetailPage.jsx`
and produced six "priorities". Four of them are ALREADY BUILT, one reverses a
documented rule, and the colour half of it targets the wrong theme. Recorded
here so nobody re-runs the audit and re-opens the settled items.

**Already built — do NOT rebuild:**
- 1-big + 2x2 gallery with a "show all" overlay: `CarDetailPage.jsx:2211`
  (desktop 3-cell grid, primary spans both rows), thumbnail strip `:2337`,
  mobile swipeable panel `:2464`. Photo-count badge already on cards
  (`ShowroomCard.jsx:289`, `CarCard.jsx:481`).
- 6-8 spec icon grid with the long list hidden: `:2636` (mobile), `:3281`
  ("Quick stats grid — 8 cells"), tabs at `:3379`.
- 3-field cards on the similar/more-from-seller strips: `SellerStrip:900` is
  image + name + price at 152px, exactly what the audit recommends. The dense
  10-field card is the SEARCH card (`ShowroomCard.jsx`) and is correct there —
  the split by context is already right, do not flatten one into the other.
- Trust signals: `ReconTrust:270`, `WarrantyBanner:245`, `PriceIncludes:393`,
  `PuspakomDates:352`, `SellerRating:497`, plus `docs_verified` / `geran_status`
  / `condition_declared_at` / `auction_grade` in the public select `:1237`.

**Rejected — reverses RAPTOR-6:** a sticky bar with its own green WhatsApp
button. The car card is exactly two buttons (red "Book a Viewing" + neutral
"Contact") and every channel lives inside the `BuyerChat` sheet — see the
comment at `CarDetailPage.jsx:2676` and the rule in CLAUDE.md.
`StickyWhatsAppButton.jsx` exists and is deliberately NOT on this page (only
`CarListingPage.jsx:947`, `HomePage.jsx:1964`, `CalculatorPage.jsx:104`).
Making the EXISTING two-button card sticky on scroll breaks no rule and is
folded into CDP-3.

**Wrong theme:** the audit prescribes cream `#EDE4D3` on `#080C14`.
CarDetailPage on the old domain is LIGHT — `th` at `:933-946` is `pageBg #F6F7F9`,
`card #ffffff`, `text #0F172A`. The dark tokens apply only on dealer
subdomains. Its two real rules (green stays functional, red stays scarce) are
already how the code works (`#25D366` at `ShowroomCard.jsx:388`).

- [ ] **CDP-1 — package the trust signals into one named badge + a report.**
  The only item with real upside. Drevo already carries MORE signal than
  Carlist Qualified; what it lacks is Carlist's packaging — one badge a buyer
  recognises, backed by an inspection checklist and a downloadable report.
  Today the signals are scattered across five components and read as a sticker
  sheet rather than one claim. Name it **Drevo Verified** — Drevo is the
  marketplace, ShiftOS is the dealer product; the audit mixed the two up.
  Touches the DB (a report artifact needs somewhere to live), so it is its own
  session. Respect the anti-slop rule: one badge, not a sixth accent colour.

- [ ] **CDP-2 — decide the price hierarchy before building anything.**
  Carlist leads with monthly ("As Low As RM 778/mo") and shows total smaller
  underneath, with a Monthly/Total toggle on both search and detail. Drevo
  already renders the monthly figure, deliberately SECONDARY: `:2586` and
  `:4030` in `th.textMuted`, `ShowroomCard.jsx:377` on cards, and Sambung Bayar
  cars already lead with monthly (`SambungPriceBlock:201`). So this is not
  "add monthly" — it is inverting the hierarchy, and it is a product decision,
  not a design borrow.
  RECOMMENDATION ON RECORD (owner to overrule if they want): keep total
  primary, strengthen the monthly line typographically, no toggle. `calcMonthly`
  (`src/utils/financing.js`) derives that number from an assumed rate and
  tenure. Carlist can lead with a guessed instalment because it is lead-gen
  classifieds; Drevo's whole position is verified/inspected, and a headline
  number nobody can stand behind is the one thing that undercuts it — same
  logic as the no-invented-numbers rule in CLAUDE.md.

- [ ] **CDP-3 — price overlaid on the hero image + sticky mobile CTA card.**
  The one genuinely new layout idea in the audit: Carlist puts the price
  bottom-left ON the hero photo, the most-looked-at pixel. Small change at the
  gallery in `CarDetailPage.jsx:2211` / `:2464`. Bundle with making the
  existing M4 CTA card (`:2666`) sticky on mobile scroll — same two buttons,
  no new CTA. Verify at 375px.

- [ ] **CDP-4 — token drift: CarDetailPage light `pageBg` is `#F6F7F9`,
  DESIGN.md says `#F7F6F2`.** `CarDetailPage.jsx:934` against DESIGN.md's
  Color section. The audit surfaced this by accident. Cheap fix, but check the
  rest of the `th` block against DESIGN.md in the same pass rather than fixing
  one value — `card2`, `text`, `textSec`, `border` all look locally invented
  too (`#EEF1F5` / `#0F172A` / `#475569` vs DESIGN.md's `#F0EEE8` / `#111827`
  / `#4b5563`). Decide which file is the source of truth and make the other
  match; do not leave two palettes.

**Sequencing:** four separate sessions — one concern each, per the prompt
discipline rule. CDP-2 is a decision before it is a build. Nothing here should
start while the hero branch below is still unbuilt and unmerged.

---

### SESSION 2026-08-31 — pre-launch security sweep (Salesman Lite + marketplace)

Six fixes shipped this session (see commit "Security sweep: close the paid-tier
bypass..."). Every finding was proven live against the production database as
the role that would exploit it, probe rolled back. What is LEFT:

- [ ] **SWEEP-1 — the public page still names the seller's paperwork; decide if
  that is the line you want.** The scans are no longer published (the view hands
  out `document_types`, not URLs), so a buyer sees "Geran / Registration Card
  ✓ Available" and a line telling them to ask the seller. Two things worth a
  decision before real traffic.
  PARTLY ADDRESSED 2026-09-03 (owner's call): `plate_number` and the unused
  `vin` column were dropped from CarDetailPage's select, so neither ships in the
  page payload any more — both were fetched and never rendered. The remaining
  identifier, `vin_number`, is deliberately still shown, but relabelled from
  "VIN / Chassis" to "Chassis No." because that is what Malaysian sellers
  actually record there (a geran carries a chassis number, not a 17-character
  VIN). Note the columns are still ON the view — this only stops the car page
  requesting them.
  STILL OPEN: whether to publish the chassis number to everyone at all, and the
  fact that there is now no way for a serious buyer to see the geran. If you
  want a middle ground, the shape is "reveal to a buyer who has started a chat
  thread", not "publish to everyone".

- [x] **SWEEP-2 — DONE 2026-09-04.** `public_car_listings` recreated without
  `car_documents` and `included_services_cost`, and — since a DROP + CREATE of
  the one anon-facing view is the expensive half and this file already says not
  to pay it twice — without `plate_number` and `vin` as well. All four had ZERO
  consumers: checked every `.from('public_car_listings')` call in `src/`, every
  `api/` handler, every edge function, `pg_depend` for dependent views, and
  `pg_proc` for functions returning its row type. Migration
  `20260904c_sweep2_trim_public_car_listings.sql`.
  `plate_number` and `vin` are the leftovers SWEEP-1 noted were "still ON the
  view" — the registration plate and a dead duplicate of `vin_number`, both
  published to anon and read by nobody. `vin_number` (shown as "Chassis No.")
  is untouched; whether to publish IT is still SWEEP-1's open decision.
  Trap hit and worth remembering: `get_salesman_featured_listings(uuid)`
  RETURNS SETOF this view, so it holds a hard dependency on the row type and
  Postgres refused the DROP. `pg_depend` on rewrite rules only finds dependent
  VIEWS — it does not find functions. The function was dropped and recreated
  around the view (its body is `SELECT pcl.*`, so it followed the new column
  set unedited) and its grants re-asserted explicitly.
  Grants were NOT copied off the old objects. The view now has SELECT only for
  anon/authenticated/service_role; the INSERT/UPDATE/DELETE/TRUNCATE
  service_role used to carry could never have functioned (the view is not
  auto-updatable) and were deliberately not restored. Verified as anon after
  the fact: 66 rows readable, unchanged; `seller_sold_count` present; the
  featured-listings RPC still returns rows as anon; all four columns gone.

- [x] **SWEEP-2b — found while doing the above.** `seller_public_stats` carried
  INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER for **anon** and
  authenticated — Supabase's blanket default-privileges grant, not anyone's
  decision. None could function (aggregate view, not auto-updatable), but they
  read as intent on an anon-facing object. Now SELECT only; anon SELECT stays on
  purpose, it is a public trust signal.
  Migration `20260904d_seller_public_stats_read_only_grants.sql`.

- [x] **SWEEP-3 — DONE 2026-09-04.** Both comments (`useCTAContext.js:48`,
  `useTenant.js:141`) claimed `public_dealer_profiles` "is security_invoker and
  anon RLS returns no rows". Both halves are false and now say so explicitly,
  along with why the RPC is still the right call (it is narrow, not because the
  view is closed). Re-verified before rewriting: the view has no
  `security_invoker` reloption, so it runs as its owner and never consults
  `profiles` RLS, and anon holds SELECT. Probed as anon: **2 rows readable, 0
  with an email, 2 with a whatsapp_number** — so SWEEP-4's fix still holds and
  the remaining public field is the storefront CTA number, which is intended.

- [x] **SWEEP-4 — DONE 2026-09-03. The constant did not need renaming; the code
  it fed was dead.** `Footer.jsx` hard-stops on `!isSubdomain()`, so the
  "superadmin fallback for the main domain" could never render on the main
  domain, and on a subdomain the tenant profile always won. The only way that
  branch could paint was a subdomain whose tenant had not resolved — printing
  ONE dealer's contact details on a DIFFERENT dealer's storefront. Removed the
  fallback fetch, `SUPERADMIN_ID`, and the now-unused `useState`/`useEffect`/
  `supabase` imports, then dropped the hardcoded id from
  `public_dealer_profiles` (migration `sweep4_drop_hardcoded_contact_id_from_dealer_profiles`)
  so email/phone are once again superadmin-only. Verified as anon: 0 rows
  publishing an email or phone, down from 1. Grants unchanged (CREATE OR REPLACE,
  same column list). The marketplace uses `MarketplaceFooter` and never touched
  this path. Note `1e7bf24e-...` is still hardcoded in two unrelated places —
  `HeroCarousel.jsx:709` (env-var default) and `DashboardPage.jsx:3945` (an
  `isOwner` check) — both out of scope here.

- [x] **SWEEP-5 — DONE 2026-09-03.** `salesman_under_listing_limit()` now reads
  `plan_config.listing_cap` (migration `sweep5_listing_cap_reads_plan_config`),
  so the RLS gate and the two triggers cannot drift apart. It closed two
  disagreements, not one: Lite (helper said 30, config says 10) and Premium
  (helper said unlimited via `is_salesman_premium()`, config says 30). Neither
  changes what anyone can do today — the triggers were already the binding
  constraint and the busiest salesman has 6 active listings against a cap of 10.
  The status filter now also excludes `unpublished`, matching the triggers'
  "private stock, not public listings" rule; the helper had been counting
  unpublished cars toward the cap. NULL cap (or no `plan_config` row) still
  means unlimited, as in the triggers. Proven with a rolled-back probe: under
  cap true, at cap false, NULL cap true.

- [x] **SWEEP-6 — DONE 2026-09-03, and it was NOT cosmetic: WhatsApp lead
  capture was broken.** The note above assumed "PostgREST resolves by argument
  names so it works today". It did not. Both overloads carried the SAME SIX
  PARAMETER NAMES with the same types, only in a different order, so a named
  call cannot pick one: proven live with
  `ERROR 42725: function create_lead_from_whatsapp(...) is not unique`.
  `api/whatsapp-lead.js:49` calls it by name with all six args, so every
  WhatsApp tap that reached it failed to record a lead. Last `lead_source =
  'whatsapp'` row is 2026-08-17, while enquiry and chat leads kept arriving
  through 08-31.
  Root cause worth remembering: `20260829_chat_creates_pipeline_lead.sql`
  rewrote the function with the parameters REORDERED. `CREATE OR REPLACE
  FUNCTION` matches on the argument type list, so a reordered signature does not
  replace the old function, it creates a second one beside it. Dropped the old
  `(uuid, uuid, text, text, text, text)` overload — the one comparing a raw
  regexp-stripped phone against the normalized column, i.e. the de-dup bug
  CLAUDE.md already records. Verified with a rolled-back probe: the exact call
  `api/whatsapp-lead.js` makes now resolves and stores the phone as
  `60123456789`.

- [x] **SWEEP-7 — ALREADY DONE (closed with the push work, verified 2026-09-04).**
  `push_swap_endpoint` now calls `push_endpoint_allowed(v_new)` instead of the
  old `^https://host/` shape check. Probed live: `fcm.googleapis.com` and
  `web.push.apple.com` pass; `evil.example.com`, the lookalike
  `fcm.googleapis.com.evil.com` and plain `http://` are all rejected.
  Original note kept below for context.

  ~~`push_swap_endpoint` accepts any https host.~~ The service
  worker has no Supabase session, so the OLD endpoint string is deliberately the
  credential (documented in `public/push-sw.js:76`) — that part is a reasonable
  design. What is loose is the NEW endpoint: it only has to match
  `^https://host/`, so anyone holding an endpoint could repoint that device's
  pushes anywhere. Restrict the new endpoint to the known push services
  (`fcm.googleapis.com`, `*.push.apple.com`, `*.notify.windows.com`,
  `*.push.services.mozilla.com`). Low severity — endpoints are high-entropy and
  `push_subscriptions` is not readable — but it is a one-line predicate.

---

### SESSION 2026-08-30 — identity found while designing the plan page

- [x] **ROUTE-1 — DONE 2026-08-30. The "Dashboard" button on a seller's mini
  page, and where it sent people.** Owner reported the friend was on the
  PremiumMotors mini page (`/s/premiummotors`, account `auzyvyth+premium@gmail.com`,
  profile `f92eb826-...`) and a "Dashboard" button appeared, which she pressed.
  Two real faults behind it, both fixed:
  (a) `SalesmanProfilePage.jsx` rendered that button for ANY signed-in viewer
  and always labelled it "Dashboard" — including a buyer, whose destination was
  `/account`. The two headers already worded this by role ("My Account" for a
  buyer); the mini page did not. It now uses the same wording and icon.
  (b) `ROLE_ROUTES.salesman = '/salesman'` cannot be right for every salesman.
  A STANDALONE rep belongs on `/salesman-lite` or `/salesman-premium`; only a
  rep with `dealer_id` belongs on `/salesman`. Every "Dashboard" link in the app
  resolved standalone reps to the linked-salesman panel, and it only looked
  correct because `Salesmanpanel.jsx:517` catches it and re-navigates — after
  mounting the wrong panel. New `routeForProfile(profile)` in useRoleRedirect.js
  states the same rule BEFORE the navigation; `routeForRole(role)` stays for
  callers that genuinely have no profile. Updated: SalesmanProfilePage, Header,
  MarketplaceHeader, useBuyerGuard, BuyerAuthPage (each now selects
  `dealer_id, plan` alongside `role`). SalesmanLite/SalesmanPremium keep
  `routeForRole` on purpose — their calls are guarded by `role !== 'salesman'`,
  so the branch is unreachable there.
  NOT ESTABLISHED: exactly which of these the friend hit. `profiles` has no
  `updated_at`, so there is no way to tell whether her role was still 'buyer'
  (button -> /account) or had already flipped to 'salesman' by AUTH-1 (button ->
  a seller panel) at the moment she pressed it. Both paths are closed now.

- [x] **AUTH-1 — DONE 2026-08-30. A guest session can no longer become a
  seller.** Two halves, both shipped:
  (a) DB: `prevent_profile_privilege_escalation` now rejects any role other than
  `buyer` when `auth.users.is_anonymous` is true
  (`supabase/migrations/20260830d_guest_accounts_cannot_become_sellers.sql`,
  applied). Verified with a rolled-back `set_config('request.jwt.claims', ...)`
  probe: the guest account was BLOCKED, an email-backed buyer becoming a
  salesman still ALLOWED. It is in the trigger, not just the pages, so it holds
  whichever client does the write.
  (b) Frontend: `SalesmanOnboarding.jsx` and `DealerOnboarding.jsx` no longer
  adopt whatever session exists — an anonymous one is signed out and the signup
  form explains why (`guestNotice`). Without this the DB guard would surface as
  a raw error halfway through the form.
  Upgrading still works: linking an email flips `is_anonymous` to false and the
  same write then succeeds.

  CLEANUP DONE 2026-08-30 (owner's call): profile
  `c8cd260e-c308-4020-a234-d9f98906e64c` ("SITI ZAHIRAH") was the one account
  already created this way. Reverted to `role='buyer'` with `plan`, `slug`,
  `dealership` cleared and `onboarding_complete=false`, which removes the dead
  storefront and frees the `sitizahirah` slug. It had 0 listings and 0 leads, so
  nothing was lost. Left `is_active=true` on purpose — she is a legitimate
  buyer with 2 live chat threads, and deactivating would have broken those for
  no gain; the storefront dies with the role and slug, not with the flag.
  Verified after: 0 anonymous accounts hold a non-buyer role, her 2 threads
  intact, slug free.

- [x] **CHAT-1 — DONE 2026-08-30. Seller-to-seller chat no longer files a
  retail lead.** `chat_after_message` now reads the buyer side's role and skips
  lead creation unless it is `buyer`
  (`supabase/migrations/20260830e_seller_to_seller_chat_is_not_a_retail_lead.sql`,
  applied). The conversation and the notification are untouched — only the
  pipeline row is skipped. Guest buyers are `role='buyer'`, so they still create
  leads exactly as before.
  `start_chat_thread` is deliberately left permissive: dealer-to-dealer trade is
  real, and blocking the thread was never the goal.

  CORRECTION to how this was first reported: the two threads with a seller on
  the buyer side were BOTH the same account (the AUTH-1 guest, `SITI ZAHIRAH`),
  and both leads were created while it was still `role='buyer'` — the role
  flipped afterwards. So those two leads are genuine guest-buyer leads and were
  NOT deleted. This was the hole being real, not two dealers actually chatting.

---

### SESSION 2026-08-26 — Security follow-ups

- [x] **SEC-1: anon INSERT on `dealer_notifications` / `salesman_notifications`
  (push-spam vector)** — DONE 2026-08-30 (PR #334). Both `anon_trigger_insert`
  policies DROPPED. The preferred fix in the original note turned out to be
  unnecessary: `notify_new_booking` and `notify_dealer_salesman_note` were
  checked in `pg_proc` and are already `SECURITY DEFINER`, so nothing
  legitimate was relying on the policies — every producer is trigger fanout.
  Verified as anon before shipping (`set local role anon` inside a rolled-back
  `DO` block): the anon booking and public WhatsApp enquiry paths still fire
  their push, and a direct anon INSERT into either table is now rejected.

- [x] **SEC-2: salesman analytics RPCs cross-readable** — DONE 2026-08-30
  (PR #334). Ownership guards added inside `get_salesman_minipage_stats`,
  `get_salesman_minipage_daily`, `get_salesman_channel_breakdown` and
  `get_salesman_slug_analytics`, using the "my slug OR a slug belonging to my
  dealer" predicate the note called for, so Salesmanpanel's
  `profileData.slug || ""` still resolves. Also found and closed a worse hole
  the note did not cover: `get_salesman_slug_analytics` still had anon EXECUTE,
  so any unauthenticated visitor who knew a public slug could read that rep's
  per-car views, enquiries and channel breakdown. Revoked from `public` (not
  just `anon` — the grant was held by PUBLIC, so revoking anon would have
  no-opped) and verified with `has_function_privilege`.

---

### SESSION 2026-08-23 — AutoRaptor competitive audit (Salesman Premium)

Full report: published artifact
https://claude.ai/code/artifact/676e1a78-c251-47c7-aac9-fd459d077973 — complete
feature census of `SalesmanPremium.jsx` (8,888 lines) cross-referenced against
AutoRaptor's public product pages. Headline finding: AutoRaptor has NO
solo-agent product — it's dealership-only, quote-priced (~$399/mo base),
sold to businesses not individuals. So this isn't a lost-deal comparison,
it's a feature-mining exercise: what would still save a solo agent real time
if ported over.

Prioritized gaps worth building, ranked by time saved:

**RAPTOR-1 + RAPTOR-4 SHIPPED 2026-08-23 — do not rebuild.** Timed follow-up
nudges, AI-drafted, always human-sent. A nudge is a REMINDER with the message
already written, never an auto-send — the salesman reads the draft and presses
send in WhatsApp himself, because a buyer must know they are talking to a
person. Pieces: `scheduled_nudges` table + `fire_due_nudges()` sweep
(`supabase/migrations/20260823_raptor_scheduled_nudges.sql`, live cron jobid 12,
every 5 min), `src/hooks/useNudges.js`, `src/components/crm/NudgeQueue.jsx`, and
the AI-draft + "Remind me to send this later" controls in
`src/components/crm/OutreachHub.jsx`. The sweep inserts a `salesman_notifications`
row and lets the existing `trg_push_on_salesman_notification` trigger send the
push — no edge function, no JWT in cron. AI drafting reuses the `wa_reply` quota
key (50/day) and the prompt forbids inventing any price, discount or financing
figure. Still blocked for WHATSAPP conversations: seeing a buyer's reply that came
in over WhatsApp needs real Meta Business API access (see IDEA-2, and the
cost/verdict brief at https://claude.ai/code/artifact/e48b6e50-f0bf-4df0-aebb-57ac808f1892
— headline: dealer-tier only, never worth it for a solo agent). NOTE: the
in-app chat shipped later the same day makes this a partial problem, not a
total one — for buyers who chat inside ShiftOS the AI already reads the whole
conversation (redacted), no Meta account involved. Do not chase the WhatsApp
API assuming it is the only way to give the AI conversation context.
- [ ] **RAPTOR-2: Side-by-side deal/payment scenario desking.** Loans tab
  (`SalesmanPremium.jsx:6940`) produces one scenario per submission — it
  literally builds `const banks = [{ ...one bank... }]`. Add 2-3
  side-by-side tenure/down-payment comparisons before the application form,
  the way AutoRaptor's Payment Penciling does.
**RAPTOR-3 SHIPPED 2026-08-24 — do not rebuild.** Equity mining on the
Customers tab (`renderCustomers`, `src/pages/SalesmanPremium.jsx`): a
`Trade-up ready · N` filter pill, a per-customer strip naming the reason, and a
WhatsApp message button. Sorted strongest signal first, so the filtered view is
already a call list.
Two things the spec got wrong and this build corrects:
  1. "Bought 3+ years ago" alone returns ZERO rows and will keep returning zero
     until 2029 — the oldest `customers.purchase_date` in prod is 2026-03-08,
     the platform is six months old. So the trigger is ownership age >= 3y OR
     vehicle age >= 5y (now minus `car_year`). Vehicle age fires today: 10 of
     the 27 live customers qualify. Ownership age takes over as the platform
     ages; both reasons show when both fire.
  2. No estimated equity, trade-in value or payoff figure anywhere. `customers`
     has a selling price but there is no loan tenure or interest rate on any
     table, so an equity number would be invented — the same rule that governs
     AI drafts. The feature answers WHO to call, never what to offer, and the
     filter header says so out loud.
The WhatsApp opener names no price, instalment, trade-in value or approval. The
button is hidden when the stored phone has under 9 digits (prod has junk values
like "601" and "1212112" that would open a dead chat).
Also fixed while in there: the "Some policies have expired" line put its
highlighted word on its own line at 375px — the icon and text were siblings in a
flex row, so the inline span became a flex item.

**RAPTOR-6 SHIPPED 2026-08-24 — do not rebuild.** The car card is now two
buttons: red "Book a Viewing" plus one neutral **Contact**. Contact opens the
sheet `BuyerChat` already owned, which gained a chooser step in front of the
chat — WhatsApp / chat here in Drevo / call the seller — so a new contact
channel is a row in that list, never a fourth button on the card. Both CTA
blocks in `src/pages/CarDetailPage.jsx` (mobile card and desktop sidebar) pass
the same props and must stay in step. WhatsApp comes in as `onWhatsApp` and the
sheet closes before it runs (overlay rule 3); `handleWhatsApp` only opens the
enquiry modal, and the real `wa.me` open still happens synchronously inside
`handleEnquirySubmit`, so no popup blocker is involved. Verified in Chromium at
375px on both the light marketplace card and the dark subdomain card.

- [ ] **RAPTOR-5 (low priority): Click-to-call with auto-logging.** Not
  urgent — Malaysia's WhatsApp-first market makes voice less central than in
  AutoRaptor's US/SMS-centric design. If ever built, auto-log the outcome
  instead of today's manual log-after-the-fact (`logCall`, `SalesmanPremium.jsx:1356`).

Deliberately NOT recommended (see artifact §04 for the full case): DMS/80+
inventory integrations (ShiftOS listings already ARE the CRM data, nothing to
sync), soft credit pull via 700Credit (US-bureau-specific, no Malaysian
equivalent, needs its own scoping), Digital Retail website widgets (solo
agents don't have their own dealer website to embed one in), email campaigns
(Malaysian buyers are WhatsApp-first — this is a Premium strength vs
AutoRaptor already, not a gap to close).

---

### SESSION 2026-08-22b — Salesman Premium launch sweep

Full sweep of `src/pages/SalesmanPremium.jsx` (7,300+ lines) after the owner
asked to get Premium live this week. First pass found it already feature-rich
with no `TODO`/stub markers; owner pushed back that there were real gaps —
second, deeper pass (diffing against `Salesmanpanel.jsx`, the linked-salesman
panel) found genuine ones. Shipped the fixable ones; the rest are follow-ups
below. Build (`npm run build`) and lint both clean after these changes.

**Round 2 (same day):** owner flagged the onboarding tour and Settings tab.
- **PREM-8: onboarding tour was Lite's tour, unedited.** Welcome copy
  literally read "Welcome to ShiftOS **Lite**" and `TOUR_TABS`/`TOUR_STEPS`
  only walked Dashboard → Listings → Leads → Enquiries → Bookings → Join a
  Dealership — 4 of Premium's 10 real tabs (Analytics, Loans, Outreach,
  Settings) were never shown, including the two paid differentiators (Loans,
  Outreach). Fixed: retitled, and both arrays now cover all 10 tabs in nav
  order with tab-specific copy.
- **PREM-9: Settings was missing most of what Lite has.** Diffed field-by-
  field against `SalesmanLite.jsx`'s Settings tab. Premium had only Avatar,
  Cover Photo, Full Name, WhatsApp, Deposit terms, Processing fee, Slug.
  Added to match Lite: Telegram chat ID + test-message button, City/State,
  IC verification (hashed via `set_my_ic`, badge-only display — ported the
  verify UI, deliberately did NOT port Lite's 7-day hard-enforcement block on
  new listings, since that's a business-rule change beyond "the settings
  page" — flag if you want that enforced for Premium too), social links
  (Instagram/TikTok/Facebook/Website), and the `AvailabilityEditor` (booking
  windows — Premium has a Bookings tab that depends on this and had no way to
  configure it before).
- **PREM-10: added Bio/Response Time/Specializations as Premium-exclusive.**
  Owner's ask: "for premium users they can do a little more... an extra
  bio." Verified `SalesmanProfilePage.jsx` (the shared public mini-page for
  all salesman types) already renders `profile.bio`, `.response_time` and
  `.specializations` — but the only Settings editor for them was in
  `Salesmanpanel.jsx` (linked/dealer-team salesmen). Neither Lite nor
  Premium could set them. Ported the editor (textarea + tag input, same
  `about_text`-adjacent `bio` column) into Premium only, not Lite — makes it
  a real Premium differentiator instead of a dormant public-page block.
  Lite still can't set these; that's consistent with the tiering, not a bug.
- **PREM-11: IC verification made mandatory at Premium signup, not a
  runtime gate.** Owner's call after reading the "deliberately not ported"
  note on PREM-9: since Premium is paid, require IC as part of the same
  onboarding flow as payment — no separate later gate, no delay on
  publishing. `SalesmanOnboarding.jsx` step 2 (DETAILS) already had both a
  validating "Save & Continue" and a skip button ("Add IC Later — Get To My
  Panel"); the skip button is now hidden when `tier === 'premium'` (Lite
  unchanged, still optional), copy updated to say IC is required to activate
  Premium and that listings then publish immediately with no separate
  review. Resume flow re-verified safe: "Continue Sign-up" always re-enters
  at step 2 (`SalesmanOnboarding.jsx:547`), so a resumed premium session
  can't skip past the now-mandatory field. No changes needed in
  `SalesmanPremium.jsx` itself — the Settings-tab verify button from PREM-9
  stays as a path for any pre-existing premium account that predates this.
  Side note, not acted on: `profiles.ic_number` (plaintext column) is
  selected for resume-prefill (`SalesmanOnboarding.jsx:263`) but nothing in
  this file's salesman-identity path ever writes it — dead column read, not
  a live plaintext-IC leak. Worth a cleanup pass, not urgent.

**Round 3 (same day): pipeline + booking port from Lite.** Owner: "premium
hasn't been worked on for months so it's missing crucial features." Correct —
the bookings tab could only flip a raw status string. Ported Lite's whole
lifecycle while keeping Premium's own AI / broadcast / loans.

- **PREM-12: booking lifecycle ported.** Added `scheduleAptReminder`,
  `autoUpsertLeadFromAppt`, `buildConfirmBookingMsg`,
  `openConfirmBookingModal`, `sendConfirmBooking`,
  `moveConfirmBookingToPipeline`, `defaultBookingSlot`,
  `confirmSellerBooking`, `autoCreateLeadFromEnq` + 13 pieces of state.
  New UI: confirm-booking modal (editable WA message, or confirm-only),
  booking detail sheet (reschedule to a real slot, Telegram reminder picker
  with clear, cancel confirmation, showed-up/no-show on past bookings), and
  a seller-initiated booking modal. Confirm now also creates/advances the
  pipeline lead and arms the 1h reminder, so a confirmed booking can never
  sit outside the pipeline.
- **PREM-13: won flow ported.** `handleMarkWon` + `refreshCommissionData` +
  a confirm modal, intercepted in `advanceLeadStage`. Premium previously let
  a win happen behind the same 4.5s undo toast as any other stage change,
  and never flipped the linked car in local state. The DB trigger
  `auto_create_customer_on_won` was still doing the real fan-out (per the
  "Won = sold" doctrine in CLAUDE.md), so this was a UI-truthfulness gap
  rather than lost data — the salesman just never saw the sale register.

**Bugs found during the port (all fixed):**
- **PREM-B1 (HIGH): most bookings were invisible.** The appointments fetch
  filtered `.eq("salesman_id", uid).eq("dealer_id", uid)`. Only 17 of 71 live
  rows have `dealer_id = salesman_id`, so the rest silently never rendered.
  RLS already scopes this table; Lite filters on `salesman_id` alone. Removed
  the extra predicate.
- **PREM-B2 (HIGH): a lead at `test_drive` could never be advanced.**
  `advanceLeadStage` calls `setTestDriveConfirm({...}); return;` — but nothing
  in Premium ever rendered that modal (state was declared at `:273`, set at
  `:848`, referenced nowhere else). Every advance from that stage was a
  no-op. Ported Lite's outcome sheet.
- **PREM-B3 (MED): "Upcoming" was `!isToday`,** so past bookings were listed
  as upcoming forever and pending requests sat between confirmed viewings.
  Now split pending / today / confirmed-upcoming / past (collapsed).
- **PREM-B4 (MED): the appointments select omitted `remind_at`,
  `remind_sent` and `lead_id`,** so reminder state and lead linkage could not
  be read — the same incomplete-select trap CLAUDE.md's overlay rule 4 warns
  about. Widened to match Lite.
- **PREM-B5 (MED): `lead_activities` inserts hardcoded `dealer_id: null`** in
  three places (`updateLeadStage`, `logCall`, `handleLostReason`), detaching
  every Premium activity row from its dealership scope.
- **PREM-B6 (MED): converting an enquiry** inserted a raw unnormalized phone
  (so the same buyer never matched on a later booking → duplicate leads),
  hardcoded `dealer_id: null`, had no duplicate check, and never added the
  lead to local state. Routed through `autoCreateLeadFromEnq`. `handleAddLead`
  had the same raw-phone bug; also normalized.

**Still not ported from Lite:** the batch-WhatsApp modal (owner deferred it),
the follow-up modal, and the share-win prompt.

**Shipped:**
- **PREM-16: deal add-ons ported, catalogue given a home**
  (`src/pages/SalesmanPremium.jsx`). Premium could never record back-end
  gross — `deal_products` had no write path at all, so RevOps/P&L saw RM0 of
  add-on revenue for every Premium deal.
  - Attach/remove UI in the lead drawer, above the lost/delete zone: pick
    from your catalogue, override the price, running RM total in the header.
  - Catalogue itself is a **sub-tab under Listings** (Cars / Add-ons), not a
    new page — it reuses the existing `ServicesAddonsTab` component Lite
    already has, and it sits with the cars because both are "things I sell".
    Same `dealer_products` rows also feed CarForm's Included Services picker.
  - Small blue "Add-on" badge on pipeline cards for leads that carry one,
    from one `deal_products` fetch alongside leads (not N+1 per card).
  - Verified the write path against the live DB before shipping: both tables
    are `dealer_id = get_my_dealer_id()`, and `get_my_dealer_id()` returns
    `id` for `role='salesman' AND dealer_id IS NULL`, matching
    `getDealerIdFromProfile`. A solo Premium account resolves the same on
    both sides, so inserts land rather than being silently rejected.
- **PREM-15: row-glow highlight ported** (`triggerGlow`,
  `.sp-lead-glow`). Jumping to the pipeline from a follow-up nudge, or from
  the Stale Leads KPI tile, now pulses the exact cards that prompted the jump
  instead of dropping the user into an undifferentiated list. Nudge rows and
  the KPI tile are keyboard-operable; honours `prefers-reduced-motion`.
- **Extracted `SubTabs`** — Inbox and Listings share one switcher component
  rather than two copies of the same 25 lines of pill markup.
- **PREM-14: nav compacted 10 tabs to 8** (`src/pages/SalesmanPremium.jsx`).
  Bookings folded into Enquiries — renamed **Inbox** — as a two-button
  sub-tab (Bookings / Lead History), mirroring Lite's `inboxSubTab`. Merge
  moved out of the nav into a section at the bottom of Settings
  (`id="sp-merge"`); it is a one-time action, not permanent nav real estate.
  Loans and Outreach deliberately kept top-level — they are the two things
  Premium is actually sold on.
  - Routes did NOT change. `TAB_ALIASES` (`SalesmanPremium.jsx:203`) maps
    `bookings → enquiries + bookings sub-tab` and `merge → settings + scroll
    to #sp-merge`, so every old link, every in-app `switchTab("bookings")`
    call and the tour keep working.
  - Killed a real redundancy: the Enquiries tab rendered its OWN read-only
    copy of the appointments list (~48 lines) underneath the enquiry feed,
    duplicating `renderBookings()` with none of its actions. Deleted — the
    sub-tab shows the real interactive board.
  - Killed dead state: `newBookingsCount` was a session-only "unseen" counter
    that reset to 0 on every reload, so the nav badge lied after a refresh.
    The Inbox badge now derives from real state
    (`pendingBookingsCount + newEnquiriesCount`) and survives reloads.
  - Tour still has all 11 steps — Bookings and Join a Dealership are real
    features and still get introduced. `TOUR_HIGHLIGHT` repoints the
    spotlight to the tab that now hosts them, and both step bodies say where
    to find them.
- **PREM-1: the three "coming soon" kill switches removed.** Premium was
  fully built but invisible to real customers behind three separate flags:
  `PREMIUM_ENABLED = false` in `SalesmanOnboarding.jsx:210` (any premium
  onboarding request silently fell back to Lite), `soon: true` on
  `PLAN_META.salesman_full` in `ShiftOSPage.jsx` (landing-page pricing card
  showed a disabled "Coming soon" button), and `soon: true` in
  `PlanPickerModal.jsx` (same disabled state in the in-app plan switcher).
  Also rewrote the hardcoded dimmed "Coming soon" card in
  `SalesmanLiteLanding.jsx` (`/for-salesmen`) into a normal enabled upgrade
  card with a working `<Link>`, and dropped the now-dead `.sll-plan-soon` /
  `.sll-soon-ribbon` / `.sll-btn-disabled` CSS. All three onboarding entry
  points (landing page, `/for-salesmen`, in-app plan picker) now route a real
  signup through to `/salesman-onboarding/premium`.
- **PREM-2: Outreach Hub was unreachable for every solo Premium customer.**
  `showOutreach` gated on `hasFeature('salesman', 'outreach', permissions)`
  (`src/lib/permissions.js`), which only returns true if a `role_permissions`
  row has `feat_outreach: true` — a toggle meant to be set by a **dealer**
  for their team. A solo Premium salesman has no dealer above them and no
  dashboard to grant it to themselves; the one live Premium account had zero
  rows in `role_permissions`, confirmed via direct query. Since the redirect
  guard in `SalesmanPremium.jsx` already sends any salesman with `dealer_id`
  set to `/salesman` before this page ever renders, `dealer_id` is always
  null here — so `showOutreach` is now hardcoded `true` and the dead
  `usePermissions`/`hasFeature` imports were removed. Outreach is a paid
  Premium feature with no dealer to gate it behind; it should just be on.
- **PREM-3: back button / swipe-back could log a Premium salesman out
  mid-session.** Same bug class as `LITE-2` below, ported the identical fix:
  `SalesmanPremium.jsx` held all 10 tabs in a single `useState("dashboard")`,
  so every tab switch replaced state with no history entry — Back or swipe
  landed on the previous *page* (sign-in), not the previous tab. Now
  `/salesman-premium/:tab?` is the single source of truth (one route with an
  optional param, same as `/salesman-lite/:tab?` — **not** two separate
  `Route` entries, which would cross a route-id boundary on every tab switch
  and remount the component, wiping `tourStep` and looping the onboarding
  tour exactly like the bug documented at `App.jsx:193-206`).

**NOT shipped — three features TODO.md's own "V3" entry (see Done, below)
claimed Premium already had, which do not exist in the file:**
- **PREM-4: no Deal Sheet generator.** `Salesmanpanel.jsx` imports
  `generateDealSheet` from `../utils/dealSheet` and has a full "Customise
  Deal Sheet" UI (`Salesmanpanel.jsx:22`, `:4699`). Zero references anywhere
  in `SalesmanPremium.jsx`. Porting is mostly copy-adapt since the util and
  UI pattern already exist.
- **PREM-5: no Handover / post-sale tracking tab.** `Salesmanpanel.jsx`
  imports `PostSaleBoard` and has a full Handover tab (JPJ transfer,
  Puspakom B5/B7, road tax, insurance checklist) for won deals.
  `SalesmanPremium.jsx` has neither the import nor the tab. The DB trigger
  (`auto_create_customer_on_won`) still auto-seeds `post_sale_tasks` the
  instant a Premium salesman's lead hits `won` — the data exists, a Premium
  salesman just has no screen to see or work it. Same copy-adapt situation
  as PREM-4 (`PostSaleBoard` is a ready-made component, dealer-id scoped).
  Screen the customer-facing update path (buyer sees live checklist status)
  before shipping — it should already work via `PostSaleBoard`'s existing
  props, just needs verifying for a solo (no-dealer) salesman.
- **PREM-6: no customer records.** `Salesmanpanel.jsx:167` has
  `const showCustomers = hasFeature('salesman', 'customers', permissions)`
  gating a customer-records view; `SalesmanPremium.jsx` has zero `customer`-
  related code at all. This is the biggest of the three — needs its own
  screen built (or ported), not just an existing component wired in.
  Same permission-gating problem as PREM-2 applies here too: if ported using
  `hasFeature`, must use the solo-account bypass, not the dealer-permission
  gate, or it will be built-but-unreachable exactly like Outreach was.

Recommended order: PREM-5 and PREM-4 first (components already exist,
mechanical port), PREM-6 last (net-new screen). None of the three are
required for Premium to be live and honest about what it does — the plan
copy on the landing page/plan picker only promises "Advanced CRM automation"
and "Commission tracking," not deal sheets/handover/customer records by
name, so nothing sold is currently false. But they were the differentiators
implied by TODO's own (stale) V3 note, so treat as the real next milestone.

- [ ] **PREM-7 (LOW): Analytics has no daily WhatsApp-tap series.** Unchanged as
  a data gap, but the symptom is gone: the Analytics rebuild (2026-08-30,
  PR #334) REMOVED the WA-taps and CVR sparklines rather than leaving two tiles
  with a permanent blank gap where a chart should be. `waD = Array(7).fill(0)`
  is deleted along with them; both are plain numbers now, and the totals were
  always real. To bring the charts back, give the analytics RPC a genuine
  per-day WhatsApp-tap breakdown (bucket `analytics_events` by day — the dead
  `bucket7(evts, type)` helper that looked built for this was removed in the
  same pass, so it needs writing fresh), then re-add `data=` to those two
  `<Metric>` calls in `salesmanPremium/AnalyticsTab.jsx`. Nothing else is
  needed — the Spark component takes any 7-element array.

---

### CRON-1: two cron jobs still carry a hardcoded key literal

`cron.job` commands for **jobid 3 (`notify-price-alerts`)** and **jobid 7
(`appointment-reminders`)** paste a JWT straight into the SQL command text
instead of reading `public.get_cron_edge_key()` from Vault like jobs 5 and 10
now do. Both work TODAY, so this is not urgent — but it is a fourth copy of a
credential sitting in plaintext in a table, and the day that key rotates both
jobs die silently the same way the purge job did (pg_cron records a successful
run because it got an HTTP response; the response is just a 401).

Found 2026-08-22 while fixing the 30-day purge. Fix is mechanical: swap the
literal for `'Bearer ' || coalesce(public.get_cron_edge_key(), '')` via
`cron.alter_job`, then fire each job once and confirm a 200 in
`net._http_response`. Deliberately NOT bundled into the purge fix — no reason to
risk two working crons in a session about a broken one.

---

### SESSION 2026-08-21 — car detail page trust (research + geran requirement)

Full research report: `docs/research/cardetail-trust-research.html`
(published copy: https://claude.ai/code/artifact/46778936-5be8-445f-9799-447d2753cead).
Read it before picking any TRUST item up — it explains the five-rung trust ladder
these are ranked against (claim / structured self-report / openable document /
disclosed flaw / money on the line) and why one rung-4 item beats ten rung-1 ones.

**Shipped this session** (branch `claude/car-marketplace-trust-research-u6z9ns`,
pushed to `staging`, NOT in prod): named trust-document slots in CarForm, geran
required to publish with a declared-reason escape, `car_listings.geran_status`,
geran row on CarDetailPage. Owner still needs to confirm the staging preview
before this goes to prod.

- **TRUST-1: Ungate the condition map — DONE 2026-08-21.** Turned out not to be a
  gate removal. The real blocker was the form: the Damage Map field sat inside the
  recon-only block (`src/components/CarForm.jsx:2397`), so a local car could never
  get one, and live data showed 0 of 69 listings with a single mark — the map
  rendered on nothing. Shipped: `car_listings.condition_declared_at` (nullable, in
  `public_car_listings`), the map moved into a Condition Report field every car
  sees with an explicit "I walked around this car" declaration, and both detail-page
  breakpoints rendering on marks OR declaration with a summary line and the
  declaration date. Existing listings unaffected (no declaration, nothing renders).
  Still open from this item: whether CarForm should prompt for defect photos when
  the map has marks on it, and whether the declaration should be required to publish
  (it is optional today).
- **TRUST-2 + TRUST-3: dealer identity block + what "Verified" means — DONE 2026-08-21.**
  No new `profiles` columns were needed — `ssm_number`, `location`, `city`, `state`,
  `postcode`, `business_hours`, `phone`, `stat_years`, `is_verified`/`verified_at` all
  already existed. Shipped: `get_dealer_profile_by_id` extended (it is the only way an
  anon visitor sees a dealer), one `DealerIdentity` component used at both breakpoints,
  the badge linking to it instead of dead-ending, and SSM + postcode added to dealer
  Settings with a nudge naming the gaps. The verified line now states the real check —
  "SSM certificate and the owner's IC were checked" — which is what the admin button at
  `src/pages/AdminPage.jsx:1941` has always meant.
  **Three things for the owner:**
  1. **0 of 3 dealers are verified**, so the shield renders on no listing. The badge was
     never a lie, it is dead — same failure mode as the condition map. Verification is
     admin-only (`AdminPage.jsx:452`); dealers have no way to request it.
  2. Unverified dealers are shown **nothing** about verification rather than a negative
     "not verified" label — branding them before offering a way to get verified is the
     owner's call to make, not mine. Say if you want the negative state shown.
  3. `business_reg_number` is a **dead duplicate** of `ssm_number` — referenced nowhere
     in `src/`, empty in every row. Safe to drop; left alone for now.
- **TRUST-4 through TRUST-10 — DONE 2026-08-21.** All shipped on
  `claude/cardetail-trust-work-uwdwzk` / staging.
  - **TRUST-4 deposit terms** — `profiles.deposit_policy` (refundable /
    refundable_on_loan_rejection / non_refundable, CHECK-constrained) +
    `deposit_terms`, set once in dealer Settings, shown at the deposit ask. When
    unset the listing says so and tells the buyer to get it in writing.
  - **TRUST-5 CTA stack** — the two green buttons opened the SAME enquiry modal,
    differing only in lead attribution. Now one button carrying the rep's routing
    and named after them. "Go to dealer's page" duplicated "Visit Dealer's Page"
    (identical URL) and was removed.
  - **TRUST-6 review score** — tally lifted out of ReviewsSection (no second
    query) to sit beside the seller's name. Under 3 reviews the average is
    withheld and only the count shows.
  - **TRUST-7 filler copy** — "peace of mind" and "Inspection verified by the
    dealer" replaced; the Puspakom row no longer says "Verified" off a typed date.
  - **TRUST-8 theme leaks** — was listed as 3 spots, was closer to 30. Added a
    `LIGHT_ACCENT` map resolving accents at point of use instead of patching
    hardcodes one at a time.
  - **TRUST-9 market verdict** — floor of 5 comparables (16 of 41 listings were
    under it). Also relabelled: `compute_market_avg` averages other Drevo
    ASKING prices from a 69-car catalogue, so "market average" was overclaiming.
    Method note added; the RPC's `mileage_match` is no longer discarded.
  - **TRUST-10 price completeness** — official transfer fees (JPJ RM100,
    Puspakom B5 RM30, B7 RM60) sourced from `src/utils/postSaleSteps.js`, not
    invented. Revised after owner review (see below).

- **TRUST-10 follow-up — DONE 2026-08-21.** Owner caught two things.
  1. Processing fees vary by seller and location — only the JPJ/Puspakom rates are
     fixed nationally. Added `profiles.processing_fee` (NULL = not stated, 0 =
     none) with a field in all three seller surfaces.
  2. Salesman Lite/Premium had none of these fields. Worse: standalone agents own
     their listings, but `get_dealer_profile_by_id` is restricted to
     dealer/owner/superadmin, so `dealer` was NULL on their 9 public listings and
     `dealer?.handles_roadtax_insurance !== false` evaluated true — the page was
     printing "Road tax and insurance: Handled by the dealer" as a fact about a
     seller who had no such setting. Fixed by unifying on a `seller` object
     (`dealer || salesmanProfile`) and returning the terms from
     `get_salesman_by_id` too.
  3. Related find: `handles_roadtax_insurance` is NOT NULL DEFAULT true and all 26
     profile rows still carry the untouched default, so `true` cannot be told apart
     from "never answered". The listing now only states "Buyer arranges" when the
     flag is explicitly `false` (which requires someone to have flipped it);
     otherwise it says "Confirm with the seller".
  Still open: `DealerIdentity` ("About this dealer") is deliberately still gated on
  `dealer` only. A standalone agent has no SSM, and `is_verified` means something
  different for them (`get_salesman_by_id` derives it from whether an IC is on
  file, NOT the admin's "SSM + IC checked"), so reusing that block for agents
  would print a verification claim that is not true. Needs its own agent-framed
  variant if wanted.

- **TRUST-11 (ops, not UI): a named Drevo inspection standard** — the Carsome
  "175-point" move. "175-point" is countable, "thorough" is not. Needs someone to
  actually define and perform the inspection before any UI is worth building.
- **TRUST-12 (business, not UI): a guarantee with money behind it** — return window or
  deposit protection. Rung 5, the only rung that beats a cynic, and the only one that
  costs real money. cinch: 14-day money back + 90-day warranty. Carsome: 5-day.

**Open questions left from this session:**

- **TRUST-Q1: should Puspakom be hard-required for recon units?** Owner originally asked
  for the Puspakom report to be required too. It was deliberately left optional because
  B5/B7 is done at transfer time, so most stock has never had one and requiring it would
  make most inventory unlistable. If B5 is effectively standard on recon, gating it on
  `isRecon` only is a reasonable middle. Owner decision.
- **TRUST-Q2: `ownership` vs `registration_card` overlap in DOC_TYPES** — "Ownership /
  VOC" (`src/components/CarForm.jsx:277`) still exists alongside the new geran slot and
  a dealer could file a geran under it. Decide whether to retire `ownership`, relabel it
  to transfer-only documents, or migrate existing rows.
- **TRUST-Q3: `geran_status` is not surfaced outside the detail page** — it does not
  appear on `CarCard` or in search filters. If the tier is meant to be something dealers
  compete for (the Carlist "Qualified" move), it has to be visible in the list too.

---

### SESSION 2026-08-18 — Salesman Lite design cleanup

- **DESIGN-1: Replace Salesman Lite logo** — current logo needs a redesign/replacement.
  Not started; need the new logo asset/direction from the owner before implementing.

---

### SESSION 2026-08-16 — found while building the Buyers tab (not fixed, out of scope)

- **BUY-A: two session-id implementations disagree** — `src/utils/analytics.js:4` stores
  the visitor id under `"drevo_session_id"`, `src/lib/analytics.js:4` stores it under
  `'shiftos_session'`. The same visitor therefore gets TWO different `session_id` values
  in `analytics_events` depending on which module fired the event, which inflates every
  distinct-session count (Funnel tab, `get_activity_summary`'s `distinct_sessions`).
  Fix: collapse to one module and one storage key; keep reading the old key once on
  migration so in-flight sessions are not double-counted.
- **BUY-B: `saved_cars` and `price_alerts` have no migration files** — both tables were
  created outside `supabase/migrations/`, so their schema and RLS are not version
  controlled. Same class of drift as the edge functions. Fix: dump the live definitions
  (columns + policies) into a migration so a rebuild reproduces them.
- **BUY-C: CLAUDE.md key-tables list is wrong about `leads`** — it documents a `source`
  column; the real column is `lead_source` (the one carrying the CHECK constraint).
  Cost a debugging round this session. Fix the line in CLAUDE.md.
- **BUY-D: Google One Tap bypasses the PDPA consent gate — NOW LIVE, ACT-4 was
  enabled 2026-09-07 and this entry said to fix it first. Treat as real work.** — buyer signup now records
  `pdpa_consent` on every path that shows the tick box (email, Google button, magic
  link), but `src/components/GoogleOneTap.jsx:122` calls `ensureBuyerProfile` with no
  consent because One Tap is a Google-rendered popup we cannot put our consent text
  inside. Harmless today — One Tap no-ops until `VITE_GOOGLE_CLIENT_ID` is set (ACT-4)
  — but the moment ACT-4 is done, One Tap signups will land with consent unrecorded.
  Fix before enabling ACT-4: either show a one-time consent step on first landing for
  a One Tap account, or suppress One Tap until the marketplace consent line is
  acknowledged. Visible meanwhile in /platform → Drevo Ops → Buyers (PDPA consent).
- **BUY-E: existing buyers have no recorded consent** — the 6 accounts created before
  this fix show "Not given" and are deliberately NOT backfilled: stamping consent
  nobody gave would be a fabricated compliance record. `ensureBuyerProfile` records it
  the first time they return through a surface that asks. If they need to be cleared
  sooner, prompt them on `/account` rather than writing the column directly.

---

### SESSION 2026-07-05 — ROLES & STOREFRONT FIXES (adding roles under dealer)

#### CRITICAL — do first
- [x] **RF-C1: "Server unreachable" when creating non-salesman roles** — FIXED + DEPLOYED (invites v15). Root cause confirmed: deployed `invites` (v14) was missing `baggage, sentry-trace` in Access-Control-Allow-Headers, so the browser CORS preflight failed on every request (Sentry adds those headers) → "server unreachable". Source already had the fix but was never redeployed (DASH-5 debt). Redeployed with the fix + `Vary: Origin` + proper CORS on the 500 catch. NOTE: `send-telegram` and `ai-proxy` still carry the same un-redeployed CORS debt (not part of role creation; redeploy when convenient).
- [~] **RF-C2: Newly created salesman has no available cars from dealer** — NOT A CODE BUG (verified). Available Inventory query, dealer_id resolution (owner→profile.id), and RLS (`public_read_listings` allows authenticated read) all correct. Live data: Sentimas has 4 available open-pool cars (would show); "Fast" + "99test" dealers have 0 available cars; AiryMotors (solo) has 2 but both assigned. So an empty pool = that dealer genuinely has no available/unassigned cars, not a bug. NEEDS USER: confirm which dealer+salesman showed empty so the exact state can be checked. Possible UX follow-up: default a brand-new linked salesman to the "Available Inventory" tab (not empty "My Listings") + clearer empty-state copy.
- [~] **RF-C3: Sign-up email confirmation not working** — NOT GLOBALLY BROKEN (verified). Real email-click confirmations work (a test signup confirmed 238s after signup, 2026-07-03). The failing test used a Gmail `+`-alias which Supabase rejects as `email_address_invalid` (seen in auth logs) — test artifact, not a pipeline failure. USER ACTION for scale: default Supabase SMTP is rate-limited/not-for-production; configure custom SMTP via Resend (host smtp.resend.com, user `resend`, pass = RESEND_API_KEY, verified the old domain sender) in Supabase → Auth → SMTP for reliable delivery at volume. Test with a real (non-`+`) email.

- [x] **RF-C4: Pending-setup salesman state + resend email (Team tab)** — DONE. A dealer-created salesman appeared as a normal (usable) team member the instant the account was created, even before they clicked the emailed link and finished /salesman-setup. Added `profiles.setup_complete` (default false; backfilled true for all pre-existing rows so only new accounts start pending). SalesmanSetup.finish() sets it true. Team tab now renders a "Pending setup — {email} hasn't finished setting up their account" state with a Resend email + Remove buttons for any salesman where `!setup_complete`. Resend regenerates a fresh recovery link via the new `create-salesman` `resend_setup` action (v16) — the original link expires. Deployed: create-salesman v16.

#### NON-CRITICAL — after criticals
- [x] **RF-1: Storefront changeable dealer logo** — DONE. Added a "Dealership Logo" upload in Settings → Dealership Identity (uploads to the avatars bucket, saves site_logo_url immediately, clears the site-profile cache). Header now renders the logo with object-fit:contain at a fixed 30px height + capped/responsive width instead of cropping it into a 32px circle, so any square or wide logo fits snugly.
- [x] **RF-2: Center the "About / Get to know us" section** — DONE. Storefront About block (eyebrow + "Get to know us" title + about_text) centered (HomePage.jsx).
- [x] **RF-3: Floating WhatsApp button — mobile scroll behavior** — DONE. StickyWhatsAppButton already hid on scroll (#138) but flashed in on mobile load and hid jitterily on any upward scroll. Simplified to a clean threshold: hidden <140px, shown once scrolled down (stays put), desktop always on; initial state derived from viewport so no load flash.
- [x] **RF-4: Dealer Compare page invisible text/icons** — DONE (PR #149). Theme-aware text/chips on the dark subdomain; corner heart/remove buttons given dark pills (PR pending on branch).
- [x] **RF-5: New salesman shows "Inactive 30d+" badge** — DONE (PR #147). Badge now falls back to created_at as the floor so a brand-new hire isn't flagged stale.
- [x] **RF-6: Auto-logout after 1 day inactivity** — DONE. New `src/hooks/useIdleLogout.js` mounted in App: tracks last activity in localStorage (shared across tabs, survives reload); on mount / tab focus / every minute it checks the stored timestamp and, if >24h idle with a live session, signs out (scope:local) and redirects to /login?timeout=1. Strict by design — returning to a tab idle >24h logs out rather than resetting the clock.

---

### BILLING / PAYMENTS

- [x] **PAY-1: Salesman Premium payment gate (QR + approval)** — DONE. Ported the
  dealer flow: `SalesmanOnboarding.activate()` sets `payment_status:'pending'` for
  premium (lite stays free); `SalesmanPremium` gates on it and renders
  `DealerPendingApproval` (shared DuitNow QR at `public/payment-qr.png`) with a
  `redirectTo` prop; realtime auto-forwards on approval. AdminPage now surfaces
  solo premium salesmen (were invisible) with a "Mark Paid" action
  (superadmin RLS). Grandfathered premium rows (payment_status null) pass through.
  Original note below for reference (its "RM50/mo" was stale prose — corrected
  2026-08-15: live price is RM20/mo, and `plan_config` in the DB matches
  `src/utils/planConfig.js` exactly on all six plans, so C4 held. No pricing
  drift exists in code; this line was the only wrong copy):
  Salesman Premium (`salesman_full`, RM20/mo) previously activated for FREE at onboarding
  (`SalesmanOnboarding.activate()` sets `plan:'salesman_full'` with no payment).
  Apply the same pattern already shipped for dealers: on premium signup set
  `payment_status:'pending'`, show a QR pending screen (generalise/rename the
  existing `src/components/DealerPendingApproval.jsx`), and gate `/salesman-premium`
  until an admin marks payment received in `/platform`. The free Lite tier must stay
  unaffected. Reference (dealer flow, shipped 2026-07-02): `payment_status='pending'`
  at DealerOnboarding.submit → `DealerPendingApproval` QR screen (public/payment-qr.png)
  → DashboardPage gate → AdminPage "mark received" (superadmin_update_any_profile) →
  realtime auto-forward; storefront hidden while pending via the subdomain RPCs.

---

### UNIFIED CAR INTAKE (DMS workflow) — in progress

- [x] **DMS-1: AddCarForm (dealer unified intake)** — DONE. New `src/components/AddCarForm.jsx` replaces the old listing-then-prompt flow on the dealer dashboard "Add" tab. One 4-step flow: Identity → Procurement → Condition & Pricing (with live cost floor) → Photos & Publish. Publish toggle: ON inserts car_listings (trigger auto-creates stock_unit, then patches cost fields); OFF inserts stock_units directly (internal inventory, no public listing). Salesman CarForm untouched. `dealer_cost_settings` table created with RLS (dealer_id = get_my_dealer_id()).
- [x] **DMS-2: Dealer cost settings UI** — DONE. "Cost Floor" section in SettingsTab (Operations group): monthly_overhead, avg_fleet_size, floor_plan_rate, runner_fee, admin_fee, warranty_reserve_pct. Upserts to dealer_cost_settings. Cost floor degrades gracefully to govt rates until set.
- [x] **DMS-3: Plate / VIN decode (local lookup)** — DONE. `src/utils/carSpecs.js` lookup table for ~70 common Malaysian models auto-fills engine CC + body type in AddCarForm Step 1 when make+model match and fields are empty. JPJ plate API still restricted (real decode is future work).
- [x] **DMS-4: Holding cost in P&L** — DONE. fetchPnl computes daily holding (floor-plan interest priority, else overhead/fleet) × days held (purchase→sold or →today) and deducts it as a "Holding (Nd)" line in the P&L modal with a RM/day note.
- [x] **DMS-5: Estimated vs actual recon reconciliation** — DONE. fetchPnl fetches recon_jobs and shows actual recon total vs the booked estimate in the P&L modal (amber if over, green if under).
- [x] **DMS-6: Advertising spend per unit** — DONE. New `ad_spend` table + RLS. "Ads" button per stock row (view_cost gated) opens a modal to log/delete spend per channel (Mudah/Carlist/FB/TikTok/IG). Total deducted as an "Advertising" line in the P&L modal.

---

### SALESMAN LITE — launched first (context + follow-ups)

Launch note: Salesman Lite (`SalesmanLite.jsx`, solo lite, `/salesman-lite`,
signup → `/salesman-onboarding/lite`) is live. Premium (`SalesmanPremium.jsx`)
and the linked-salesman panel (`Salesmanpanel.jsx`) are separate surfaces.

- AI features in Lite: NONE — confirmed. `SalesmanLite.jsx` has zero AI code;
  the linked panel's AI (captions/WA reply/scoring) is gated `if (!isPremium)`
  + UpgradeBanner, so no non-premium salesman can reach AI. Correct as intended.
- [x] **LITE-1: Share-channel breakdown UI in SalesmanLite** — DONE. Added a
  `channelMap` fetch (`get_salesman_channel_breakdown`, slug-scoped) after the
  Lite analytics load, and a "Traffic Sources — which platform your links came
  from" `<ChannelBreakdown>` card in the Performance tab (next to Lead Sources).
  Optional follow-ups (not blocking): per-car breakdown in the Lite car-detail
  popup (no stats section there today) + `ShareMenu` per-channel `?src=` buttons
  in Lite (auto-detect already covers the plain `?ref=` links).

### STOCK IMPORT PARSER — image extraction + security hardening

Context: `ImportStockPage.jsx` converts an uploaded PDF/XLSX (or public Google
Sheet) to TEXT and sends it to Claude (feature `stock_import`) to extract a JSON
array of listings incl. `image_url` (→ saved as the listing photo, `:326`).
Real dealer files inspected: 2 PDFs + 1 Excel. The YAPNET PDF holds 893 `/Link`
annotations with `/URI` actions — every car's photos are a **Google Drive folder
link** attached to the row. Current text-only extraction captures NONE of them.

- [x] **IMP-0: Pre-upload guide popup + input hardening** — DONE. Step1Upload now
  has a "Before you upload" guide modal (share links publicly, image link per
  car, fill key columns, mark SOLD/ETA, avoid password-protected/scanned PDFs &
  pasted-in images, 50-car cap) and bulletproof file validation: extension
  allowlist, 20 MB cap, empty-file guard, and magic-byte sniff (%PDF / PK zip)
  so a renamed file is rejected before any parser runs.
- [x] **IMP-1: PDF per-row image extraction (link annotations)** — DONE. The PDF
  path in `buildClaudeMessages` now runs `page.getAnnotations()`, filters Drive
  `Link` annotations, assigns each to its nearest text row by y-position, and
  appends an inline `[image: <url>]` marker the AI maps into image_url. System
  prompt updated to recognise the marker.
- [x] **IMP-2: Drive FOLDER-link handling (self-serve, no OAuth)** — DONE. New
  `import-drive-images` edge function (deployed): JWT + role gated, uses a
  server-held Drive API KEY (public "anyone with link" folders — no dealer
  OAuth), lists the folder, downloads all images (capped 40/car, 300/request,
  15 MB each), rehosts to the `car-images` bucket under `<uid>/<listingId>/`,
  returns public URLs. `handleImport` inserts listings first, then resolves
  folders in batches of 20 and patches images via the dealer's RLS session
  (ownership enforced by the DB, not the function). SSRF-proof: only a Drive ID
  is extracted and used against googleapis.com — the user URL is never fetched.
  BLOCKED ON ACT-5 (Drive API key secret) to run end-to-end.
- [x] **IMP-3: XLSX hyperlink + `=IMAGE()` extraction** — DONE. The xlsx branch
  now scans every cell for a hyperlink target (`cell.l.Target`), an
  `=IMAGE("url")` formula, or an inline Drive URL, attaches it to that row, and
  emits an `IMAGE_LINK` column the AI maps into image_url (values-only
  `sheet_to_json` dropped these before).
- [x] **IMP-4: Zip-bomb / resource guard** — DONE. Step1 already caps file size
  (20 MB) + magic-byte sniff; the xlsx branch now also rejects a decoded grid
  over 500k cells before building rows, so a crafted sheet can't blow up the tab.
- [x] **IMP-5: Injection sanitization** — DONE. `sanitizeText` strips leading
  `= + - @` (and control chars) from every text field → CSV/formula injection
  neutralized on re-export. System prompt hardened to treat file content as
  untrusted data and never follow embedded instructions (LLM prompt injection).
- [x] **IMP-6: Post-extraction field validation** — DONE. Before insert every row
  is validated: `clampInt` bounds year (1980..now+2), price (≤20M), mileage
  (≤1.5M), engine_cc (≤12k); strings length-capped; `validImageUrl` requires
  http(s) on drive.google.com/googleusercontent or a direct image path, else
  null — junk like `http://taha40-0011092/` and `javascript:` is dropped.
  Verified with unit tests on the sanitizer/validator.

### LAUNCH PAGE AUDIT — ranked by conversion impact

- [ ] **PAGE-1: Add product screenshots** — BLOCKED ON USER ASSETS. "See It In Action" section has 4 placeholder slots ready (Per-Unit P&L modal, Owner dashboard, Sales CRM pipeline, Post-Sale handover board). Send 4 PNG/JPG screenshots (16:9) and they drop straight into `public/screenshots/` + the grid in ShiftOSPage.jsx.
- [x] **PAGE-2: Free-trial pricing copy** — DONE. Starter/Growth cards show "14 days free, then RMxxx/mo · no card required"; CTAs now "Start Free Trial"; hero trust line reads "14-day free trial · No credit card · No contract · Live in 30 minutes". Pro shows "Book a Demo" + "For multi-branch dealers" sub-label.
- [x] **PAGE-3: Onboarding tier carry** — DONE (Growth → /onboarding/dealer_growth, Pro → WhatsApp demo).
- [x] **PAGE-4: Pro CTA → WhatsApp** — DONE (Pro card + nav "Book a Demo" open the demo WhatsApp link).
- [x] **PAGE-5: Remove anonymous testimonial** — DONE. The unattributed "— Dealer, Penang" quote was removed (not replaced with a fabricated name). Slot now holds the FAQ section. Add a real named quote later when available.
- [x] **PAGE-6: Language whiplash** — DONE. All six pain quotes converted to English to match the English solution titles/descriptions.
- [x] **PAGE-7: FAQ section** — DONE. 6 Q&As (PDPA/data safety, Excel/CSV import, data on cancel, mobile, listing/seat cap, onboarding+language) in an accordion above the final CTA; copy researched against PDPA 2025 amendments.
- [x] **PAGE-8: Stats strip rewrite** — DONE. Replaced invented stats with a "Replaces the five tools you juggle today" strip naming Excel sheets, WhatsApp lead chats, manual JPJ/Puspakom tracking, printed paperwork, Telegram posts.
- [x] **PAGE-9: Benefit-led feature copy** — DONE. Each of the 9 feature cards now leads with an outcome headline (category demoted to a small kicker, mechanics in the supporting line).
- [x] **PAGE-10: Plan comparison table** — DONE. Collapsible "Compare all features" 3-column table (Starter/Growth/Pro) under the dealer pricing cards; grouped rows, Growth column highlighted, fits 375px.
- [x] **PAGE-11: Mobile nav** — DONE. Hamburger menu at <=860px revealing Features/Pricing/FAQ/Marketplace/Log in + both CTAs.
- [x] **PAGE-12: Footer text contrast** — DONE. Copyright + "Powered by" lines bumped from #1f2937 to #4b5563.
- [x] **PAGE-13: Soften final CTA** — DONE. "Built for dealers who want real numbers — leaner operations, more sales, and zero guesswork."
- [x] **PAGE-14: City eyebrow** — DONE. "PENANG · KL · JB" → "BUILT FOR MALAYSIA".
- [ ] **PAGE-WATCH: xlsx 2FA gate** — Future: require 2FA challenge before dealer file upload to neutralise the xlsx prototype-pollution risk (low-priority, attacker must already be authenticated dealer).

---

### TIER-2 READINESS AUDIT (2026-08-01) — gaps to close 50–150 unit dealers

Full cross-reference of the Tier 1/Tier 2 feature checklist against code + schema.
Everything else in both tiers verified BUILT — only these three are open. Ranked
by what unblocks closing Tier 2 dealers first.

- [ ] **T2-1: Multi-branch visibility** — MISSING (the only hard structural blocker).
  No `branch_id`/outlet concept exists anywhere in schema or code — the tenant model
  is flat (`dealer_id` only). A 50–150 unit dealer usually runs 2+ outlets and needs
  per-branch stock/GP/sales scoping + a group roll-up. Biggest schema change of the
  three. Scope before building: add `branches` table (dealer_id FK, name, address),
  optional `branch_id` on car_listings/stock_units/leads/profiles, a branch filter in
  the dealer dashboard, and a roll-up view. Keep single-branch dealers unaffected
  (null branch_id = default/HQ). Must respect RLS + `get_my_dealer_id()`.
- [ ] **T2-2: Multi-channel listing push (real feed, not copy-caption)** — PARTIAL.
  Today `src/utils/sharePack.js` formats a caption per platform, `ShareMenu.jsx` opens
  WhatsApp/Facebook share dialogs, and `telegram-notify` auto-posts — but there is NO
  actual API/data-feed push to Carlist/Mudah/IG; the dealer still re-types each car.
  Highest-frequency time-saver + top demo moment. Next step: a semi-automated push
  (data feed export or deep-link prefill) per channel, reusing the sharePack shaping
  layer (already built for exactly this). Investigate Carlist/Mudah feed formats first.
- [x] **T2-3: Standardized appraisal checklist (saved, not a reminder)** — DONE
  (2026-08-03). New `src/components/AppraisalChecklist.jsx` grades 8 inspection areas
  (exterior, interior, engine, transmission, suspension/brakes, electrical/aircon,
  tyres, documents) Good/Fair/Poor with per-area defect notes, deriving an overall
  A-D grade + areas-to-check count. Persisted to a new `stock_units.appraisal` jsonb
  column (additive; existing dealer RLS covers it). Captured optionally in AddCarForm
  intake step 3 (grade hints the recon estimate) AND editable in place from the
  StockTab detail drawer (so legacy + quick-add units can be appraised any time),
  saved via handleSaveAppraisal + logActivity. Compact grade badge on each stock row.
  DELIBERATE non-choices / follow-ups: (1) does NOT auto-cost defects into a recon RM
  figure — that would be fabricated money; the grade informs, the dealer sets recon.
  Add real per-defect cost bands later to auto-suggest. (2) Appraisal photos per area
  not yet captured (grades + notes only). (3) The StockTab quick-add "Add Unit" modal
  still shows only the green reminder — appraise those units from the detail drawer
  after adding.

### MARKETPLACE PERFORMANCE — 2nd audit (2026-08-08)

Context: DB is NOT the bottleneck. Measured `public_car_listings` default query
= ~27ms exec on a tiny dataset (69 listings, 42 active, 23 profiles). The prior
PERF-1..5 audit already fixed the query/RLS layer. Remaining slowness is the
FRONTEND load architecture of the main marketplace (the old domain).

- [x] **MPERF-1 (HIGH): Main marketplace loads through a wasted HomePage shell.**
  DONE. `App.jsx` now has a `RootRoute` that branches on the synchronous
  `isSubdomain()`; the main domain renders `MarketplacePage` eagerly and `HomePage`
  is lazy (storefront only). Original note below.
  App.jsx routes "/" → `HomePage` (EAGER). HomePage statically imports
  HeroCarousel (1113 lines), CarCard (830), SearchAutocomplete, Header, Footer +
  all storefront JSX — none of which a main-domain visitor ever sees. On the main
  domain HomePage just shows `<SciFiLoader/>` until `useTenant` settles, then
  renders the LAZY `<MarketplacePage/>` (a 2nd JS round-trip) which only THEN
  fetches cars. Net: bloated eager critical bundle + a serial waterfall
  (eager HP JS → tenant settle → lazy MP chunk → data fetch → paint) on the
  highest-traffic page. FIX: branch on `isSubdomain()` (synchronous, hostname-
  based — no auth wait) at the route level in App.jsx; when NOT a subdomain render
  `MarketplacePage` directly as the "/" element (it is fully self-contained — own
  MarketplaceHeader/Footer/cache, zero HomePage deps). Keep HomePage for the
  subdomain storefront only, and lazy-load it. Removes the HeroCarousel/HomePage
  weight from the marketplace critical path, the tenant-wait, and the extra chunk
  hop in one change. Biggest single win.
- [ ] **MPERF-2 (MED): HeroCarousel (1113 lines) is a static import in HomePage.**
  Even on the subdomain storefront it sits in the critical bundle. Lazy-load it
  with a lightweight placeholder so first paint isn't blocked on it.
  CORRECTION (2026-08-15): HeroCarousel does NOT pull framer-motion — verified.
  Lazy-loading it saves ~10 KB gzipped of its own source and nothing more; do not
  expect the vendor-motion chunk to move with it (see MPERF-8).
- [ ] **MPERF-3 (MED): Images depend on a free third-party proxy (wsrv.nl).**
  `src/utils/img.js cdnImg` routes every storage image through weserv for
  resize/WebP. Works, but adds an external dependency on the LCP path — first-hit
  resize latency + a `cdnTimedOut` fallback already exists because it sometimes
  stalls. When Supabase Pro lands, switch to native Supabase image transforms
  (same-origin, no 3rd party); until then keep weserv but consider width caps.
  PROGRESS (2026-10-09): `index.html` now preconnects to wsrv.nl; every car-photo
  upload path shrinks to 1200px via `compressListingPhoto` (src/utils/compressImage.js)
  so weserv pulls a small original; the car-page lightbox goes through cdnImg.
  Still open: the third-party dependency itself (owner decision: Supabase Pro
  image transforms vs Vercel image optimization vs keep weserv).
- [ ] **MPERF-4 (LOW): View still runs a LATERAL join + subquery per row.**
  `public_car_listings` LEFT JOIN LATERAL stock_units (puspakom dates) executes
  per row even though the marketplace CAR_FIELDS never selects those columns
  (~75 buffers, 24 loops in the plan). Negligible at 42 rows but will scale badly.
  Consider splitting a lean marketplace view (no LATERAL/no per-row subqueries)
  from the detail view, or denormalizing seller_role/puspakom onto car_listings.

#### Bundle audit follow-up (2026-08-15)

Method note for whoever picks these up: measured with a static import-graph walk
from `src/main.jsx` (follows local static imports, stops at `import()` boundaries)
plus per-file `gzip -9`. A real `vite build` was NOT possible in the web session —
`npm ci` 403s on `cdn.sheetjs.com` (the ACT-8 xlsx pin) and `npm install` is
sandboxed. Re-measure with a real build before trusting absolute numbers; the
rankings are sound, but gz-of-source overstates JS (it minifies further) and is
accurate for JSON (it does not).

- [x] **MPERF-5: Entry-bundle dead weight** — DONE (2026-08-15). Entry graph went
  52 modules / 448 KB source → 43 / 328 KB. Five things: (1) only the `en` locale
  is bundled now, `ms.json` is a chunk fetched when Malay is active (16 KB gz, the
  single biggest item and an exact saving since JSON does not minify); (2) CarCard
  made lazy at `BodyTypeCarousel` + `SavedCarsPanel` — it had re-entered the entry
  bundle through those two side doors after MPERF-1 removed the HomePage route;
  (3) `LegalModal` lazy in `ConsentBanner` AND `ContactGate` (the latter is the one
  that mattered — it is reachable from every car card); (4) `GoogleOneTap` behind a
  build-time env gate, it was shipping only to return null; (5) deleted the mount of
  a second, entirely unused toast system. NOT yet browser-tested — needs a staging pass.
- [x] **MPERF-6 — CLOSED AS WON'T-DO (owner decision, 2026-08-16). Do not re-open this
  as a perf item; the premise was wrong.** The original entry said ShowroomCard and
  CarCard are "two implementations of one job" to be collapsed. Reading both files says
  otherwise:
  - `ShowroomCard` is a **horizontal row** (`flexDirection:'row'`, 38%/max-210px image
    column, min-height 190px) — built for the marketplace list.
  - `CarCard` is a **vertical tile** (`flexDirection:'column'`, image on top + `cc-body`)
    — built for carousels and card grids.
  They are two LAYOUTS, not two implementations. Merging them yields one component with
  a layout branch — no code removed, and every consumer of both inherits a shared
  regression surface.
  FEATURE DELTA runs one way. CarCard has, ShowroomCard lacks: reserved banner, listing-age
  labels, market price band (below/fair/above), VERIFIED badge, high-value financing
  threshold, `useCompare` integration (ShowroomCard takes compare via props), responsive
  `cdnSrcSet` (ShowroomCard uses a single fixed 480px `cdnImg`), compact mode, subdomain
  theming. Collapsing onto ShowroomCard DROPS those from 6 surfaces incl. the storefront;
  collapsing onto CarCard makes the marketplace grid heavier (opposite of the goal) and
  needs a horizontal mode built.
  FACTUAL CORRECTION: the original entry claimed CarCard "also drags ContactGate +
  GradeBadge" as a differentiator. ShowroomCard imports BOTH (`ShowroomCard.jsx:5`, `:11`).
  That differentiator does not exist.
  PERF PREMISE ALREADY SPENT: the duplication on the marketplace route is real
  (MarketplacePage grid = ShowroomCard, BodyTypeCarousel on the same route = CarCard), but
  MPERF-5 already made that CarCard `lazy()`. It is a below-fold chunk, NOT entry-bundle
  weight — the "~17 KB gz on one route" figure counts a chunk MPERF-5 deliberately deferred.
  DECISION (owner, 2026-08-16): leave the two as-is — they are correctly separate
  components serving different layouts, and keeping them costs nothing now that CarCard
  is lazy on the marketplace route. The alternatives considered and rejected were
  (a) porting CarCard's features into ShowroomCard + adding a vertical mode so the
  carousels could drop CarCard, and (b) a blanket merge into one component with a layout
  branch. Both traded real regression risk across 6 surfaces for no bundle saving.
  LESSON for future audits: "two components doing the same thing" needs a layout/feature
  diff before it is filed as duplication — and a lazy-loaded chunk is not entry-bundle
  weight, so do not price it as though it were.
- [x] **MPERF-7: dead radix toast files — DONE (2026-08-16).** Deleted
  `src/components/ui/toast.jsx`, `src/components/ui/toaster.jsx`, `src/hooks/use-toast.js`
  and dropped `@radix-ui/react-toast` from package.json + package-lock.json (lockfile
  regenerated with `npm install --package-lock-only`, which works even though a full
  `npm ci` still 403s on the cdn.sheetjs.com xlsx pin). Also deleted
  `src/components/CarCardMarket.jsx` — a THIRD card component (141 lines) with zero
  importers that the MPERF audit missed entirely. Verified: sonner remains the only toast
  system and its `<Toaster>` is still mounted (`App.jsx:121`); the only surviving textual
  references are a stale diagram label (`MindMapPage.jsx:484`) and an inert name-map entry
  in `tools/install-missing-components.js:26` (that tool only acts on names that are
  actually imported, so it cannot resurrect the files). NOT lint/build-verified — no
  `node_modules` in the web session; the change is pure deletion of zero-importer files.
- [ ] **MPERF-8 (MED): framer-motion sits on the storefront critical path for two
  trivial animations.** It enters the HomePage chunk via `Header.jsx` (the mobile
  menu panel, gated on `mobileOpen`) and `StickyWhatsAppButton.jsx` (one button
  fade) — nothing else in that graph uses it. That is the whole `vendor-motion`
  chunk (~35 KB gz) for a drawer transition and a fade, both of which are plain CSS.
  Either convert both to CSS transitions and drop the dependency from these two
  components, or lazy-load the drawer. Check the other framer-motion users
  (`CarGallery`, `CalculatorPage`, `FinancingCalculator`, `AmortizationSchedule`,
  `CalculatorInfoSection`) before removing the dep outright — they are all on lazy
  routes, so they can keep it.

### SALESMAN LITE — routing / back-button UX

- [x] **LITE-2: Make each Salesman Lite tab its own route (fix back/swipe = logout)** —
  DONE (2026-08-09). `SalesmanLite.jsx` tabs are now real routes: added
  `/salesman-lite/:tab` in App.jsx; `activeTab` is derived from `useParams()` and
  `setActiveTab` navigates, so every tab switch pushes a history entry and Back/swipe
  returns to the previous tab. Also fixed the second half of the bug — `LoginPage.jsx`
  post-auth redirects now use `window.location.replace()` (via a `go()` helper) instead
  of `window.location.href =`, so `/login` no longer sits in history and backing out of
  the first tab exits cleanly instead of re-showing sign-in.
  FOLLOW-UP: Premium done (PREM-3, 2026-08-22b) — `SalesmanPremium.jsx` now routes
  per-tab the same way. Still open: `Salesmanpanel.jsx` (linked-salesman panel) has
  the same single-route `useState("dashboard")` smell, not yet fixed. Also confirm
  `AuthCallbackPage.jsx` (Google/OAuth) redirect uses `replace()`.

### SALESMAN LITE — account deletion (self-service)

- [x] **LITE-3: Delete-account flow (soft delete + 30-day grace)** — DONE (2026-08-09).
  Settings → Danger Zone "Delete account" (typed-DELETE confirm modal) calls the new
  `delete-account` edge function, which flips the caller's own profile to
  `account_status='deleted'` + `is_active=false` + `deleted_at=now()` (solo salesman
  only; linked salesmen are dealer-managed and blocked). Listings drop from the
  marketplace immediately (`public_car_listings` now excludes deleted owners) and the
  public mini page hides (get_salesman_by_slug already filters `is_active`). Logging back
  in within 30 days shows a Reactivate gate that clears the flags. A daily cron
  (`purge-deleted-accounts-daily`, 02:30 UTC) + the `purge-deleted-accounts` edge
  function hard-delete the auth user after 30 days. Prereq shipped: hardened the
  `NO ACTION` FKs to `profiles.id` (owned data → CASCADE, attribution pointers → SET NULL)
  so the purge — and the existing admin delete in `invites` — cascade cleanly.
  New column: `profiles.deleted_at`.

### FEATURE ROADMAP — ranked by priority + ROI

#### TIER 1 — Core revenue intelligence (highest ROI, justify RM5k/month)

- [x] **NEW-1: Real per-unit gross profit** — DONE. P&L modal restructured into Front End (vehicle) and Back End (F&I/add-ons) sections. Front gross = sale price − purchase − recon − services − commission − handover processing. Back gross = add-on revenue − add-on cost. Both labelled clearly; total gross shown at the bottom. fetchPnl now computes frontGross + backGross separately.

- [x] **NEW-2: Auto-create customer record on "won" + seed handover** — DONE. `auto_create_customer_on_won` trigger upgraded: now also captures buyer IC + email into the customers row, AND pre-seeds the full Malaysian post_sale_tasks handover checklist (8 steps, B7 auto-NA when not financed) the instant a lead hits won/closed_won. Idempotent via NOT EXISTS + UNIQUE(lead_id, step_key). Frontend lazy-seed kept as fallback for pre-existing won deals.

- [x] **NEW-3: Car intake / procurement workflow** — DONE. StockTab "Add Stock" form reorganised into two sections: Procurement (price, date, source, recon est., asking price) and Inspection & Compliance (encumbrance status with plain-English labels, Puspakom B5/B7 dates with fee hints). Added a green intake checklist reminder (physical inspection, geran sighted, keys, service history, photos) so nothing gets forgotten on day one.

#### TIER 2 — Retention + accuracy (builds on Tier 1)

- [x] **NEW-4: Customers panel — post-sale lifecycle per customer** — DONE. CustomersTab now fetches post_sale_tasks per lead and shows a handover progress bar (% done) in a new column. Service packages (NEW-9) inline expanded rows also added — "N service pkgs" link expands per customer, "+ Pkg" button adds a new package inline with name/visits/validity/price. Visit log button decrements remaining visits.

- [x] **NEW-5: Connect handover costs to per-unit P&L** — DONE. StockTab P&L modal (`fetchPnl`) now fetches post_sale_tasks for the listing, sums cost of all non-NA steps (Puspakom B5/B7 + JPJ + road tax etc.), deducts it from net P&L, and shows a "Handover processing" cost line. Matches the handover board's processing-cost total logic.

- [x] **NEW-6: Road tax & insurance renewal reminders** — DONE. `expiry-reminders` edge function deployed (v2, verify_jwt=false for cron). Checks all customers daily at 00:00 UTC (8am KL); fires dealer_notifications at 30-day and 7-day marks for road tax and insurance expiry. 24-hour dedup guard prevents repeat alerts.

#### TIER 3 — Stickiness + operations (medium value, lower complexity)

- [x] **NEW-7: Overdue handover step reminders** — DONE. Same `expiry-reminders` edge function also handles overdue post_sale_tasks: finds pending/in_progress steps where due_date < today, inserts dealer_notifications AND salesman_notifications (if lead has a salesman). 24-hour dedup. Cron runs daily 00:00 UTC.

- [x] **NEW-8: Fix document email delivery** — DONE (2026-08-05). `RESEND_API_KEY` + `RESEND_FROM_EMAIL` edge secrets set and `old-domain` verified as a Resend sender; the "Send to buyer" button on issued documents now delivers. (ENT-14 unblocked.)

- [x] **NEW-9: Service package tracking** — DONE. `service_packages` table created (dealer_id, customer_id, lead_id, package_name, total_visits, used_visits, valid_months, sold_price, sold_at, expires_at generated column). RLS policy attached. UI in CustomersTab: expand per customer to see packages with visit progress bars; "+ Pkg" inline form; "Log visit" button decrements remaining visits in real-time.

#### TIER 4 — High complexity, longer-term

- [ ] **NEW-10: Workshop module** — Full job card system: service job per vehicle, parts used, labor hours, technician assigned, cost vs. quote, completion status. Parts inventory per VIN/plate. Service history timeline. High build cost but transforms ShiftOS into a full aftersales DMS.

- [ ] **NEW-11: AI car briefing on marketplace search (TikTok-style summary card)** —
  FUTURE BUILD (owner: not now, capture the vision). When a buyer searches the Drevo
  marketplace (e.g. "bmw m4 g82 csl 2024"), render an AI summary card BELOW the search
  bar and ABOVE the showroom results — like TikTok's "Summarised by AI" card in the
  reference screenshot. Owner scope = "full clone + better insights". Insights the card
  must cover:
    1. General car knowledge — engine/output, 0–100, body style, who it's for, key specs.
    2. **Our database** — how many of this exact car Drevo has in stock, from RM X, avg
       mileage, at N dealers, with a CTA into the already-filtered showroom results.
    3. **Market price** — typical MY market range for that model/year/variant, so the
       buyer can judge if a listing is fair.
    4. **Ownership costs** — road tax (by engine CC, official JPJ scale), insurance
       estimate, expected servicing/running cost band.
    5. **Investment view** — is it a good buy / does it hold value (depreciation trend,
       demand, collectibility for cars like the CSL).
    6. Sentiment card (positive/negative %, TikTok-style) — owner wants the full clone.
  BUILD DISCIPLINE (non-negotiable for accuracy — this is a big-ticket purchase, wrong
  numbers = liability + lost trust):
    - GROUND every hard number. Stock count / price / mileage / dealer count come from a
      real `car_listings` query, NOT the LLM. Road tax comes from the official CC scale
      (deterministic calc, not generated). The AI writes the narrative; facts are fed in.
    - Sentiment %s and "good investment" claims MUST be grounded on real signal (scraped/
      sourced review + resale data), not free-form model opinion — otherwise the card
      fabricates confidence. If that data isn't available at build time, ship those two
      sections LAST or gate them; do not let Claude invent them. Frame market/ownership
      figures as estimates.
    - CACHE HARD: normalize the free-text query to a canonical make/model/variant/year
      key; cache generated summaries in a table with a TTL (~30–90d). 2nd search of the
      same car = cache hit, not a paid API call. Without this, every search is billable.
    - The query→canonical-car NORMALIZATION step is the hard part (drives both cache hits
      and matching real listings) — prototype it first, on its own.
    - Reuse the existing `ai-proxy` edge function + prompt-injection-hardened system
      prompt (treat any listing text as untrusted). Slots into `src/pages/HomePage.jsx`
      search flow. Mobile-first card (test at 375px), dark marketplace theme.

---

### DEALER SUBDOMAIN PERFORMANCE AUDIT (2026-06-07) — ranked by impact

- [x] **CRIT-0 (CRITICAL, FOUND MID-AUDIT — FIXED): Anonymous visitors got "This dealer page doesn't exist" on every subdomain** — root cause of the "very slow" perception: migration `rebuild_views_security_invoker` (2026-05-27) rebuilt `public_dealer_profiles` with `security_invoker = true`, subjecting it to `profiles` RLS. No RLS policy grants anon read on dealer profile rows (only own-profile/team/superadmin), so `useTenant()` resolved `tenant: null` for every logged-out visitor and HomePage.jsx:436 rendered the "dealer not found" page — a real customer-facing outage on every `*.old-domain` storefront for ~11 days (you didn't see it because superadmin's SELECT policy grants read on ALL profiles). DONE: added `get_dealer_profile_by_subdomain()` SECURITY DEFINER RPC (migration `add_get_dealer_profile_by_subdomain_rpc`, mirrors the existing `get_salesman_by_slug`/`get_dealer_profile_by_id` "Option B" pattern — narrow lookup by exact key, no broad anon SELECT policy reopened); switched `useTenant.js` to call the RPC instead of querying the view directly. Verified returns correct row as `anon` role.
- [x] **PERF-1 (CRITICAL): RLS policy bloat on car_listings/profiles** — DONE: RLS helper functions (`get_my_dealer_id`, `is_active_salesman`, `is_superadmin`, `is_platform_admin`, `get_my_role_and_dealership`) were `VOLATILE` despite being pure `auth.uid()`-keyed reads, preventing planner caching and forcing per-row re-evaluation. Migration `mark_rls_helper_functions_stable` marks them `STABLE` (confirmed remaining `VOLATILE`-named functions are real mutations and correctly left alone). Measured: dealer-scoped listings query went from ~70ms+ planning overhead to **2.88ms planning / 1.6ms execution**.
- [x] **PERF-2 (CRITICAL): Listings/hero queries wait on full tenant resolution** — DONE. Added `get_dealer_id_by_subdomain` SECURITY DEFINER RPC; HomePage fires it on mount into `fastDealerId` (HomePage:198-203) and the listings fetch gates on `fastDealerId` rather than the full tenant resolve (:250). HeroCarousel uses the same RPC.
- [x] **PERF-3 (HIGH): Triple-redundant dealer-profile fetch** — DONE. HomePage no longer does its own profile fetch; uses `tenant?.whatsapp_number` directly (HomePage:1508).
- [x] **PERF-4 (MEDIUM): Redundant per-row dealer join in listings query** — DONE. `useJoin = !dealerId || !tenant` skips the per-row dealer join on storefronts (every row is the same dealer, already in tenant) and only keeps it for the mixed-dealer marketplace (HomePage:256-262, :275 attaches tenant client-side).
- [x] **PERF-5 (LOW): Sold-count stat delayed by flat 800ms timer** — DONE. `Promise.all([load(), fetchSoldCount()])` fires both in parallel (HomePage:302); the 800ms timer is gone.

### DEALER SUBDOMAIN STOREFRONT REDESIGN (2026-06-14) — ref: dconcept.my

Audit summary: storefront is brochure-first not inventory-first; carries fake
stats (hardcoded 4.9 star / RM0 consultation), default testimonials, and a
ShiftOS "For Dealers" self-promo block rendered on the dealer's own customer
site; About (about_text) and logo (site_logo_url) are stored but never rendered;
no location/map/hours, no real reviews, no on-site finance/trade-in tools.

- [x] **SF-1: Car-card status banner** — DONE. `CarCard.jsx` (shared by marketplace +
  storefront) shows a "JUST ARRIVED" pill and a "RESERVED" corner banner driven by
  `status==='reserved'`. Detail-page status line not added (was optional).
- [x] **SF-2: Auto-reserve from lead lifecycle (public view)** — DONE. DB trigger
  auto-sets `car_listings.status='reserved'` when a lead with a linked car advances
  to `deposit_taken`; reverts to `available` on `lost`; never clobbers `sold`.
- [x] **SF-2b: Reserved-by attribution** — DONE. DB: `car_listings.reserved_by` (FK
  profiles) + `reserved_at`; `sync_car_reservation_on_lead_stage` trigger stamps
  `reserved_by=NEW.salesman_id` + `reserved_at=now()` on deposit_taken and clears both
  on lost/closed_lost; existing reserved cars backfilled. The public_car_listings VIEW
  was deliberately NOT changed — it is anon-readable, so exposing the name there would
  leak staff names to public visitors (violates the constraint). Name is shown only on
  authenticated surfaces: AnalyticsTab listings grid Reserved badge (desktop + mobile,
  mapped via salesmen list), LeadGridCard chip + LeadDrawer Car-of-Interest tag (dealer
  pipeline), Salesmanpanel lead card ("Reserved by you"). Trigger verified by test.
- [ ] **SF-3: Inventory-first storefront restructure** — PARTIAL. Already done: About
  text renders on storefront (HomePage:919-938), "For Dealers" self-promo gated to
  marketplace-only (:1326), 4.9-star fake stat removed, fake "RM 0 / Free Consultation"
  stat removed (stats strip now 2 real cells: In Stock + Cars Sold). Default testimonials no longer
  fall back on storefronts (subdomain shows real reviews or the section is hidden
  entirely). Contact/location block DONE (2026-08-03): storefront "Visit Us" card
  shows the full street address with a Google Maps "Get Directions" link (no API
  key — a maps-search URL built from the address) + a new Opening Hours card;
  dealer logo already renders in the storefront header (RF-1). Settings gained a
  Street Address (location) editor + multi-line Business Hours field; new
  profiles.business_hours column + get_dealer_profile_by_subdomain RPC recreated to
  return it (grants restored, verified as anon). STILL OPEN (both optional):
  1. (Optional) Google reviews integration — pull live reviews via Google Places
     API (needs Maps Platform API key + per-dealer place_id + edge-function proxy).
  2. (Optional) demote hero carousel + add on-page inventory search/filter; detail
     page can adopt dconcept.my framed gallery + status+code line + clean spec grid.

### DEALER DASHBOARD UX/BUG AUDIT (2026-06-07) — all DASH-1..9 shipped

Note: send-telegram, invites, ai-proxy and create-salesman edge functions have
the same `baggage`/`sentry-trace` CORS header fix applied in source (DASH-5) but
are NOT yet redeployed — only send-document was redeployed (the reported blocker).
Redeploy the other four when convenient to prevent the same Sentry preflight issue.

### PUBLIC CAR DETAIL PAGE (CarDetailPage) — engagement backlog

- [x] **CDP-COMMENTS: Comments / Q&A on listings** — DONE (2026-08-03).
  `src/components/comments/CommentsSection.jsx` renders a threaded Q&A block under
  Reviews on CarDetailPage (both mobile + desktop layouts). New `listing_comments`
  table (listing_id, dealer_id, author_id, author_name, body, parent_id, status,
  created_at) with RLS: public read of visible rows, authenticated own-write, dealer
  moderation via get_my_dealer_id(); dealer_id stamped by a BEFORE INSERT trigger so
  it can't be spoofed. Reply from the listing's dealer account gets a Seller badge
  derived from the author id (tamper-proof). Delete-own + honest empty state.
  DELIBERATE scope choice: posting is AUTHENTICATED-ONLY (no anonymous writes) — this
  removes the spam surface so it ships without the Turnstile CAPTCHA (ACT-10). Follow-
  ups when ACT-10 lands: allow anonymous captcha-gated posting, a report/flag path,
  and a dealer moderation queue in the dashboard (hide is possible via RLS today but
  has no UI yet).
- [x] **CDP-REVIEWS: Buyer reviews / ratings** — DONE. `reviews` table + RLS live;
  `src/components/reviews/ReviewsSection.jsx` (rendered on CarDetailPage) does
  logged-in buyer reviews, star rating, live average/count, one-review-per-buyer
  upsert, and an honest "No reviews yet" empty state (no fabricated defaults).
  OPTIONAL future enhancement (not blocking): a `verified_purchase` flag tied to
  a won deal to show "verified" stars — deliberately omitted for now, and the
  component is honest that reviews are not purchase-verified.

### INFRASTRUCTURE & APP-STORE READINESS AUDIT (2026-08-15)

Scope: infra rating + "do we need load balancing" + what it takes to ship on the App
Store / Play Store later. Verified against LIVE state (Supabase MCP advisors, `pg_indexes`,
`pg_stat_user_tables`, Vercel project API), not from memory.

**Headline: there is nothing to load-balance.** Vercel and Supabase both autoscale their
own compute — there is no LB for us to configure and no need for one. The real ceiling is
the Supabase PLAN TIER: the Supabase org (still under the old name) is on **free** (nano compute, `max_connections=60`,
no read replica, no autoscale). Live now: 43 MB DB, 14 open connections, biggest table
`analytics_events` at 6,847 rows. Current scale is trivial; the constraint only bites when
mobile traffic patterns (background refresh, push-triggered opens) land. That is a
"upgrade the box" problem, not an architecture problem — do NOT build sharding/LB/queueing
for it.

Verified benign (do not re-audit): the 3 `rls_enabled_no_policy` INFO lints
(`auth_login_throttle`, `ops_alert_state`, `plan_config`) are correct-by-design — all three
are server/SECURITY-DEFINER-only tables, and `plan_config` is mirrored client-side as a
plain JS file (`src/utils/planConfig.js`), never queried. RLS-on + zero-policies = deny-all
to the client, which is the intent.

#### DB scale debt (from Supabase advisors — real counts, all currently harmless at 43 MB)
- [x] **INFRA-2: Drop duplicate indexes** — DONE (2026-08-15). Two identical index pairs
  were costing double write amplification for zero read benefit: `leads`
  {`idx_leads_dealer_stage`, `leads_dealer_stage_idx`} and `deal_products`
  {`deal_products_dealer_id_idx`, `idx_deal_products_dealer_id`}. Dropped the redundant
  one from each pair (kept the `idx_`-prefixed name for consistency).
- [x] **INFRA-3: `auth_rls_initplan` — DONE (2026-09-06).** Two migrations:
  `20260906b_rls_initplan_hot_tables` (47 policies on `car_listings`, `leads`,
  `appointments`, `salesman_notifications`, `whatsapp_enquiries`) and
  `20260906c_rls_initplan_remaining_tables` (the other 64 tables). Every call is
  now wrapped as `(select fn())`, so it is an InitPlan evaluated once per query
  instead of once per row scanned.
  Final state, measured not assumed: **188 of 215 policies carry one of these
  calls, 0 are left unwrapped, 0 got double-wrapped**, and the
  `auth_rls_initplan` class has disappeared from the Supabase performance
  advisor entirely (what remains there is `multiple_permissive_policies` 141,
  `unindexed_foreign_keys` 67, `unused_index` 32 — INFRA-4 and INFRA-5).
  CORRECTION to the original entry, kept because the undercount is the lesson:
  it counted only the 118 unwrapped `auth.uid()` calls. The expensive ones were
  the SECURITY DEFINER helpers — `get_my_dealer_id()` (78), `is_superadmin()`
  (22), `auth.jwt()` (7), plus `is_active_salesman` / `is_linked_salesman` /
  `salesman_under_listing_limit` — because each is a `profiles` READ, once per
  row. ~225 call sites in total.
  Safety: row counts visible to a dealer, a linked salesman, a standalone
  salesman, a buyer and `anon` were captured across 25 tables before and after
  and diffed byte-for-byte — identical, so no policy's meaning moved.
  **The five hot tables are excluded from the second migration on purpose:**
  the regex matches the inner call of an already-wrapped expression, so
  re-running it over them would nest a second `(select ...)`. Reversal, if ever
  needed, is stripping the wrapper — which is why no backup table was kept.

- [ ] **INFRA-4 (MED at scale): `multiple_permissive_policies` — 150 instances.**
  `profiles` (24), `car_listings` (19), `leads` (18), `appointments` (12),
  `loan_applications` (10). Every redundant PERMISSIVE policy on the same table+action is
  OR'd and evaluated per row, so they multiply RLS cost. Consolidate overlapping policies
  per (table, role, action). Pairs naturally with INFRA-3 — same tables, same test pass.
- [ ] **INFRA-5 (LOW, deliberately deferred): 62 unindexed foreign keys.** DO NOT bulk-add
  all 62 — that is cargo-culting the linter. Live row counts say every flagged table is
  tiny (`lead_activities` 196, `leads` 130, `appointments` 88, `car_listings` 69,
  `workshop_jobs` 0 — that module isn't built). Postgres seq-scans these faster than an
  index scan, and the advisor ALREADY flags 27 `unused_index` — adding 62 more makes write
  amplification and advisor noise worse today for zero read benefit. TRIGGER TO REVISIT:
  when `leads` or `lead_activities` clears ~10k rows, or the advisor starts reporting real
  seq scans on them. Then add only the hot-path ones: `leads.car_listing_id`,
  `lead_activities.dealer_id`, `appointments.car_listing_id`, `salesman_listings.listing_id`
  (the composite UNIQUE(salesman_id, listing_id) does NOT cover a listing_id-only lookup —
  wrong leading column).
- [ ] **INFRA-6 (REVIEW, not a fix): 2 `security_definer_view` ERRORs** — `public_car_listings`
  and `public_dealer_profiles`. These are DELIBERATE (CRIT-0: anon marketplace read without
  reopening a broad anon SELECT policy on `profiles`) and must stay. But SECURITY DEFINER
  views bypass RLS entirely, so a future `ALTER TABLE car_listings/profiles ADD COLUMN`
  can silently start exposing that column to anonymous visitors. ACTION: do a one-time
  column-by-column review of what each view selects, and add a standing rule — after ANY
  column added to `car_listings` or `profiles`, re-check both views. (This is the same
  discipline CLAUDE.md already requires for keeping `public_car_listings` updated; it needs
  a SECURITY note attached, not just a "remember to add the column" note.)
- [ ] **INFRA-7 (LOW): `car_listings` carries 20 indexes on 69 rows.** Clearly built for the
  marketplace filter paths (brand/year/price/state/body_type/trgm partials) so most will
  earn their keep at scale — but every one is write cost on every listing insert/update
  today. Re-check against the `unused_index` advisor once there is real marketplace traffic
  and drop whatever never gets scanned.
- [x] **INFRA-8: Edge rate limiter VERIFIED WORKING (was ACT-11, closed 2026-08-15).**
  The Upstash limiter in `middleware.js` protecting the 6 public API routes is live in
  production. Env vars were correct and present all along; no change was needed.
  **How it was proven, and the trap to avoid repeating:** the obvious probe — burst requests
  at a protected route and expect a 429 — **gives a FALSE NEGATIVE from any cloud/agent
  session.** The limiter keys on `x-forwarded-for`, and Vercel's fetcher
  (`web_fetch_vercel_url`, the only way out when the agent proxy 403s both `old-domain` AND
  `*.vercel.app`) rotates source IPs, so every request lands on its own counter and NOTHING
  ever trips. 26 probe requests across `/api/waitlist`, `/api/booking` and `/api/enquiry`
  returned 26x 405 / zero 429 — which reads exactly like a dead limiter but is not.
  **The reliable test is the Upstash Usage counter, not the response codes:** note COMMANDS
  before, fire a burst, refresh. Measured: 193 → 249 (+56 commands for 11 requests, ~5 per
  `limit()` call = the sliding-window Lua footprint) and STORAGE 0 B → 136 B as the `rl:*`
  keys materialised. That is proof the middleware reached Redis.
  Corollary: real users have stable IPs, so production IS protected even though a cloud
  probe cannot demonstrate it. Do NOT "fix" a non-existent fail-open based on 405s alone.
  Also do NOT trust the Upstash **Data Browser** for this — sliding-window keys carry a TTL
  equal to the window (60s for booking, 300s for waitlist), so it reads empty minutes later
  regardless of whether the limiter works. Usage counters are cumulative and TTL-proof.
  Still true and worth keeping: a MALFORMED value (e.g. the surrounding double quotes from
  the Upstash console's `.env`-style Connect snippet pasted into Vercel's UI, which does not
  strip them) fails CLOSED with 500s on all six endpoints — so a 500 on `/api/enquiry` or
  `/api/whatsapp-lead` means a bad env VALUE, not a handler bug. Vercel env vars are also
  scoped per environment (Production must be ticked) and need a redeploy to reach a running
  deployment.

#### Mobile / app-store readiness
Reality check: the PWA foundation is genuinely good — `vite.config.js` VitePWA is carefully
configured (manifest, 192/512 icons, standalone, deliberate `registerType:'prompt'` +
globIgnores to dodge the stale-SW blank-page trap), and `PrivacyPage.jsx` / `TermsPage.jsx`
already exist (both stores require them). Android via a Trusted Web Activity would work
close to as-is. iOS will NOT accept a bare WebView wrapper (App Review guideline 4.2,
"minimum functionality"). The items below are what actually stands between us and a
native build.

- [x] **PWA-1: installability pass — DONE (2026-08-16).** The manifest and service
  worker were solid, but nothing in the app ever invited an install and iOS had no
  icon. Shipped: (a) `index.html` gained `apple-touch-icon` (iOS reads almost none of
  the web manifest for Add to Home Screen — without it iOS screenshots the PAGE and
  uses that as the home-screen icon), `theme-color`, `apple-mobile-web-app-capable` +
  `-title`, and `viewport-fit=cover`; status bar is `black` not `black-translucent`
  on purpose, since translucent extends the webview under the notch and would need a
  safe-area audit of every panel. (b) manifest gained `id: '/'` (pins install
  identity — without it the identity derives from `start_url`, so changing start_url
  later would orphan existing installs), `scope`, `lang`; `orientation` left unset on
  purpose because the wide stock/P&L tables are better in landscape on a tablet.
  (c) new `InstallPrompt` — Android via `beforeinstallprompt`, iOS Safari via a
  Share-sheet hint, 30-day snooze on dismiss, suppressed in in-app webviews
  (FB/IG/TikTok cannot install). Scoped to the authenticated panels ONLY, the inverse
  of ConsentBanner's gate: install is worth real money to a daily dealer/salesman user
  and ~nothing to a marketplace buyer, so the public surfaces stay clean. Verified:
  lint + build clean, precache still excludes `index.html`/`index-*.js` (stale-SW
  guard intact), 375px screenshot, entry bundle +0.75 kB gzip with the card split into
  its own lazy chunk.
- [x] **PWA-2: offline fallback page — DONE.** `runtimeCaching` entry matching
  `request.mode === 'navigate'` with handler `NetworkOnly` plus a `handlerDidError`
  plugin returning `caches.match('/offline.html')` (`vite.config.js`), precached via
  `additionalManifestEntries` with revision pinned to `pkg.version`. index.html stays
  network-fresh; only a genuine network failure on a real navigation gets the fallback.
  Verified in a real build: `/offline.html` shows up in the generated precache list and
  the navigate route registers exactly as intended; the stale-`index.html` guard
  (globIgnores) is untouched. Also added `OfflineBanner` (mounted in `App.jsx`,
  `src/components/OfflineBanner.jsx`) for the more common case this alone doesn't
  cover — losing connectivity mid-session inside the SPA, where no navigation ever
  happens so the service-worker fallback never triggers. It listens for
  `online`/`offline` and shows/auto-hides a small top toast; no dismiss button, it
  disappears on its own once `navigator.onLine` flips back.
- [ ] **PWA-3: icon does not match brand (design decision needed).** `pwa-512x512.png`
  is the logo on a WHITE background, but the manifest declares
  `theme_color`/`background_color: #080C14`, so the Android splash renders a white
  icon block on near-black. The logo does sit inside the maskable safe circle, so
  `purpose: 'any maskable'` is fine as-is. Deliberately not changed — regenerating a
  brand asset is your call, not a silent refactor. Options: (a) leave it, (b) re-cut
  the icon on the #080C14 background, (c) set `background_color` to white so the
  splash matches the icon.
- [ ] **AUTH-1 (ACTION NEEDED FROM YOU — 2 minutes in the Supabase dashboard):
  paste the new reset-password email template.** `email-templates/reset-password.html`
  is written and matches `confirm-signup.html`. It is NOT live until someone
  pastes it into Supabase Dashboard -> Authentication -> Email Templates ->
  "Reset Password" (subject: `Reset your Drevo password`). Nothing in the repo
  can apply it — Supabase serves auth email from project settings, not from here.
  STILL LOOKS LIKE PHISHING UNTIL TWO SETTINGS CHANGE, and no template can fix
  either: (a) Authentication -> SMTP Settings needs custom SMTP (Resend, from
  no-reply@old-domain) to kill the "via supabase.io" sender line; (b) the href
  stays `<project-ref>.supabase.co/auth/v1/verify?token=...` until a custom auth
  domain (paid Supabase add-on) makes it `auth.old-domain`. The template explains
  the unfamiliar domain in the fallback block rather than hiding it.
  UPDATE 2026-10-09: owner set up custom SMTP through Resend and confirmed a test
  signup email arrives from "ShiftOS", so (a) is DONE. Still open: paste the template,
  and (b) the supabase.co link (paid custom auth domain).
- [ ] **MOBILE-1 (CODE DONE, NOT SHIPPED — blocked on a staging auth test):
  migrate auth to PKCE.** The RESET-PAGE RACE FIX that testing this uncovered has
  been SPLIT OUT and shipped to prod on its own — it was a live bug with or
  without PKCE — so this entry is now only about the flow switch itself.
  Written and building on branch `claude/pkce-auth-flow`: `flowType: 'pkce'` in `src/supabaseClient.js`, plus
  the recovery-detection fix it forces. `ResetPasswordPage.jsx:74` detected a
  password reset by looking for `type=recovery` in the URL; PKCE sends `?code=`
  with no type at all, so that check falls through to `redirectByRole` and the
  user is bounced to their dashboard with no way to set a password. It now also
  accepts `flow=recovery`, a marker added to the reset links requested at
  `LoginPage.jsx:206` and `BuyerAuthPage.jsx:164`, and keeps the `type=recovery`
  check so links already sitting in inboxes (and the edge-function
  `generateLink` emails, which stay implicit) still work.
  DELIBERATELY HELD BACK FROM PROD: this changes how every password reset,
  magic link and Google sign-in completes, and a mistake locks people out of
  their own accounts. It cannot ship on a code read. Before merging, click
  through all five on the Vercel preview: signup confirm, magic link, Google,
  password reset, cross-subdomain handoff.
  KNOWN BEHAVIOUR CHANGE, not a bug: the PKCE verifier lives in the requesting
  browser's local storage, so a reset link must be opened on the device that
  asked for it. Cross-device reset worked under the implicit flow and will not
  after. The expired-link copy on that branch names it as a cause.
- [ ] **MOBILE-1 (SHIPPED THEN REVERTED SAME DAY — read this before retrying):
  migrate auth to PKCE.** Shipped as #369, reverted as #370 within the hour.
  Google sign-in on prod died with
  `?error=invalid_request&error_code=flow_state_already_used&error_description=State+has+already+been+used`
  — GoTrue's own error redirect, meaning the one-time PKCE code was exchanged
  TWICE. Under the implicit flow a double-parse of the URL is harmless, which is
  why this never showed up before.
  RULED OUT already, do not re-check: `platformClient` (`detectSessionInUrl:
  false`) and `supabaseAuthLinks` (same) — only the main client consumes the URL.
  PRIME SUSPECT, unverified: `AuthCallbackPage.jsx:47` builds its post-login
  destination as `u.pathname + u.search + u.hash` — it PRESERVES the query
  string. If `?code=...` survives into a hard navigation, the client re-inits on
  the next page and exchanges the same code again. Check that first; it is the
  only place in the callback that carries `search` forward.
  ALSO WORTH CHECKING: whether the OAuth `redirect_to` is `/auth/callback` at
  all — the error landed the user on `/login`, and `AuthCallbackPage`'s own error
  branch writes `/login?error=auth_failed`, which is NOT what appeared. So the
  redirect came from GoTrue directly, which means the flow's redirect_to may not
  be what we think it is.
  DO NOT retry this by flipping `flowType` and pushing. Reproduce the double
  exchange on staging first with the network tab open, and confirm exactly one
  POST to `/token?grant_type=pkce` per sign-in.
  WHAT WAS RIGHT AND SHOULD BE KEPT when this is retried: password reset must
  stay OFF PKCE (`supabaseAuthLinks`, the stateless implicit client removed in
  the revert — recover it from #369). PKCE keeps its secret in the browser that
  STARTED the flow, and on Android the reset email opens in Gmail's in-app
  browser, a different browser, so a PKCE reset link dies with "link expired".
- [x] **MOBILE-2 DECIDED 2026-09-14 — Capacitor, owner confirmed.** Foundation laid same
  session: `@capacitor/core` + `@capacitor/ios` + `@capacitor/android` (deps) and
  `@capacitor/cli` (devDep) installed; `capacitor.config.json` created (`appId:
  my.drevo.app`, `appName: ShiftOS`, `webDir: dist`); `android/` and `ios/` native
  project shells scaffolded via `npx cap add`. Both platforms scaffold cleanly in this
  Linux sandbox (no Xcode needed just to generate the iOS project skeleton — that's a
  Swift Package Manager project, not CocoaPods, in this Capacitor version) — but an
  actual buildable `.ipa` still needs a real Mac with Xcode; Android can build headless
  (`cd android && ./gradlew assembleDebug`) once the Android SDK is present, untested
  here (no SDK in this sandbox, only the JDK).
  `eslint.config.mjs` ignores added for `android/**` and `ios/**` — the native
  projects' copied-in web build (`app/src/main/assets/public`,
  `App/App/public`, both gitignored by Capacitor's own scaffolded `.gitignore`
  files) was getting linted as source and threw 492 `no-undef` errors on minified
  bundle output.
  **`appId: my.drevo.app` is PROVISIONAL — confirm before first store submission.**
  Reverse-DNS of the old domain + product name. Cheap to rename now (edit
  `capacitor.config.json` + re-run `npx cap sync`); expensive to rename AFTER the first
  App Store / Play Console listing exists under it (effectively a new app, losing any
  reviews/ranking). Also unresolved: is the store listing "ShiftOS" (the dealer OS) or
  "Drevo" (the buyer-facing marketplace brand) — the PWA manifest already conflates them
  as "ShiftOS by Drevo"; worth a deliberate call before submission, not an accretion.
  **New tracked debt:** `npm audit` now shows 3 moderate vulnerabilities
  (`@capacitor/cli` -> `uuid`, `xcode`) — devDependency, build-tool-only, same
  non-production-reachable shape as DEP-1's cleared batch. `npm audit fix --force`
  claims a fix but flags it `isSemVerMajor`, i.e. would downgrade `@capacitor/cli`.
  Left alone deliberately; revisit if it climbs to high/critical.
  **Next bricks toward an actual store submission (none started):** MOBILE-4 (CORS
  allowlist per edge function), MOBILE-5 (subdomain-tenancy-in-one-bundle decision),
  app icon/splash screen assets for native (PWA-3's icon/background mismatch applies
  here too), an Apple Developer account (US$99/yr) + Google Play Console account
  (US$25 one-time) — both owner-owned signups, a privacy policy page (stores require
  a URL, not just in-app text), and a signing keystore for Android release builds.
- [x] **MOBILE-3 — CORRECTED AND LARGELY DONE (2026-08-16).** The original entry said "no
  push notification infrastructure exists (no FCM/APNs anywhere in the repo)". That was
  wrong, and wrong in the expensive direction: **web push was ~60% built months ago, live
  on Supabase, and simply never committed to this repo.** `grep` over `src/` found nothing
  because none of it was ever in git — the DB and the deployed edge functions were the only
  record. LESSON: never conclude a backend feature "does not exist" from a repo search;
  check `list_edge_functions`, `pg_proc` and `pg_trigger` first.
  What already existed: `send-push` + `send-push-warm-leads` edge functions, the
  `push_subscriptions` table (8 rows / 2 users, all 2026-05-27), and triggers
  `trg_push_on_enquiry` / `trg_push_on_appointment`. Also note web push needs NO native
  wrapper — it does not depend on MOBILE-2, and iOS works once the PWA is installed (PWA-1).
  FOUR separate faults were keeping it dead, all now fixed:
  1. **`send-push` had never booted, not once.** `webpush.setVapidDetails()` ran at module
     scope and threw on a malformed `VAPID_PRIVATE_KEY`, killing the worker before `serve()`
     — every call returned an opaque `WORKER_ERROR`. Now wrapped in try/catch and returns
     `{error:'vapid_misconfigured', detail:...}` so the cause is visible.
  2. **Both triggers were no-ops.** They gated on `current_setting('app.anon_key')`, which
     was never set, so every enquiry/appointment hit the early return. Repointed at a new
     `public.push_to_users()` sender that reads a Vault secret.
  3. **No subscribe path existed anywhere in git history.** Added
     `src/hooks/usePushNotifications.js` + `src/components/PushToggle.jsx`, wired into
     Salesman Lite, Salesman Premium, the linked salesman panel and the dealer dashboard.
  4. **No service-worker `push` handler**, so a delivered push would have shown Chrome's
     generic "site updated in background". Added `public/push-sw.js` via workbox
     `importScripts` (NOT injectManifest — that would rebuild the precache config behind
     the two outages documented in vite.config.js).
  Also fixed while in there: `send-push` was publicly callable (verify_jwt=false, CORS `*`,
  `user_ids` straight from the body = anyone could push to any user). Now requires either
  the shared secret (servers, any target) or a user JWT (forced to self), failing closed.
  New DB objects: `public.push_to_users`, `public.get_push_secret`, `public.get_cron_edge_key`,
  triggers `trg_push_on_dealer_notification` / `trg_push_on_salesman_notification`.
  End-to-end verified 2026-08-24 — see ACT-12 (now resolved) above.

- [x] **PUSH-3 (CRITICAL, found + fixed 2026-08-16): `push_to_users` took down BOTH public
  lead-capture paths.** It passed the request body to `net.http_post` as `::text`, but pg_net
  0.20 only exposes `http_post(url, body jsonb, params, headers, timeout)`. No overload
  matched → `42883` → the whole calling transaction aborted. Because every insert into
  `salesman_notifications` / `dealer_notifications` fires a push trigger, this killed the
  public booking form (`appointments` → `notify_salesman_new_booking`) AND every WhatsApp
  enquiry (`whatsapp_enquiries` → `notify_new_enquiry`). Both returned 500; no lead reached
  any pipeline. Shipped with the push work in #278 and live for the whole window.
  Fixed: body is jsonb; plus an `exception when others` guard in `push_to_users` and in both
  `notify_push_on_*_notification` triggers so a notification failure can NEVER roll back the
  business write that triggered it. LESSON: a trigger that decorates a core write (push,
  Telegram, analytics) must be non-fatal by construction — `notify_ops_telegram` already had
  the guard, the push path did not. Check this on any new AFTER-INSERT notifier.

- [ ] **CDP-1 (LOW): `salesmanProfile.job_title` never renders.** Both salesman cards on
  `src/pages/CarDetailPage.jsx` (mobile ~:2522, desktop ~:3562) render
  `{salesmanProfile.job_title && ...}`, but the profile comes from the `get_salesman_by_id`
  RPC, whose RETURNS TABLE has no `job_title` column — so it is always `undefined` and the
  line is dead. Fix: add `job_title` to the RPC's return, or drop the line. Noticed while
  fixing the contact buttons; not touched to keep that change focused.

- [x] **CDP-2 (HIGH, fixed 2026-08-16): the Call button leaked the seller's number to
  crawlers and dialled the wrong line.** Three separate faults, all real:
  1. CRAWLABLE. `vercel.json` rewrites bot user-agents to `/api/og`, and that handler emitted
     the number as structured JSON-LD — `AutoDealer.telephone` on every car page and
     `Person.telephone` on every agent page. The UA list includes googlebot, bingbot and the
     AI scrapers (GPTBot, ClaudeBot, PerplexityBot, ia_archiver). Both fields removed, and
     `whatsapp_number` dropped from the prerenderer's dealer select since nothing uses it now.
  2. WRONG NUMBER. It dialled `whatsapp_number`, but `profiles.phone` exists and is populated
     on 13/14 sellers — and DIFFERS from the WhatsApp number on 3 of them, so those sellers
     were getting calls on the wrong line. It also read `dealer?.whatsapp_number ||
     salesmanProfile?.whatsapp_number`, so the dealer's main line beat the rep who actually
     owns the listing.
  3. HARVESTABLE. The number shipped in the page payload on load, and `get_dealer_profile_by_id`
     / `get_salesman_by_*` hand one out to anon for ANY id, with dealer ids enumerable straight
     out of `public_car_listings` — so a bot never even had to load the page.
  Fix: new `get_listing_call_number(p_listing_id)` SECURITY DEFINER RPC returns ONE number for
  ONE listing, resolving the responsible seller via `resolve_lead_salesman` (rep, else dealer)
  and preferring `phone` over `whatsapp_number`. It refuses any listing the public cannot see
  (not available/reserved, or inactive dealer) and answers 404 identically for "no number" and
  "not visible" so it cannot be used to probe what exists. Called only on tap through the new
  `/api/call-number` route, rate-limited 6/IP/min in `middleware.js`. Nothing lands in the page
  payload. Verified as anon: assigned-rep listing returns the REP's line where the old code
  returned the dealer's; sold and bogus listing ids both return null.
  NOTE: deliberately NOT gated behind a form (owner decision). A buyer tapping Call is the
  highest-intent action on the page and pre-call friction loses calls, so Call still captures
  no lead — that is intended, not a missing-lead bug.

- [x] **CRON-1: two cron jobs had never once succeeded (found + fixed 2026-08-16).**
  `expiry-reminders-daily` and `warm-leads-push` both built their auth header as
  `'Bearer ' || current_setting('app.service_role_key'|'app.anon_key', true)`. Neither GUC
  has ever been set, and in SQL `'text' || NULL` is NULL — so the entire headers value went
  NULL and the statement errored. `cron.job_run_details` showed status='failed' for every
  run. **Consequence: the road tax / insurance / overdue-handover reminder system (NEW-6,
  NEW-7) has never delivered a single notification since it shipped.** Fixed by copying the
  working token from `appointment-reminders` (the only job that was succeeding, because it
  carries a literal) into Vault as `cron_edge_key`, adding `public.get_cron_edge_key()`, and
  rebuilding both commands with `jsonb_build_object` so a null value can never collapse the
  whole object again. NOT yet verified end-to-end — next scheduled runs are 00:00 UTC
  (expiry-reminders) and 09:00 UTC (warm-leads). Check `cron.job_run_details` after those.
  WATCH: `notify-price-alerts` and `appointment-reminders` carry literal JWTs inline in
  `cron.job.command`. They work, but the token is sitting in plaintext in the job table and
  will break silently whenever it is rotated — move them to `get_cron_edge_key()` too.
- [x] **MOBILE-4 — DONE 2026-09-24.** One allowlist, `supabase/functions/_shared/cors.ts`,
  imported by all 10 browser-called functions (ai-proxy, chat-assist, send-telegram,
  send-push, invites, create-salesman, send-document, delete-account,
  import-drive-images, send-signup-reminder). Allows `capacitor://localhost` (iOS) and
  `https://localhost` (Android) — Capacitor 8 defaults, read from node_modules, not
  memory — plus `*.old-domain` and this project's Vercel previews only
  (`shift-*-shift-os.vercel.app`). Verified live: 36 requests from the DB via
  `net.http_post`, each function 401s a logged-out caller and echoes the three good
  origins, falls back to the old domain for a foreign one. Change `server.iosScheme` /
  `androidScheme` / `hostname` in capacitor.config.json and this list must change too.
  Found while redeploying, fixed: `invites` took `dealer_id` from the request body (a
  dealer could plant a manager in a competitor's dealership) and its DELETE removed any
  auth user by id; `send-document` never checked the caller belonged to the dealership.
  `send-document` repo copy was behind the deployed one (IC blur) — repo now matches.
- [x] **MOBILE-6 — DONE 2026-09-24.** `src/utils/apiUrl.js` — `apiUrl(path)` returns
  an absolute `https://old-domain/...` URL when `Capacitor.isNativePlatform()`, else the
  same relative path. Wired into all seven call sites: `CarDetailPage.jsx` (call-number,
  enquiry, booking), `WaitlistPage.jsx`, `ContactGate.jsx` (whatsapp-lead), `CarForm.jsx`
  (car-specs), `authAccountStatus.js`. An absolute call from the app is cross-origin, so
  the Vercel functions also needed real CORS: `lib/cors.js` mirrors the
  `supabase/functions/_shared/cors.ts` allowlist (MOBILE-4) for the Node runtime, added
  to all seven route handlers (`car-specs.js`'s bare `Access-Control-Allow-Origin: *`
  tightened to the same allowlist). `middleware.js` exempts `OPTIONS` from the per-IP
  rate limiter so a native POST's preflight doesn't cost a second hit against the same
  cap. Verified: `npm run lint` clean on every touched file (via the documented
  eslint-without-xlsx workaround above — `npm ci` is still blocked on `cdn.sheetjs.com`
  in this session). NOT yet verified against a real Capacitor build (no Android SDK /
  Xcode in this sandbox, per MOBILE-2) — next session with device access should confirm
  a native build can actually reach `/api/enquiry` etc. end-to-end.
- [x] **MOBILE-7 — DONE 2026-09-24 (with one known gap, read below).** Apple guideline
  5.1.1(v): any app that allows account creation must let the user START deletion inside
  the app; deactivation alone does not count (developer.apple.com/news/?id=12m75xbj).
  `delete-account` (`supabase/functions/delete-account/index.ts`) now accepts a solo
  salesman (unchanged), a self-owned dealer/owner, or a buyer — dealer-managed staff
  (manager/admin/accountant/fi_officer, a linked salesman) and superadmin still cannot
  self-delete here, matching the resolver doctrine (verified with a read-only query
  against real rows: 22 buyers + 4 dealers + 1 owner now eligible, 0 staff/superadmin
  rows wrongly included). Deployed live (v6), diffed against the deployed source first
  per the edge-function drift rule — no drift found.
  **Found and fixed a real data-loss bug before shipping this**: `chat_threads.buyer_id`
  and `chat_messages.sender_id` both `ON DELETE CASCADE`d off `auth.users`. Most buyers
  are anonymous-upgraded guests, so the 30-day purge hard-deleting a buyer would have
  silently wiped the SELLER's own copy of every conversation with them — exactly the
  landmine this file's "Deleting an anonymous user deletes the conversation" note
  warned about. Fixed in migration `20260924j_chat_survives_buyer_delete.sql`: both FKs
  are now `ON DELETE SET NULL` (columns made nullable first). Confirmed safe: the
  seller's UI renders `buyer_label`/`sender_role`, never a join through the id column,
  and `chat_thread_role()` only ever compares `buyer_id = auth.uid()` (NULL never
  matches). Applied live and verified via `pg_constraint`.
  UI added: `src/pages/SalesmanPremium.jsx` (Settings → Account → Delete Account — this
  solo-Premium account was already eligible on the backend, it just had no button),
  `src/pages/DashboardPage.jsx` (SettingsTab, gated to `role IN ('dealer','owner')` only
  — a manager/admin sharing the same Settings tab never sees the option), `src/pages/
  AccountPage.jsx` (buyer, small link at the page bottom). All three: portal modal, body
  scroll lock, type-DELETE-to-confirm, same shape as the existing SalesmanLite one.
  **Follow-up gap CLOSED same day (2026-09-24)**: ported SalesmanLite's "you're
  deleted, restore?" gate to `DashboardPage.jsx` (main component, right after the
  `!profile` loading gate, before the payment-pending gate — verified no hooks are
  declared anywhere later in that 12k-line file, so the early return can't violate
  Rules of Hooks) and `AccountPage.jsx` (right after the `checking` gate). Both call
  the same `restore_my_account()` RPC as SalesmanLite, show days-left, and sign out
  as a fallback.
  **Caught a second dead-feature bug while wiring the buyer gate**:
  `src/hooks/useBuyerGuard.js`'s profile `select()` never fetched `account_status` /
  `deleted_at` — every buyer page reads its profile through this hook, so the gate
  would have been permanently unreachable dead code (same shape as the CDP-1
  `job_title` bug elsewhere in this file: the column existed, nothing ever selected
  it). Added both columns to the select. DashboardPage's own fetch already used
  `select("*")`, so it didn't need the same fix.
> **Owner, 2026-10-09: store work PAUSED until there is revenue** ("everything else
> needs money, and a technical partner"). Focus is users + revenue. Don't push MOBILE-8..11
> unprompted; the CLAUDE.md "advance it every session" rule is suspended by this call.
- [ ] **MOBILE-8 (BUILD): push does not work inside the native app.** Web push needs
  a service worker, which a Capacitor WebView does not run, so every seller alert that
  works on the installed PWA is silent in the store app. Needs `@capacitor/push-notifications`
  (FCM for Android, APNs for iOS), the device token saved to `push_subscriptions`, and
  `send-push` taught to send to those tokens. Found 2026-10-09: no such code exists.
- [ ] **MOBILE-9 (BUILD): Google sign-in will not work in the app.** Google refuses OAuth
  inside an embedded WebView (`disallowed_useragent`), and every `signInWithOAuth` passes
  `redirectTo: window.location.origin` (= `capacitor://localhost` in the app), which never
  returns to it. Needs a native Google sign-in plugin, or the system browser plus MOBILE-10.
- [ ] **MOBILE-10 (BUILD): email links open the website, not the app.** Signup confirm,
  magic link and password reset land in the browser; `android/app/src/main/AndroidManifest.xml`
  has only the launcher intent-filter and nothing listens for `appUrlOpen`. Needs Android
  App Links + iOS Universal Links (files served from the old domain) and `@capacitor/app`.
- [ ] **MOBILE-11: store icon + splash are still Capacitor's default blue "X"**
  (`android/app/src/main/res/mipmap-*/ic_launcher.png`, `ios/App/App/Assets.xcassets/AppIcon.appiconset`).
  Blocked on PWA-3's icon decision; then generate every size with `@capacitor/assets`.
- Privacy policy URL for the store listing: ALREADY EXISTS, `old-domain/privacy`
  (src/pages/PrivacyPage.jsx). Re-read it against the stores' data-safety forms before submission.
- [ ] **MOBILE-5: subdomain tenancy does not map onto a single app bundle.** `useTenant.js`
  resolves the dealer from the hostname (`<sub>.old-domain`); a native app has one fixed
  origin and no address bar. Not a bug today — but decide the in-app dealer-switching model
  (login-derived tenant vs an explicit picker) BEFORE more logic gets baked into hostname
  detection, or this becomes a rewrite instead of an addition.

### INFRASTRUCTURE

- **INFRA-1: Supabase storage cleanup** — Storage is full. Audit bucket usage, delete orphaned images (listings that were deleted but images remain), consider image compression pipeline or CDN offload. (Requires manual review of what to delete — user decision needed.)

### FOLLOW-UP / MINOR

- [x] **ENT-14: Document email delivery UI** — DONE (2026-08-05). Unblocked by NEW-8 (RESEND secrets set + sender verified). "Send to buyer" on issued documents delivers the HTML doc via the `send-document` edge function / Resend.

---

## Done (reference)

- **LEGAL-1: Sambung Bayar removed — criminal offence, not just "informal"
  (2026-09-14).** Was offered as a payment type in `CarForm.jsx` (Salesman
  Lite/Premium listing form) plus a dead-but-visible `financing_type` filter
  option on the marketplace. Verified via web search: illegal under s.38 Hire
  Purchase Act 1967 (fine up to RM10,000, up to 3 years jail), contracts void
  under the Contracts Act 1950. Removed the payment type, its dedicated fields,
  and every render surface across `CarCard.jsx`, `CarDetailPopup.jsx`,
  `CarDetailPage.jsx`, `ListingReviewModal.jsx`, `AdminPage.jsx`, `HomePage.jsx`,
  `SalesmanLite.jsx`, `SalesmanPremium.jsx`, `marketplaceConfig.js` (0 live rows
  affected — checked first). Tightened the `financing_type` CHECK constraint at
  the DB level too. See CLAUDE.md "Legal subjects" for the process rule this
  mistake produced.
- **PS-A: Post-sale handover board (Module A)** — post_sale_tasks table; Handover tab on dealer dashboard + salesman panel; Malaysian transfer checklist (loan settlement, insurance, Puspakom B5/B7, JPJ pindah milik, road tax, geran, handover) with per-step status/owner/cost/due date and processing-cost total.
- **FIX: Salesman pipeline pollution** — Add-to-deals now uses salesman_listings (many-to-many feature), no longer dumps fake "New prospect" leads into the dealer pipeline.
- **FIX: Lead attribution** — Dealer pipeline cards show "by {salesman}" via salesman_id join.
- **FIX: Null-phone crash** — formatWhatsAppURL guards null; all-tabs crash resolved.

- **SEC-1: 2FA / TOTP** — Supabase native MFA; enroll (QR+verify) in Settings, AAL2 challenge on password login, disable. (needs ACT-1 to function)
- **SEC-2: Permission matrix** — role_permissions table + RLS, usePermissions hook, Settings matrix; enforces view_commission + view_all_leads in Salesmanpanel.
- **SEC-2b: Extend permission matrix** — Added manager/admin to CONFIGURABLE_ROLES; view_cost, view_gross, export_data capabilities; StockTab columns and Analytics Export CSV gated.
- **SEC-3: Audit log hardening** — tightened activity_log INSERT RLS (no forged entries); logActivity wired into dealer_products/vendors/recon_jobs.
- **SEC-4: Log out all devices** — signOut({ scope: 'global' }) in Settings.
- **SEC-5: Telegram token write-only** — never prefilled/read back; only overwritten when a new value is typed.
- **SEC-5b: Telegram token server-side** — `send-telegram` edge function reads token from DB server-side; testTelegram in Settings now calls edge function instead of Telegram API directly.
- **SET-1: Editable WhatsApp templates** — per-dealer whatsapp_templates with {{placeholders}} + Settings editor.
- **SET-2: Add Lead IC/email/address** — buyer_ic/email/address on leads + AddLeadModal.
- **SET-3: Deal sheet branding** — logo + custom disclaimer + signature/deposit block on DealPage.
- **SET-4: Commission structure** — commission_config (percent_gross/percent_sale/flat) drives suggested commission in CarForm.
- **ENT-1: Stock — encumbrance + B5 tracking** — encumbrance_status (clear/under_hp/unknown) and puspakom_b5_date on stock_units; badge in StockTab/LeadDrawer; Handover Checklist generation blocked if encumbrance not cleared.
- **ENT-2: Document approval gate** — doc_status (draft → issued) on dealer_documents; manager/owner confirm before issuing; issued docs locked from editing.
- **ENT-3: Master audit log wiring** — logActivity wired to listing price edits, status changes, document create/delete/issue, stock cost edits, settings changes, commission approve/pay, vendors, recon jobs.
- **ENT-4: Buyer IC enforcement** — Buyer IC required before generating Sales Agreement or Deposit Receipt; inline validation error.
- **ENT-5: Listings filter panel** — Collapsible filter sidebar in ShowroomPage: price range, mileage, condition, transmission, state, year range, fuel type, colour. URL param persistence.
- **ENT-6: Analytics CSV export** — Export CSV button on Analytics tab, gated by export_data permission.
- **ENT-7: Settings change log** — Dealership name, subdomain, brand color changes logged to activity_log; last-changed-by + timestamp shown in Settings.
- **ENT-8: Stock movement log** — History timeline per stock unit from activity_log; "Edit Prices" button allows inline editing of purchase_price/recon_cost/asking_price; changes logged.
- **ENT-9: Commission approval workflow** — Approve payout + mark paid actions for manager/owner; logged to activity_log.
- **ENT-10: Listings expiry warnings** — Road tax expiry banners on listing cards (table + mobile) when within 30 days; red/orange/yellow colour coding.
- **ENT-11: HP Board approval status** — per-submission status (pending/approved/rejected/disbursed) in LeadDrawer HP section; sequential rejection with category + next-bank prompt.
- **ENT-12: Add form duplicate detection** — Warn on blur if VIN or plate number already exists when adding a new listing.
- **ENT-13: Team member inactivity flag** — "Inactive 30d+" badge on salesman tiles in TeamTab.
- **AUD-1: AVG Days in Stock fix** — daysInStock() falls back to purchase_date || created_at; avgDays computed over activeUnits.
- **AUD-2: Response time drill-down** — Per-salesman response time bar chart in RevOpsPage Revenue sub-tab using gm_salesman_scores RPC.
- **AUD-3: VIN / plate number in stock list** — plate_number shown as primary identifier badge in StockTab row.
- **AUD-4: Deposit / booking fee tracker** — Deposit amount, date, method, receipt no, balance due fields on leads; shown in LeadDrawer.
- **AUD-5: Appointment / viewing calendar** — Appointment creation (date/time, type, notes) in LeadDrawer; list of upcoming appointments per lead with cancel action; lead_id FK added to appointments table.
- **AUD-6: Stock → Listing auto-link** — listing_id auto-populated when stock unit is created with a matching listing.
- **AUD-7: Multi-bank parallel HP submission** — Multiple bank rows per lead in deal_financing; sequential rejection with category dropdown; attempt_number; "try next bank" prompt.
- **AUD-8: Full P&L per unit** — P&L modal in StockTab: purchase price + recon + deal products + HP commission + gross.
- **AUD-9: Recon job card system** — Recon jobs per stock unit with stages (todo/in_progress/done), vendor, cost, ETA, notes; inline in StockTab.
- **AUD-10: CSV stock import** — Working CSV parser (Papa Parse) behind Import CSV button; column mapping, preview, and insert.
- **AUD-11: Trade-in module** — trade_ins table linked to lead; trade-in form in LeadDrawer with plate, make/model/year, valuation, agreed price.
- **AUD-12: Vendor / supplier directory** — Vendors modal in StockTab with name, category, contact; linked to recon jobs.
- **V1: `invites` edge function deployed** — manager/accountant/fi_officer/admin creation now calls `auth.admin.createUser()` via the new `invites` edge function; profile upserted with retry loop; DELETE path also deletes auth user. These roles can now actually log in.
- **V2: TeamTab realtime wired to fetchSoldPerSalesman** — car_listings change event now calls both `fetchSold` (total count) and `fetchSoldPerSalesman` (per-salesman tiles) so commission tiles update live without a manual refresh.
- **V3: Salesman Lite vs Premium gates confirmed** — Lite: dashboard, listings, leads, inbox, performance. Premium (salesman_full): loans/HP submissions, financing (bank comparison) calculator, AI features, Outreach Hub. Gated via `isPremium = profile.plan === 'salesman_full'` in SalesmanPremium.
  **CORRECTED 2026-08-22b:** this entry originally also claimed "deal sheet
  generator" and "customer records" — verified false, neither exists in
  `SalesmanPremium.jsx`. See PREM-4/PREM-5/PREM-6 in Dev tasks above.
- **DESIGN-SYSTEM: Tokens replaced with user-specified lean definition** — `src/theme/tokens.js` now contains exactly the 5 color keys, border, radius, font, stageColors, activityDot specified. All UI primitives updated to inline removed constants.
- **DESIGN-SYSTEM (layer 1): Premium-light tokens + primitives** — `src/components/ui/*` primitives (Card, Button, Stat, Badge, SectionHeader, SubTabBar). Living style guide at `/style-guide`.
- **HP-3: PUSPAKOM B7 expiry tracking** — `puspakom_b7_date` on stock_units, expiry badge in LeadDrawer, "expired B7" and "missing B7" alerts in OversightTab.
- **HP-4: LOU tracking** — `lou_received_at`, `lou_expires_at` on deal_financing; "Log LOU Received" button; 14-day expiry with red/orange/green status; milestone shown in LeadDrawer.
- **HP-5: JPJ transfer tracking** — `jpj_status`, `jpj_submitted_at`, `jpj_completed_at` on leads; 3-state milestone (pending → submitted → completed); overdue detection (>7 days); full section in LeadDrawer.
- **HP-6: HP document checklist** — employment type toggle (Employed/Self-Employed/Commission) auto-populates required doc checklist; Submit blocked with "X doc(s) missing" until all required docs ticked; checklist pre-saved to hp_docs on insert.
- **HP-1: Bank scorecard in FIPanel** — BankScorecard component in HP Board tab; per-bank approval rate %, avg days to decision, approved/rejected/pending counts sorted by approval rate.
- **HP-2: Sequential multi-bank queue** — rejection category dropdown (DSR/CCRIS/valuation gap/employment/vehicle age/margin) before confirming reject; "Try next bank?" prompt after rejection with dropdown of untried banks; 3+ attempt warning banner; attempt_number saved to deal_financing.
- **GM-1: Real-time owner P&L dashboard** — OversightTab with `gm_pnl_snapshot` RPC; MTD/LMTD revenue & gross; units sold; days-on-lot aging; capital tied; 30-day sparkline; goal pace tracking.
- **GM-2: Audit trail** — `activity_log` table; timeline in OversightTab with anomaly detection; filters by entity type.
- **GM-3: Salesman quality score** — `gm_salesman_scores` RPC; ranked scorecard in OversightTab: conversion rate, response time, avg gross, doc completion rate, close rate.
- **AUDIT-FIX (ARCH): Dashboard tabs merged** — Analytics now holds Listings / Revenue (was RevOps) / Marketplace as sub-tabs; new Storefront tab holds Hero Carousel / Services & Add-ons as sub-tabs. Nav dropped from 16 to 13 items. Legacy deep-links alias to new parent+sub-tab.
- **AUDIT-FIX (C2): Auth token leakage hardened** — cross-subdomain session handoff now passes tokens in the URL hash fragment; new `src/lib/authHandoff.js` helper, wired into LoginPage, AuthCallbackPage, useTenant, DashboardPage, Salesmanpanel, SalesmanLite, SalesmanPremium.
- **AUDIT-FIX (C5): Tenant spoofing closed** — `?tenant=` storefront override now gated to localhost/vercel preview only.
- **AUDIT-FIX (H1): Managers/admins can access dashboard** — useRoleRedirect now accepts an array of allowed roles.
- **AUDIT-FIX (M2): Category definitions unified** — serviceCategories.js is the single source.
- **AUDIT-FIX (M5): Dealership name-change cap enforced server-side** — DB trigger `enforce_dealership_change_cap`.
- **AUDIT-FIX: Stale lead logic** — OR→AND fix in Salesmanpanel and SalesmanPremium.
- **AUDIT-FIX: callClaude → ai-proxy** — all AI features route through working Edge Function.
- **AUDIT-FIX: Analytics data scope, loan form data leak, duplicate leads on appointment, dashboard tab order, ErrorBoundary on lazy tabs.**
- Analytics RPC migration, React.memo on CarCard, self-booking prevention, brand SVGs, team leaderboard, customer records, manager approval workflow, deal presentation screen, accountant payroll payout, F&I module, HP loan tracking, pipeline redesign, deal sheet v2.
- **MKT-1–12: Marketplace audit fixes** — keyboard nav, focus-visible, form labels, HeroCarousel image optimisation, duplicate font removal, dynamic canonical URLs, nav contrast, lang toggle aria-labels.
- **Lexus logo** — redrawn from reference image: horizontal oval ring + angled L emblem + LEXUS wordmark at `/public/brands/lexus.svg`.
- **Documents panel enterprise upgrade** — Full generate form with payment deadline/method, vehicle details (engine no/CC/odometer/prev owners), compliance declarations (Puspakom B5/B7/encumbrance), exceptions noted for handover checklist. 3 document types with proper Malaysian legal output (CPA 1999, SA/DR/HC).

## PREMIUM-GIFT: "Add a month (no payment)" in the console (owner, 2026-12-04)
Button in /platform Accounts > a standalone seller (`AccountsTab.jsx`, `addFreeMonth`). Calls `grant_premium_months`
(migration `20261204a`, QUEUED, not applied: DDL only after midnight MYT and nobody live). Writes no `subscription_payments`
row and never calls the referral reward, so it leaves no entry in Payments. Until the migration runs the button says so.
- [ ] Apply `20261204a`, then probe as anon (must refuse) and as a non-admin (must refuse), `has_function_privilege` for anon = false.

## ARTICLE-KIT
- [ ] Owner to review the recon article on staging (title band, contents rail, checklist, calculator). Then convert the other 16 articles to `ArticleKit`. Lint, build and screenshots were NOT run in the session that wrote it (installs blocked): run `npm run lint`, `npm run build` and look at phone + desktop first.
