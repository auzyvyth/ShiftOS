# Drevo Pro tier: what we decided (owner, 2026-12-10)

Pro is the plan above Premium. This file keeps the ideas so they are not lost when the subscription plan is built.
Step 1 for sellers is built (SELLER-SOCIAL, 2026-12-22, `docs/FEATURES.md`): a seller connects their own Facebook Page, Instagram and TikTok
and posts a car by hand, open only to a pilot list until the Pro plan exists. Step 2 (automatic posts, reconnect alerts) and step 3 (the
Pro plan) follow. Since 27 Dec 2026 the pilot list is gone: a seller needs Pro paid up (owner). Owner, 2026-12-22: Pro is for recon and used sellers; it holds auto-posting (step 2: new car, price drop, sold
takedown; no weekly offer post) and the per-car per-platform analytics (step 3). Step 3 builds the plan itself: migration
`20261228b_pro_plan.sql` (from the parked `pro_tier.sql`, applied 2026-12-22).
Price (owner, 2026-12-23): ONE fixed RM129 a month, no founding step, 3 social accounts included (Facebook Page, Instagram, TikTok;
`PLAN_CONFIG.salesman_full.proPrice` / `proAccountsIncluded`). No paid extra account: those three are every network a seller can
connect (`PLATFORMS` in `supabase/functions/zernio-seller/publish.ts`). Threads would be a 4th, not built.
This repo is PUBLIC: no prices the owner has not published, no keys, nothing that shows how to use a hole.

## 1. Decisions so far
- **Start on Zernio.** Cost is higher at first and falls as accounts grow. The owner accepts a thin margin to prove the model.
- **Sell first, connect later (2026-11-28).** Zernio bills per CONNECTED account, so nothing costs money until a seller pays and is connected.
  The owner sends the seller a connect link; nobody is ever asked for a password.
- **Cap a seller at 3 connected accounts** (Facebook Page, Instagram, TikTok; Threads optional) so the cost is bounded.
- **One paying seller proves willingness, not repeatability.** Treat about 5 paying sellers as the real signal before building the rest.
- **Own posting later.** Meta + TikTok direct posting costs $0 per account but needs Meta business verification, Tech Provider access
  verification and App Review, plus a TikTok audit (an unaudited app can only post private, 5 users a day). Start those free applications
  now, in parallel, and swap them in behind the same `social_posts` queue once volume justifies it (about 30+ Pro sellers).

## 2. Zernio cost (their own price list, `zernio.com/pricing.md`, re-check before fixing a price)
First 2 accounts platform-wide free, then $6 each for accounts 3-10, $3 each for 11-100, $1 for 101+. Posts, analytics, comments included.
A 3-account seller costs about $9 a month near 100 accounts and about $3.65 near 1,000. Highest at the start, falling with scale.
Pro's price must clear the early cost with room: the price is a market question, not a cost question. Test with 3 sellers at a founding price.

## 3. What Pro holds (three values, so it is not one feature)
1. **Auto-post.** A car goes live and the post builds itself (branded cover, specs, BM or EN caption, the seller's `?ref=` link). Also: a post on a price
   drop, a SOLD post, a one-tap repost of a silent car (`pickSilentCar`, `src/utils/carCoach.js`). Pipeline already exists for the owner's console:
   `supabase/functions/zernio-post`, `api/card.js` (`kind=post`), `supabase/functions/_shared/postCaption.js`.
   The pitch is NOT "post once to 1 and it spreads": Meta Business Suite (free) already crosses Facebook and Instagram. The pitch is
   "Business Suite makes you write every post, in Drevo adding the car IS the post", plus TikTok.
2. **Advanced analytics on every Pro listing (IDEA-58).** Per car, where each view came from (Facebook, Instagram, TikTok, WhatsApp, Google, direct)
   and which platform gains or gets nothing, with a one-line verdict. The data already exists: `get_salesman_channel_breakdown` per car and channel,
   loaded into `channelMap` (`src/pages/SalesmanPremium.jsx:1688`), shown only summed in Premium (`salesmanPremium/AnalyticsTab.jsx:180`).
   Premium keeps today's summed view; Pro adds the per-car split (`ChannelBreakdown`, `src/components/ChannelBreakdown.jsx`) in the car pop-up.
   Every auto-post link must carry `?src=<network>`.
3. **Candidates for the other two values (owner picks):**
   - **Get found more:** a labelled "Featured" slot in the marketplace grid and priority on the seller's page. No per-seller cost. Needs a migration
     and a grid sort change. Never unlabelled (paid ranking must say so).
   - **Never lose a lead:** comments and DMs on posts land in the pipeline with the car attached; the assistant DRAFTS a reply, a HUMAN sends
     (AI trust boundary, 2026-08-23). Needs a `leads.lead_source` value, the PDPA privacy line, and a check of Meta's DM rules through Zernio.
     BUILT 2026-12-23 (SOCIAL-INBOX, `docs/FEATURES.md`), not released. Owner: only messages with buying words are saved, the seller replies in
     Instagram / Facebook (no draft, no AI), TikTok later, unanswered ones deleted after 90 days.
   - Not new value (Premium already has them): Studio, Live, loan poster. Done-for-you exists separately.

## 4. Honest limits (say them in the product, never hide them)
- **TikTok is approve-each-post.** TikTok requires a person to preview and consent to every post. Market it as one tap, never "automatic".
- **A published post cannot be edited** (Zernio). "Update to SOLD" is a new post; takedown works for Facebook, Threads and Google only.
- **Per-post attribution is partial.** TikTok strips links from a caption and Instagram captions are not clickable, so their views arrive through the
  bio link and the 24h `share_src` carry-over (`src/utils/refTracking.js`): it says "this platform brings views to this car", not "this post did".
  Facebook is the only network where the post's own link is clicked. Views also need the buyer's analytics consent, so they undercount.
- **The assistant is rules-based, not AI.** Do not call the Pro assistant "AI" until it is (Consumer Protection Act 1999 s.10). An AI assistant needs
  an `ANTHROPIC_API_KEY` edge secret, a per-user daily cap, and may only turn a sentence into filters, never write to a buyer.

## 5. Security + legal before any seller connects
- The Zernio key lives ONLY in the `ZERNIO_API_KEY` edge-function secret, scoped to publishing + profiles if the dashboard offers it. Never in chat, the repo or the browser.
- A seller's connection is derived from `auth.uid()` on the server, never from a client-sent id. New tables: RLS, no anon write.
- Privacy page and DPA list Zernio, Meta and TikTok as processors (PDPA); account deletion also deletes the Zernio profile.
- Posting never starts from a screen alone: it fires from the database when a car goes live (queue + cron on :00/:15/:30/:45 only, IO-5).

## 6. Build order (sell first)
1. Early-access pitch to one seller (the one using Meta Business Suite is a good first interview: how many cars a week, how long a post takes).
2. Per-seller connect + manual "Post this car" (Facebook Page + Instagram), then the automatic triggers. Scope: `docs/DREVO_ACTION_PLAN.md` Part 3.
3. Per-car per-platform analytics (small: the data is already loaded).
4. The next value the first payer asks for.
Parked SQL: `supabase/parked/pro_tier.sql` (`pro_subscriptions`, `record_pro_payment`, `revoke_pro`, `my_pro_status`); re-check its guards before use.

## 7. Open questions for the owner
- Which two of the candidate values go in the first release.
- What "SCVR" means in the analytics screen (conversion = views to enquiries?).
- Dealers or solo sellers first.
