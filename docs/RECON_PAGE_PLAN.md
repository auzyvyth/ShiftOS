# Recon mini page (RECON-PAGE, owner 2026-12-04) - scope of the seller's settings

Status: P0 BUILT (2026-12-04, ledger list from existing fields, no DB). P1 + P2 not built, no migration written. Mock (fake grades, real public cars) was reviewed
by the owner: ruled "ledger" look, no cards, photos are the only shaped objects, hairlines separate rows
and columns, picked state = solid ink. Brand (new-car) pages keep today's design.

## The goal in one line
A recon seller can change every WORD on their recon blocks, in English or Bahasa Malaysia, and see it on
the real page before saving. They cannot change what the page is allowed to claim.

## What the seller sees (Premium Settings > Your page > "Recon page" card)
Shown only to a seller who has at least one recon car (`is_recon`), so no new column. Phone first.
1. **Page words in: English | Bahasa Malaysia.** One switch. It swaps every default below. A line the
   seller typed always wins over the default, in both languages.
2. **Words on your page** (each line shows its default as the placeholder, a counter, and "Reset"):
   - Stock section: small label (24), heading (40), one line under it (160)
   - Column names: Grade / Mileage / Origin (12 each), e.g. Gred / Jarak / Asal
   - Status words: Ready stock / Incoming (14 each). The colour stays tied to the STATE, not the words.
   - "What is in the price": label (24), heading (40), one line (160)
   - Closing line + button text (40 each)
3. **What is in your price** (the ruled list): rows of what (40) / answer (24, e.g. Included) / small
   note (120). 8 rows max, add, delete, move. "Use starters" fills Duty, SST, Registration, Warranty,
   Auction sheet; nothing shows until saved (same as steps and handover today).
4. **Buying steps, Handover, Questions** reuse the EXISTING editors (`steps`, `handover`, `faq`). New:
   a "Use recon starters" button with EN + BM wording. No second editor for the same thing.
5. **Section order and on/off** reuse the existing list; two rows are added (Recon stock, What is in the price).
6. **Live preview**: the existing frame of the real page (`PagePreviewFrame`, HERO-PREVIEW) is extended to
   carry the unsaved words, so what they see is what buyers get. No hand-drawn copy.

## What the seller can NOT change (and why)
- The line "As stated by the seller. Drevo has not checked it." under grade, mileage and the price list.
  Fixed, not an input. It is the page's protection under the Consumer Protection Act 1999 (false
  representation) and matches the existing Rankings rule. A page that can delete it can mislead.
- No phone number in any line (CDP-3): a run of 7+ digits is refused, same helper as today (`hasNumberRun`).
- No word that borrows Drevo's authority: `verified`, `certified`, `authorised`, `official`, or `drevo` next
  to approved/checked. Only `is_verified` may read "verified" on a public page. Same idea as `nickname.js`.
- Status colours, hairlines, tap sizes, the red main button, the page colour pick (already theirs).
- What the seller claims about a car ("original mileage", "no accident") is their own claim, shown under
  the fixed line. Drevo does not write or check it.

## Where it is stored (no new table)
`profiles.page_site` jsonb, written only by `set_my_page_site`. New keys:
```
recon: { lang: 'en'|'ms', copy: { stockEyebrow, stockTitle, stockSub, colGrade, colMileage, colOrigin,
         stReady, stIncoming, priceEyebrow, priceTitle, priceSub, ctaLine, ctaButton },
         price: [{ t, v, d? }] }
```
Default = key absent. `cleanSite` drops anything invalid on read, so a bad value never breaks the page.
Two new section ids: `stock`, `price` (added to `SITE_SECTIONS`, `SECTION_SPAN`, `SECTION_LABEL`).
Rules live in `src/utils/pageSite.js`; defaults + BM text in `src/config/reconPageCopy.js` (shared with
`api/og.js` if the crawler page renders these blocks).

## GOTCHA that makes this a gated release (found by reading the live DB)
`_page_site_ok` (live) rejects any `order` longer than 9 and any section id not in its list of nine.
`cleanSite` APPENDS new ids to every saved order, so shipping `stock` + `price` before the SQL changes
makes EVERY Premium seller's save fail with `page_site_invalid`. Same trap as DB_PHASE_B. So:
- One migration `CREATE OR REPLACE _page_site_ok` (same signature, so it replaces, no overload): two
  new ids, order cap 11, and the length + 7-digit checks for `recon.copy` and `recon.price`.
  The DB ignores unknown keys, so without these checks free text in `recon` would skip the phone rule.
- JS side behind one constant `DB_RECON_SITE = false`; flip it the night the migration is applied, in
  the same release. A test compares the closed gate with the old function and the open gate with the new.
- DDL only after midnight MYT with nobody live, per the migration rules. After it: list overloads
  (`select oid::regprocedure from pg_proc where proname='_page_site_ok'`), probe a save as a seller and
  as anon, run `get_advisors` (security).

## Not wording, separate work (needs the car form + the public view)
Grade, origin, Ready/Incoming, Registered/Unregistered and the auction sheet are CAR facts, asked once in
the car form (QuickSteps `askOptional`), not page settings. New `car_listings` columns need a
`public_car_listings` DROP + CREATE (and `get_salesman_featured_listings` around it): batch every column
into ONE migration. The auction sheet shows a chassis number: decide blur-or-private before any upload.
Until these exist the card shows only the fields already stored (grade, origin).

## Phases
- **P0 (no DB):** ruled card + ledger from existing fields; fixed seller-claim line; EN + BM defaults.
- **P1 (one migration, after midnight):** the Recon page card, two sections, preview, gate flip.
- **P2 (one migration):** car fields + form questions + auction sheet (blur decision first).

## Rules for the build
- Every string the seller sees in the editor goes through `t()` into BOTH `en.json` and `ms.json` (LANG-1).
  The page's default words are the seller-facing EN/BM pair in `reconPageCopy.js`.
- Tests: extend `npm run test:pagesite` (limits, banned words, 7+ digits, order cap, gate).
- Add a row to `docs/FEATURES.md` in the same commit; screenshots at 375px + desktop, light + dark.

## Open owner calls
1. Is "verified / certified / official" refused outright in these lines (recommended)?
2. Is the language switch per page (recommended) or per line?
3. Does a seller with brands AND recon get one Recon block under the brand tabs (recommended)?
4. Auction sheet: blur the chassis number, or keep the sheet private and show only "Provided"?
5. Show who imported the car (AP holder)? Needs a legal read of MITI rules first; not in P1.
