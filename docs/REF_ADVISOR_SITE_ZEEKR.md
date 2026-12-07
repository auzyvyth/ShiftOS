# Reference: a Zeekr brand advisor's personal site (2026-12-05, owner's screen recordings)

Source: two phone recordings the owner shot of one advisor's site (opened inside Threads' in-app browser).
Seen from the OUTSIDE only. We did not open the site, its login, or anything behind it. Public repo: no name,
no photos, no brand logos, no copied wording. We copy the ORGANISATION and the ideas, never his words or media
(same line as PAGE-SITE 3). "Inferred" = guessed from what showed on screen, not known.

## 1. What the site is (structure, in the order a buyer meets it)
Mobile web app, three bottom tabs always on screen (HOME | MODELS | MONTHLY) + a green "Install on phone" pill.
Top bar: brand logo box left, "SA Login" (sales advisor login) right, BM | ENG toggle on every page.

HOME
1. Hero: "Choose a model. Understand every variant." + 1 line of help text.
2. Model cards (one per model): small label ("The all-rounder"), model name, 1-line tagline, "N variants",
   "OTR without insurance, from RM x" + arrow. Selected card has an orange edge.
3. Upcoming models: a white card, "Expression of interest", "Register interest ->". No price, says "to be confirmed".
4. Owner-privilege block (dark): a dated monthly package (1-31 Dec), per model list of what's included
   (charger, road-tax subsidy, free maintenance, extended warranty) each with an RM value, a footnote
   ("first 200 customers only... confirm remaining quota"), and a total RM.
5. Test-drive card: "AVAILABLE TEST-DRIVE MODELS 4 choices" + black "Book Test Drive" button.
6. Collapsed "Application information and disclaimer" row (orange outline, + sign).
7. Footer: advisor name, "Brand Specialist . <branch>", WhatsApp button, Privacy Policy / Notis Privasi, SA login.

MODELS (01 MODELS & VARIANTS)
- Dark hero, model tabs (3 chips), model card, then VARIANT list: name, price, "OTR . RWD/AWD" (selected = orange tint).
- "Official brochure . PDF  Download brochure" bar.
- "Selected variant" dark card: variant name, one-line "sweet spot" blurb, spec grid (battery kWh, power kW,
  torque Nm, 0-100, DC 10-80% time, seats, body size), KEY FEATURES as outlined chips, then 4 stacked buttons:
  View gallery / Compare variants / Estimate monthly (orange, the one main action) / Book test drive.
- "All customer information in one place": list rows, each with a small label + title + arrow: Compare EV
  (Zeekr vs other EVs), Why EV (EV questions), Ownership (Service & maintenance), Full comparison (TCO comparison),
  Next step (Customer consultation).

MONTHLY (04 ESTIMATE)
- "What could your monthly commitment look like?" + "default flat rate is 2.3% per annum and can be changed".
- Inputs: Model & variant (select), Registration type (Individual), Loan margin (70 / 80 / 90 chips),
  Loan tenure (5 / 7 / 9 chips), Flat interest rate (typed, % suffix, "Default 2.3%, change it to match the
  bank's offered rate"), optional ticks: estimated insurance (shows the RM, "estimate only, excluding NCD"),
  extended warranty (Silver / Gold plan).
- Result card (orange, the only loud block): variant name, ESTIMATED INSTALMENT "RM 1,963 /month" (huge), then rows:
  vehicle price, registration fee, inspection & handling, total OTR charges, estimated insurance, extended warranty,
  total calculation price, estimated down payment, estimated loan amount, tenure / flat rate. Fine print below:
  bank decides, insurance uses a flat 3.5% of the price, prices can be changed by "Admin".
- Checked the sums: loan = 90% of 195,175 = 175,658; 175,658 x (1 + 2.3% x 9) / 108 = RM 1,963. So it is FLAT
  rate maths. 2.3% flat over 9 years is about 4.2% EIR, so the same car at "4.2%" on our calculator gives the same number.

BOOK (BOOK A ZEEKR EXPERIENCE)
- One dark card: appointment type (Test drive | consultation | viewing), model / demo vehicle, name, WhatsApp,
  email (optional), date, time, location (the showroom, prefilled), notes, ONE consent tick ("I agree to be contacted
  about this appointment"), orange "Confirm Appointment".

LEARN ("Learn at your own pace")
- Video library: search box, category filter, model filter, "13 videos". Cards: tag line ("Safety . BOTH",
  "Product knowledge . BOTH", "How to . EN"), title, 1-2 line description in BM or EN, model chip, two buttons:
  black "Watch here" + outlined "Ask <advisor>" (opens his WhatsApp). Videos are the brand's / Facebook posts
  ("Open on Facebook"); the advisor does not host them. The BOTH / EN tag = which languages the video has.

Distribution: his Threads bio links to the site (the share sheet showed "WhatsApp" + "Explore Zeekr <site>"). The
site is his main link for TikTok / Threads / Facebook, same job as our /s/<slug> bio link.

## 2. Look
- Two surfaces only: warm off-white page + near-black cards, brand orange on ONE thing per screen (main button,
  selected state, result card). Black buttons for secondary actions, outlined for tertiary.
- Type: big plain sans for headings (sentence case, no all-caps), tiny spaced orange labels above headings
  ("01 MODELS & VARIANTS", "MONTHLY ESTIMATE"). Numbers big and bold.
- Cards: 16-20px radius, thin borders on white, no shadows. Dark cards have a faint orange glow in a corner.
- Sticky bottom bar with 3 tabs + install pill. Each section has a numbered eyebrow (01, 04) and a back link "Home".
- Every product page ends on the same advisor card, so the buyer always sees who to call.

## 3. Infrastructure (inferred, not known)
- Hosted on a "chatgpt.site" address (a ChatGPT-built static site host), no own domain, no real backend visible.
  Inferred: static pages + a form that sends the booking somewhere (his WhatsApp / a sheet), and an "Admin"
  who edits prices, specs, colours, stock and warranty text (the fine print says "can be updated by Admin").
- "SA Login" = a login for sales advisors. Whether it is a CRM, a price editor, or just a leads list: UNKNOWN.
  The owner has not seen it. Do not guess; ask him if he will show it.
- Installable web app ("Install on phone"), BM | ENG switch, Privacy Policy / Notis Privasi page (PDPA).
- Data is a price list by variant: price, drivetrain, battery, kW, torque, 0-100, charge time, seats, size, features,
  a brochure PDF per model, and a dated monthly package. Maintained by hand.

## 4. Against Drevo (what we already have, what is missing)
| His piece | Drevo today | Gap |
|---|---|---|
| Model cards + variant list + spec grid | `ModelPicker.jsx` configurator (brand tabs, models, variants, specs, price, colour) | No "N variants / from RM" on the card row; no key-feature chips |
| Variant "what it adds" | `variantExtras` in `liveMaths.js` (Live only) | Not shown on the page configurator |
| Monthly estimate | `PageCalculator.jsx` + `financing.js` (EIR, "bank decides") + `motorInsurance.js` | He shows the whole cost build-up (reg fee, inspection, total OTR, down payment, loan) in one result card; ours shows fewer rows. Do NOT copy flat rate |
| Loan margin 70/80/90 | Deposit % chips | Same idea, different words; keep ours |
| Book test drive | `api/booking.js` + "book" section (PAGE-SITE 3) | He has appointment TYPE (test drive / consultation / viewing) and model picker in one form |
| Upcoming models + Register interest | none | New: needs a lead source value + an `upcoming` flag on the model |
| Monthly owner-privilege package | seller's own "Offer" line in Live only | New: seller types a dated offer; never the brand's promo as a fact |
| Video library by category/model | none | New, and the most work: needs a place to hold links, never host brand videos |
| Brochure PDF | none | Skip unless the owner has the brand's written permission to host it (Copyright Act 1987 s.36) |
| Sticky bottom tabs | none on `/s/<slug>` | New, front-end only |
| BM / ENG toggle | page copy is per seller; app i18n exists | Page-level toggle would be new |
| "Ask <advisor>" per content card | `sellerWaUrl` -> `/api/wa` (CDP-3) | Same pattern, just on more cards |
| Install on phone | `InstallPrompt.jsx` | Exists |
| Advisor card on every section | name card on `/s/<slug>` | Make it repeat at the end of each section |

## 5. Do-not-copy list
- Brand logos, brochure files, videos, spec wording, photos, the advisor's name or texts.
- Flat-rate maths (HP-EIR rule). Keep EIR, label estimates, "the bank decides".
- A brand promo shown as fact ("first 200 customers"): we can't check it and it expires. Seller types their own, with an end date.
- "Authorised" / "official" wording: nothing checks brand employment (NEWCAR-1).
- Unverified claims in the fine print.

## 6. Options to build, smallest first (owner picks)
1. Sticky bottom bar on `/s/<slug>` (Home | Models | Monthly + Install). Front-end only.
2. Model card row: "N variants . from RM x" + key-feature chips from specs. Front-end only.
3. Calculator result card: full cost build-up rows from numbers we already hold (price, down payment, loan, tenure, rate); no invented fees.
4. Booking form: appointment type + model in one form (reuse `api/booking.js`; check what it accepts first).
5. "Register interest" for upcoming models (DB change, after midnight).
6. Seller's dated monthly offer block.
7. Video / topic library (links only; own design pass first).
