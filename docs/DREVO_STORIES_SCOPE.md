# Drevo Stories: scope (STORIES-1, 2026-12-05) - NOT BUILT, scope only

**Owner call 2026-12-05: DEALERS ONLY. No sole salesman (Lite / Premium) gets stories.** So the inspection and cost records
(`stock_units.appraisal`, `car_costs`) exist for every story, which removes the solo-seller problem noted in section 3. Wherever
this file says "seller" read "dealer". The public page lives on the dealer's own site (`<sub>.drevo.my/stories/<slug>`), not on `/s/:slug`.
Page mockup (sample data): `docs/mockups/drevo-stories/index.html` (`?theme=light` for the Light theme).

A finished deal becomes a public case-study page, but ONLY when four gates pass and the buyer has said yes.
No gate passed = no page, not even a draft shown to anyone but the seller.

## 1. The four gates (all must pass; the database checks them, not just the screen)

| Gate | Plain rule | Proposed test (numbers are a proposal, owner can change) |
|---|---|---|
| G1 Real records | The story is built from records Drevo already holds. A section with no record behind it is not drawn. Nothing is invented. | Won deal on a car the seller owns (`car_listings.status='sold'`, won lead). At least 2 sections backed by a record (see section 3). |
| G2 Real photos + the seller's own words | No template-only pages (Google treats many near-identical pages as thin content). | At least 3 photos the seller uploaded for this story. One seller-written paragraph, 200+ characters, not copied from the seller's other stories. |
| G3 Enough work was logged | A seller who never logged anything has nothing true to say. | The "at least 2 record-backed sections" count above, from: inspection, preparation, handover steps, delivery. |
| G4 Buyer said yes | The buyer ticks, themselves, on their own link. No tick = no page. | A consent row stamped by the database. Withdrawn = page gone at once. |

Plus a words check on everything the seller types: no 7+ digit run (phone / IC, reuse `src/utils/deliveryCaption.js` `hasNumberRun`) and no claim the records cannot prove ("accident free", "flood free", "mileage verified", "warranty" with no warranty record). A refused word is shown to the seller in plain words.

## 2. Buyer consent flow (the "ask the customer" part)

1. At handover the seller taps "Ask the buyer" on the won deal. Drevo makes a one-time link (token). The seller sends it on WhatsApp: a human presses send, as everywhere else.
2. The buyer opens the link (no account) and sees EXACTLY what would be public: the draft page as it is right now, with a clear list of what is never shown (name, phone, IC, address, price paid, loan details, plate).
3. Three separate ticks, all off by default: (a) "Drevo may publish this story about my car purchase" = the gate; (b) "my face may be in the photos" (optional); (c) "use this sentence I wrote" (optional, the buyer types it, so a testimonial is never invented by the seller or by us).
4. Withdraw at any time from the same link or by telling the seller; the page and its search listing go within minutes (PDPA s.38 pattern, same as the delivery photo wall). The consent text says a copy already shared on social media cannot be recalled.
5. Open call: if the buyer is in front of the seller and has no phone signal, may the seller tick "buyer agreed in person" (how the delivery wall works today, `consent_how`)? Recommendation: no for v1. The buyer's own tick is the point of G4.

Token rule (CLAUDE.md "A share token is a PASSWORD"): the buyer functions are SECURITY DEFINER taking the token as an ARGUMENT, the token is stored hashed and never returned as a column.

## 3. What each section reads (existing records only)

| Section | Source | Shown | Never shown |
|---|---|---|---|
| The car | `car_listings` brand, model, year, variant | yes | price paid, plate, chassis |
| How they found us | lead source + month (`leads.lead_source`) | "Enquiry via WhatsApp, Oct 2026" | name, phone, notes |
| Why this car | the seller's own paragraph (G2) | yes | - |
| Inspection | `stock_units.appraisal` (8 areas, `AppraisalChecklist.jsx`), dealer cars only today | area + grade | internal notes |
| Preparation | cost rows by TYPE and month (`car_costs`) | "Tyres replaced, Oct" | any amount |
| Handover | `post_sale_tasks` steps marked done (`postSaleSteps.js`) | insurance, Puspakom B5, JPJ transfer, road tax, geran, handover | fees paid. `loan_settlement` and `puspakom_b7` are NEVER listed: B7 only exists on financed cars, so showing it would reveal the buyer's loan |
| Delivery | story photos + month | with G4(b) for faces | plate (needs the blur tool from IDEA-47) |
| Buyer's words | buyer-typed sentence from the consent page | only if G4(c) | - |
| Financing | NOT in v1 | - | everything (bank, amount, rate, approval) |

To check before building: a solo seller (Lite/Premium, no dealer) has no `stock_units` row, so Inspection and Preparation may be empty for them. If so G3 is hard for solo sellers and v1 starts with dealers' cars or needs a small "what I did to this car" list for solo sellers. This decides who can use it.

## 4. Infrastructure

New database objects, ONE migration (after midnight, nobody live, queued like the others):
- `seller_stories`: seller_id, dealer_id, lead_id (UNIQUE: one story per deal), listing_id, status (`draft | ready | published | withdrawn`), slug, seller_text, `snapshot` jsonb, published_at, gate_result jsonb.
- `story_consents`: story_id, token_hash, ok_publish, ok_face, ok_quote, buyer_quote, consented_at, withdrawn_at. Written only by definer functions, no direct DML.
- `story_photos`: story_id, path, month. Insert + delete only, no UPDATE, no buyer name / phone / plate column. Files in `car-images/<uid>/stories/`.
- Functions: `story_gate(story_id)` (runs G1-G4, returns which failed), `story_publish(story_id)` (re-runs the gate, then freezes `snapshot`), `story_request_consent(story_id)` (seller), `story_consent_view(token)` + `story_consent_set(token, ...)` (buyer), `story_withdraw`, `get_story(slug)` (public, published + consented only), `get_seller_stories(seller_slug)`.
- The public page reads the frozen `snapshot`, not the live records. Later edits to a car, price or lead can never leak onto a published story.
- Rules in ONE file, `src/utils/storyRules.js` (gate maths, words check), mirrored in SQL, `npm run test:storyrules` checks both say the same (same pattern as `deliveryCaption.js`).
- RLS on, no anon table grants. Anon gets EXECUTE only on `get_story`, `get_seller_stories` and the two token functions; everything else revoked from `public` and `anon`, checked with `has_function_privilege`. `get_advisors` (security) after the migration.

Web:
- Route `/stories/:storySlug` on the dealer's own subdomain (dealer sites only), with a "Stories" section on the dealer home page later and a marketplace-wide `/stories` hub later. It reads the dealer's theme (`--sf-*` variables via `sv()`), Dark default or Light.
- Crawler entry in `api/og.js` (bots never run the SPA), words in `src/config/storiesCopy.js`, sitemap entry in `api/sitemap.js`. No new file in `api/` (Vercel function limit, CLAUDE.md).
- Structured data: Article only. NOT Review/Rating schema: a seller publishing reviews of themselves is not eligible and risks a penalty.
- Internal links out: the seller's page and the `/used-cars/:brand/:model` hub (`modelHubs.js`).
- A withdrawn story returns 404 and drops from the sitemap; the page response is cached only briefly so takedown is fast.
- Seller screens: "Make a story" on the won deal in Sold (Premium `renderSold`, dealer Sold > Handover), an editor with the four gates shown as a checklist that ticks live, a status line (waiting for buyer / ready / live / withdrawn), one-tap unpublish. All strings in `t()` EN + MS (LANG-1).
- Consent page: public, no login, mobile first, EN + MS.

## 5. Build order (each slice is shippable and reversible)

0. Legal read first (CLAUDE.md "verify, never reason from vibes"): search the current PDPA 2010 text and the 2024 amendments on consent for publishing personal data and on withdrawal, and the wording of the consent text. Owner may want a lawyer's eye on the text before the first public story.
1. Migration + `storyRules.js` + tests; probe as anon and as another seller in a rolled-back transaction.
2. Buyer consent page + seller "Ask the buyer".
3. Seller editor + gate checklist (page still not public).
4. Public page + `og.js` + sitemap + takedown test.
5. Screenshots (phone 375 + desktop, with mock data) before it is called done.

## 6. Owner calls needed before slice 1

1. DECIDED: dealers only, no sole salesman.
2. DECIDED with it: dealer cars carry the inspection + cost records. Note the dealer dashboard still has no live users (DASH-TEST), so the first real story needs one onboarded dealer.
3. The numbers in the gate table: 3 photos, 200 characters, 2 backed sections.
4. Buyer-tick only (recommended) or also "agreed in person" by the seller.
5. AI: v1 has none (the page is record facts + the seller's paragraph + the buyer's sentence). A "help me write my paragraph" button can come later through `ai-proxy`, never writing results or repairs.
6. Stories on dealer storefronts (`<sub>.drevo.my`) later: reuse the same `get_story` and a storefront section.
