# Database map — every table in the `public` schema, grouped by feature

Read this before you add, rename, move or drop a table. Checked against the live database on 20 Dec 2026
(117 tables in `public`). Rules and gotchas for each area live in `CLAUDE.md`; the flows that connect the
tables are drawn in `docs/ARCHITECTURE.md`. Start at `docs/HANDOVER.md` if you are new.

**Keep this file true.** A change that adds, renames or drops a table updates this file in the same commit.

## Before you touch anything

- **Every table stays in `public`.** The app (`supabase.from('<name>')`), the edge functions and about 480
  database functions all find tables by name in `public`. Moving a table to another schema breaks every
  screen and function that uses it, with no error at build time. The Supabase table list has no folders;
  this file is the folder view.
- **Most writes do not come from the app.** Many tables are written only by database functions (RPCs),
  triggers or `pg_cron` jobs. `grep` over `src/` is not proof a table is unused: also search the database
  (`select proname from pg_proc where prosrc ilike '%<table>%'`), `cron.job`, and `supabase/functions/`.
- **Three tables in `public` are deliberate security traps** (decoys). Their names are kept out of this
  public repo on purpose; they are listed in the table `honeypot_decoys` (kind = `table`). They look empty
  and unused. **Never drop, rename, document or "clean up" a table you can't find in this map** without
  asking the owner first.
- **Dropping is a migration**, done after midnight Malaysia time with nobody live (see `CLAUDE.md`
  "DB migrations"). Back the table up first (`create table backup_<name> as select * from <name>` in a
  separate schema, or a CSV export), and remove every function, trigger, view and policy that names it in
  the same migration.

## Status words

| Status | Meaning |
|---|---|
| **Active** | Has data and is written by the live product. Do not touch without reading its `CLAUDE.md` section. |
| **Idle** | Wired into code (app, edge function or DB function) but has no data yet: a feature that is built and waiting for users (mostly the dealer side). Keep it. |
| **Unused?** | Empty, never written, and nothing live writes it. Candidate for removal after the owner agrees. |
| **Security** | Part of security or rate limiting. Never expose, never drop. |

---

## 1. Accounts, plans and payments

| Table | Status | What it is for |
|---|---|---|
| `profiles` | Active | One row per account (seller, dealer, staff, buyer). Role, plan (`plan`, `plan_expires_at`), page settings, slug. The centre of almost everything. `plan` is the plan CHOSEN: an expired `salesman_full` row is Lite (rule `_salesman_is_premium`, HANDOVER 7a). `showroom_name` (migration `20261226b`) is the salesman's company or showroom from signup, private: only the seller and the superadmin review card (`get_seller_review_extra()`) read it, never buyers. Dealer sign-up writes it at the identity and send steps, through `set_my_ic` and `become_dealer` (HANDOVER 7, DEALER-SIGNUP); it has no dealership type or fleet size column. |
| `profile_secrets` | Security | Server-only secrets per account (for example a dealer's own bot token). No browser access, ever. |
| `profile_slug_history` | Active | Old page addresses (`/s/<slug>`) so old links still find the seller after a rename. |
| `plan_config` | Active | The plans: listing cap, seat cap, label, price. Read by the listing-cap triggers and the lapse sweep. |
| `subscription_payments` | Active | Payment log. Written only by `record_subscription_payment` (console "Log payment"); undone by `void_subscription_payment`. There is no card gateway: payments are made outside the app and logged by hand. |
| `premium_date_changes` | Active | Audit of every manual change to a seller's Premium end date. |
| `referral_rewards` | Idle | Months granted when an invited seller pays (`grant_referral_reward`). |
| `referral_claim_attempts` | Idle | Rate limit for `claim_referral`. |
| `seller_usage_consent` | Active | Whether a seller allowed Drevo to use their activity for product research. |
| `kyc_documents` | Active | Identity documents uploaded by sellers (files live in the private `kyc-docs` bucket). |
| `dealer_invites` | Idle | Invite codes a dealer sends to link a salesman (`create_dealer_invite`, `redeem_invite`). |
| `role_permissions` | Idle | Per-dealer permission overrides for staff roles (manager, admin, accountant, F&I). |
| `app_home_screen` | Active | When a user first and last opened the installed app (home-screen icon), per platform. |

## 2. Cars and stock

| Table | Status | What it is for |
|---|---|---|
| `car_listings` | Active | Every car (used, recon and new-car model cards). Has no public read policy: buyers read through the view `public_car_listings`. `video_url` holds either a YouTube / TikTok / Instagram link or, since CAR-VIDEO (25 Dec 2026), the link to the seller's own clip in Cloudflare R2 (`docs/CAR_VIDEO.md`). |
| `stock_units` | Active | A dealer's cost side of a car (buy price, recon). The only place cost lives. |
| `car_costs` | Active | Individual cost lines per stock unit (repairs, fees), with payee and due/paid dates. |
| `vendors` | Idle | A dealer's suppliers, picked on cost lines. |
| `recon_jobs` | Idle | Reconditioning work per stock unit. |
| `ad_spend` | Idle | Advertising cost per car. |
| `car_variants` | Active | Trim catalogue (the seller picks a trim; specs fill from it). |
| `unmatched_car_catalogue` | Active | Brand/model/trim a seller typed that is not in the catalogue, for review. |
| `salesman_listings` | Idle | Which dealer cars a linked salesman or broker shows on their page. Many functions read it. |
| `listing_comments` | Idle | Public questions on a car, answered by the seller (Feedback tab). |
| `listing_reports` | Idle | "Report this listing" from buyers, reviewed in the console. |
| `hero_carousel_slides` | Idle | Banner slides on a dealer's storefront. |
| `car_specs` | **Unused?** | An old spec table. Nothing reads or writes it; specs now come from `car_variants` and `tools/specs/`. |

## 3. New cars (brand advisors)

| Table | Status | What it is for |
|---|---|---|
| `new_car_models` | Active | The new-car price list per brand and model (console > New car prices). |
| `new_car_colours` | Active | Colours per model, with cut-out photos. |
| `new_car_model_media` | Active | Photos and media per model. |
| `seller_hidden_models` | Idle | Models an advisor chose to hide from their own page. |
| `running_plates` | Idle | Current running number plate series per area (shown on seller pages). |

Offers (brand deals) are not a table of their own: each one is a row of `profiles.page_site.promos` (rebate, per-variant
`vr`, gifts, end date). The public read is `get_deals()` (no phone numbers, Premium only, ended offers dropped). The app
reads it once per visit (`src/hooks/useLiveOffers.js`) for `/deals`, the car page and `/new-cars/:brand/:model`; the
seller's own page reads its `page_site` directly. Rebate and price-after-rebate maths: `src/utils/offerPrice.js`.
OFFER-UNITS (migration `20261224b_offer_units.sql`, applied 21 Dec 2026): an offer row may also carry `units` (1..99, the seller's own count of
units left) and `ua` (the day she last set it); `_page_site_ok` checks the pair and `get_deals()` returns them as `units` and
`units_at`. Buyer words: `src/utils/offerUrgency.js`. Gate `DB_OFFER_UNITS` in `src/utils/pageSite.js` is on.
OFFER-TAGS (migration `20261224c_offer_tags.sql`, applied 21 Dec 2026): an offer row may carry `tag`, one of limited, last, rare,
demand, yearend (`OFFER_TAGS` in `src/utils/offerUrgency.js`); `_page_site_ok` refuses any other value and `get_deals()` returns `tag`.
Page look (no table change): `profiles.page_site.heroStart` ('showroom' or 'card') and `style` ('recon') pick the top of a
seller's page. Since 31 Dec 2026 Settings also writes `heroStart` and `ringBrand` (any brand) from a tapped layout, so a
seller with no photo can choose. START-LOOK stamps it once, only when `page_site` is null: since 22 Dec 2026 every new Premium page gets
`heroStart: 'showroom'` (`startSiteFor`, `src/utils/pageSite.js`; the `create-salesman` edge function writes its own copy).

Brands a seller sells (MULTI-BRAND, migration `20261227a_multi_brand_sellers.sql`, applied 22 Dec 2026
about 3:06 AM MYT): `profiles.new_car_brands` (text[], at most 4, only price-list brands) is every brand; `profiles.new_car_brand`
stays the main brand and is always the first of the list (trigger `trg_profile_brands_sync` keeps them in step whoever writes).
Who uses the list: `get_new_model_advisors(brand, model)` (the "Advisors who sell it" list on `/new-cars/:brand/:model`: every
seller of the brand, with their card for the model when they have one), `new_car_card_fill` (a model card may be of any listed brand),
`new_car_add_cards(p_models, p_brand)` (p_brand left out = the main brand) and `_find_me_seller_matches` (Find me alerts). Still on the
main brand only: `get_advisor_directory()` (the advisor hub pages), the console's seller form, `seedBrandCards`, `startLook`.
App side: `sellerBrands()` in `src/utils/newCars.js`, `src/hooks/useSellerBrands.js`.

## 4. Leads, deals and after-sale

| Table | Status | What it is for |
|---|---|---|
| `leads` | Active | Every buyer enquiry, whatever the way in. Stage `new` to `won`/`lost`. A win fires `auto_create_customer_on_won`. |
| `lead_activities` | Active | Timeline of what happened on a lead (calls, notes, stage moves). |
| `whatsapp_enquiries` | Active | WhatsApp taps and enquiry forms before they become leads. |
| `appointments` | Active | Viewings and test drives (the live booking table). |
| `booking_availability` | Active | A seller's open hours for bookings. |
| `bookings` | **Unused?** | An older booking table, replaced by `appointments`. Still named in a few analytics functions and one trigger, so removing it needs those edited too. |
| `quotes` | Active | Quotes a seller sends to a buyer (Quote tab), opened by a private link. Lite salesmen may make `lite_quote_monthly_limit()` a calendar month (counted from this table, `20261226a`). |
| `loan_checks` | Active | The loan check a seller runs before a bank sees the file. |
| `loan_applications` | Active | Loan applications tracked in the loan desk. |
| `loan_submissions` | **Unused?** | An older loan tracking table. Nothing reads or writes it; `deal_financing` and `loan_applications` replaced it. |
| `deal_financing` | Active | Bank-by-bank loan progress on a deal (submitted, approved, disbursed). |
| `deal_financials` | Active | The money summary of a sold car (price, loan, commission, profit). |
| `deal_price_approvals` | Idle | A discount over the dealer's limit waiting for a manager's yes. |
| `deal_products` | Idle | Add-ons sold with a car (warranty, tint, service). |
| `dealer_products` | Idle | A dealer's add-on catalogue. |
| `trade_ins` | Idle | A buyer's trade-in car on a lead. |
| `customers` | Active | A buyer after the sale (made by the win trigger). |
| `post_sale_tasks` | Active | The handover checklist after a sale. |
| `service_packages` | Idle | Prepaid service packages sold to customers. |
| `service_visits` | Idle | Visits used from a service package. |
| `dealer_documents` | Idle | Sales agreements and receipts made in the dealer dashboard (emailed by `send-document`). |
| `commission_rules` | Idle | How a dealer pays commission (accountant panel). |
| `expense_entries` | Idle | Dealer expenses (accountant panel). |
| `month_close_checklist` | Idle | Month-end checklist (accountant panel). |
| `dealer_cost_settings` | Idle | A dealer's default cost settings used in profit maths. |
| `dealer_goals` | Idle | Monthly targets in dealer reports. |
| `scheduled_nudges` | Idle | Follow-up reminders per lead (`fire-due-nudges` job). |

## 5. Brokers and dealer teams

| Table | Status | What it is for |
|---|---|---|
| `dealer_brokers` | Active | Outside sellers allowed to sell a dealer's stock. |
| `broker_registrations` | Active | A broker registering a buyer on a dealer car (who gets credit). |
| `broker_audit` | Active | Audit trail of broker actions. |
| `team_health_alerts` | Active | Remembers which "salesman inactive" alerts a dealer already got (daily job). |
| `salesman_notes` | Idle | Manager notes about a salesman. |

## 6. Seller pages, live and marketing tools

| Table | Status | What it is for |
|---|---|---|
| `live_sessions` | Active | Each time a seller goes live with their mini page. Column `full_live` (LITE-FULL-LIVE, `20261227d`): the Lite seller said yes to this month's free full Live on this Live (`claim_full_live()`). `my_plan_allowances()` counts this month's (Malaysia time) rows marked full that are running, ended under 10 minutes ago, or lasted at least `lite_full_live_grace()` (5 min), against `lite_full_live_monthly_limit()` (1). |
| `seller_live_state` | Active | Who is live right now and with which car (rows come and go; empty when nobody is live). Check it before a migration. |
| `loan_poster_uses` | Active | Monthly use count of the loan poster per seller. |
| `agent_handover_photos` | Active | A seller's "happy customer" photos, with the buyer's consent stamp. |
| `seller_ads` | Idle | AD-COST: one row per paid ad a seller tracks (name, where it runs, what they typed as spend). Own rows only (RLS). Visits and taps are counted by `get_my_ad_stats()` from `analytics_events.metadata.ad`. Migration `20270114a`: applied. |
| `storefront_deliveries` | Idle | The same, for dealer storefronts. |
| `dealer_stories` | Active | Drevo Stories: a won deal turned into a page. |
| `dealer_story_photos` | Active | Photos on a story. |
| `dealer_story_consents` | Active | The buyer's yes to a story (token is hashed). |
| `studio_designs` | Idle | Saved designs from the poster/TikTok studio. |
| `reviews` | Active | Buyer reviews of a seller. |
| `pro_subscriptions` | Active (migration `20261228b`, APPLIED 2026-12-22) | Pro (SELLER-SOCIAL step 3, for recon and used sellers): paid-until, how many social accounts are paid for, payment count and total. Seller reads own row, superadmin reads all; written only by `record_pro_payment()` / `revoke_pro()` (superadmin). Read by `zernio-seller` (service role) to allow posting and cap connected accounts. The `accounts` column default is still 2; the console always sends the plan's included count (3 since 2026-12-23), so the default is not used there. |
| `seller_autopost_settings` | Active (migration `20261228a`, APPLIED 2026-12-22) | SELLER-SOCIAL step 2: a seller's "post by itself" switch, networks (facebook, instagram = feed post; facebook_story, instagram_story = Story; tiktok = alert only) and events (new car, price drop). Seller reads own row; written only by `set_seller_autopost()`. POST-DESIGN (migration `20261229a`, APPLIED 2026-12-23): `feed_design` (asal, galeri, spesifikasi, harga, pameran, pandu, showroom) and `story_design` (asal, the 5 white designs, story, card), default `asal`, written only by `set_seller_post_design(p_feed, p_story)`. |
| `revoke_pro()`, cron `seller-social-cleanup` | Migration `20270122a`, NOT applied | APEX-END: a removed Apex keeps its row (ends now) so the 7-day rule covers it; the daily cron calls `zernio-seller` `cleanup`. |
| `seller_social_queue` | Active (migration `20261228a`, APPLIED 2026-12-22) | `status` `sent` means every network took the post; a refused network leaves `failed` with `error` `partial:<networks>` / `platform_failed:<networks>` (also set by `zernio-webhook`), a takedown that gave up `takedown_failed` (POST-ALERT 2026-12-30, no schema change). SELLER-SOCIAL step 2: one row per car event to post (`new`, `price`, `sold` = Facebook takedown), unique per car + kind + ref. A row that throws stays queued behind fresh rows and fails after 2 days (HARDEN, `zernio-seller/sweep.ts`). Filled by `trg_seller_social_queue` on `car_listings`, sent by the `zernio-seller` sweep (cron `seller-social-sweep`). Seller reads own rows. |
| `seller_comment_automations` | Active (migration `20261230a`, APPLIED 2026-12-23) | COMMENT-DM: one row per Zernio comment-to-DM automation (post x Facebook / Instagram), with `active` and `tries`. Seller reads own rows; written only by `zernio-seller` (service role). `seller_comment_dm_due()` (service role only) lists rows to pause, resume or delete; cron `seller-social-sweep` also runs when it has rows. `seller_id` / `listing_id` go null when deleted, so the automation can still be removed on Zernio. Same migration adds `seller_autopost_settings.comment_dm` (default on), written by `set_seller_comment_dm(p_on)`. |
| `social_leads` | Active (migrations `20261231a`, `20270101a`, APPLIED 2026-12-23) | SOCIAL-INBOX: one row per person per network per seller (their latest comment or DM with a buying word, the post or chat address, and Zernio's ids for the in-app reply, `private_replied_at`), tied to a `leads` row. Seller reads own rows; written only by the service role: `social_lead_ingest()` (at most 30 new a day per seller) and `social_lead_followup()` from `zernio-webhook`, and `zernio-seller/inbox.ts` (`private_replied_at`). No message history is stored. Deleted by `social_leads_purge()` (cron `social-leads-purge`, 3:15 AM MYT) when the lead is deleted, or after 90 unanswered days (the lead goes too). Same migration adds `seller_autopost_settings.social_inbox` (default OFF) and `lead_source` facebook / instagram. |

POST-STATS (2026-12-23, post views and likes) adds no table or function: `zernio-seller` reads Zernio live, scoped to the caller's own profile and post tag.

## 7. Buyers and the marketplace

| Table | Status | What it is for |
|---|---|---|
| `saved_cars` | Active | Cars a buyer saved (likes). |
| `like_first_ping` | Idle | Remembers that a seller was told about the first save on a car. |
| `like_digest_state` | Idle | When the daily "buyers saved your cars" push last ran. |
| `price_alerts` | Idle | A buyer's saved search; emailed when a match appears (job `notify-price-alerts`, every 3 hours). Console reads it with `admin_price_alerts()` and switches the job with `admin_set_price_alert_emails()` (migration `20270111a`, queued). Saving an alert fails until migration `20270111b` (queued) replaces the insert rule; the 20-alert limit then counts through `my_active_price_alert_count()`. |
| `saved_sold_prefs`, `saved_sold_notices` | Queued | Saved-car sold emails: the stop-link token and opt-out per buyer, and one row per buyer per car already told. No policies: `saved_sold_due()` (service role) and `saved_sold_unsubscribe(token)` only (migration `20270115a`, queued). |
| `find_me_posts` | Active | "Find me a car" posts from buyers. A request is ACTIVE while `status = 'open'` and `expires_at > now()`; nothing closes expired rows on a schedule, so always check both. Sellers cannot read this table: they get it through `find_me_my_matches()`, `find_me_my_threads()` and `chat_thread_pin()`. `alert_whatsapp` (migration 20270107a, QUEUED) is the buyer's WhatsApp when they could not turn on notifications; only the buyer and sellers who answered get it. |
| `chat_threads` | Active | In-app chat between a buyer and a seller. Opened only by `start_chat_thread(listing, ref_slug)`; the seller link the buyer came by decides who gets the credit (20270104a). |
| `chat_messages` | Idle | Messages in a chat. AI features must read the view `chat_messages_ai`, never this table. `audio_path` = a voice message in bucket `chat-images` (migration `20270103a`, APPLIED 2026-12-23; see `CHAT_PHOTOS.md`). |
| `news_subscribers` | Idle | Email subscribers to Drevo news. |
| `marketplace_settings` | Active | Site-wide footer, support contacts and announcement bar (one row). |

## 8. Notifications

| Table | Status | What it is for |
|---|---|---|
| `dealer_notifications` | Active | Bell items for dealers. Inserting a row sends the push by itself. |
| `salesman_notifications` | Active | Bell items for sellers. Same rule. |
| `push_subscriptions` | Active | Each phone or browser that accepted push. |
| `platform_broadcasts` | Active | Messages the owner sent to many sellers from the console. |

## 9. Platform console (owner only)

| Table | Status | What it is for |
|---|---|---|
| `platform_account_notes` | Active | Owner's notes about an account. |
| `platform_prospects` | Idle | Sales prospects (dealers to approach). |
| `platform_prospect_activity` | Idle | Activity on a prospect. |
| `waitlist_signups` | Idle | Early waitlist sign-ups. |
| `sensus_demo_requests` | Idle | Demo requests for the resold Sensus AI product. |
| `seller_surveys` | Active | Surveys the owner sends to sellers. |
| `seller_survey_responses` | Active | Who answered a survey. |
| `seller_survey_answers` | Active | The answers. |

## 10. Analytics, logs and operations

| Table | Status | What it is for |
|---|---|---|
| `usage_daily` | Queued | USAGE-PAGE: which dashboard tabs and buttons a seller or dealer used, one count per day, only for those who said yes (`seller_usage_consent`). No direct access: written by `record_usage()`, read by `get_usage_metrics()` for Console > Usage (superadmin). Migration `20270123a`. |
| `analytics_events` | Active | Page views, taps and funnel events. The biggest table that grows every day. Written only through `api/track.js`. A Seller Pro seller reads their own daily totals through `get_seller_pro_traffic()` (PRO-DASH, migration `20270102a`, APPLIED 2026-12-23; `20270119a`, APPLIED 2026-12-31, adds name-less events on their own cars). Read for the Console by `get_marketplace_overview()` (Marketplace > Overview, migration `20261225a`), `platform_traffic_by_seller()`, `get_marketplace_search()`, `get_marketplace_top()`. `metadata.channel` = where the visit came from (`live` = the Live QR, LIVE-QR), `metadata.c` = the post's share tag. A seller reads rows carrying their own slug (RLS); `src/utils/pageTaps.js` counts their taps with no car. The event types are a CHECK on the table (latest: `20270119a`, APPLIED 2026-12-31, adds `landing_whatsapp_click`; `20270123a`, QUEUED, adds `route_view` (every public page open) and `feature_tap` (tagged buttons), neither carrying a seller or car). Console > Usage reads it through `get_usage_metrics()`. |
| `activity_log` | Active | Who changed what on dealer records (audit trail). |
| `error_logs` | Active | Errors reported by the app. |
| `assistant_failures` | Active | Questions the car assistant could not answer. |
| `ops_alert_state` | Active | Stops the owner's ops alerts from repeating. |
| `security_posture` | Idle | Console Security tab checklist. |
| `ai_usage` | Idle | AI use per user (studio). |
| `ai_request_log` | Idle | Every AI call, for rate limits (`record_ai_request`). |
| `ai_salesman_usage` | Idle | Monthly AI quota per seller. |
| `ai_caption_logs` | Idle | AI captions a seller generated. |
| `ai_wa_reply_logs` | Idle | AI WhatsApp replies a seller generated. |
| `ai_followup_suggestions` | Idle | AI follow-up suggestions. Only the old linked-salesman panel (`Salesmanpanel.jsx`) writes it. |

## 11. Car registration data (JPJ, from data.gov.my)

| Table | Status | What it is for |
|---|---|---|
| `reg_car_month` | Active | New registrations per make/model/month. The largest table. Reloaded every Monday. |
| `reg_refresh_queue` | Active | The weekly fetch job's queue. |
| `reg_ingest_log` | Active | Log of each load (a repeat or shrunken file is refused). |
| `reg_maker_alias` | Idle | Spelling fixes for maker names during the load. |

## 12. Security and rate limits

| Table | Status | What it is for |
|---|---|---|
| `auth_login_throttle` | Security | Slows repeated failed sign-ins. |
| `auth_email_action_throttle` | Security | Limits password reset and magic link emails. |
| `honeypot_decoys` | Security | The list of trap objects (names only). Read it in the SQL editor, never print it into the repo. |
| `honeypot_hits` | Security | Every time someone touched a trap. Shown in console > Security. |
| *(three decoy tables)* | Security | See the note at the top. Not named here on purpose. |

## Views (not tables)

| View | What it is for |
|---|---|
| `public_car_listings` | What buyers may see of live cars. Update it when you add a public column to `car_listings`. |
| `public_dealer_profiles` | What buyers may see of a dealer. |
| `seller_public_stats` | Public numbers on a seller page. |
| `chat_messages_ai` | Chat without message bodies, for AI features. |
| `market_price_stats` (materialized) | Price statistics per model, refreshed by a daily job. |

## Storage buckets

`car-images` (public), `avatars` (public), `kyc-docs` (private), `car-docs` (private).

Queued on staging, created when their migrations run: `find-me-photos` (migration `20261221d`) and `chat-images`
(private, migration `20261222a`). Move them into the line above once applied.
