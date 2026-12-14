# Brand runbook: collect one brand's full specs, exactly the way Proton was done

Use this for ONE brand per run (Perodua, Toyota, Honda, ...). It is the Proton run (2026-12-14) written down as steps,
including what went wrong, so the next brand does not repeat it. Result for Proton: `tools/specs/data/2026-12-14-batch-01.json`
and `tools/specs/reports/proton.md`.

Goal: sellers pick Brand > Model > Trim and the listing's specs fill from it. A wrong figure lands on every listing of that
trim, so accuracy beats coverage. Never guess a name, year or figure. Unknown = `null`, and say why in the report.

## 0. Rules before you start
1. Read `CLAUDE.md`, `tools/specs/README.md`, `SCHEMA.md`, `PROMPT.md` (schema 3.0 is the contract).
2. Brand order = most sold in Malaysia first. Take it from the latest MAA annual sales table (cite the page), write it in
   `tools/specs/BRANDS.md` (brand, status, date, notes) on the first run. Do not assume it. Pick the first brand not done.
3. Work on branch `claude/<brand>-specs-<date>`. Never push staging or main. Never apply a migration or touch the live database.
4. The repo is PUBLIC: no keys, tokens or personal data in any file.
5. Network: only hosts on the environment's allow-list. If a host is blocked, name it and what it would unlock, and ask the
   owner. Do not look for a way around it. Space requests a few seconds apart; on 429 or 403 stop using that site this run.
6. Not allowed: Carlist, Mudah, Carsome filters or listings (their terms ban automated copying). Reading a published news
   article is fine.

## 1. Sources, strongest first (this is the order that worked for Proton)
1. **The brand's own owner's manual PDF, "Technical Data" pages.** This is the only official source of tyre size, engine cc,
   cylinders, kW/Nm, kerb weight per trim, fuel tank. Brand model pages usually show only marketing text and "from" prices.
   - Find the PDF links in the brand's site data feed (Proton: `www.proton.com/umbraco/api/content/getTree?path=/global-content/vehicle-manuals`,
     files on `cms-assets.proton.com/proton-cms-blob/media/<id>/<file>.pdf`). Open the site's JS bundle to find such a feed if the
     page is a single-page app (the model pages had no variant tables).
   - Download one file at a time with a pause, `pdftotext -layout`, then delete the PDF (they are 5-120 MB). Run Python on
     downloaded files with `-I`, in their own directory.
   - Some PDFs come out as shifted text (every character off by a fixed amount, e.g. "3UHIDFH" = "Preface" at +29).
     Decode with the fixed offset, then re-check digits by eye: digits can end up in a different shifted font.
2. **The brand's site data feed / price list** for the trim NAMES exactly as the distributor writes them. Feed text such as
   "key specs" is marketing copy and can be wrong (Proton's feed said "70 kW, 120 Nm, 5-speed manual" on three automatic
   Sagas). Never take a figure from it without a second place.
3. **Launch articles** (Paultan, SoyaCincau, WapCar, Lowyat, Malay Mail) for models no longer sold, and for the power
   figure Malaysia quotes. Open the article. A search-result summary is not a source.
4. **Wikipedia** only for generation years and engine codes.
- If a source blocks bots (Paultan research pages, SoyaCincau and WapCar all returned 403 for Proton), write that in the
  report. Do not cite a page you did not open.

## 2. What to collect, per generation and per trim
Every key in `PROMPT.md`: `name`, years, `engine_cc`, `cylinders`, `aspiration`, `horsepower` (PS), `torque_nm`,
`transmission` (Auto/Manual; CVT/DCT/EV = Auto), `gearbox` text, `drivetrain`, `fuel_type`, `fuel_consumption` (km/L),
`tyre_front`, `tyre_rear`, `body_type`, `doors`, `seats`. Boot size and kerb weight have no column: put them in the trim's
`notes` when a spec sheet states them (no Proton manual stated boot size, so it stayed blank). Fuel tank goes in `notes` too.
- **Trim name** = the trim only, exactly as the distributor writes it, no make or model, same spelling every time
  (Proton: "1.3L Standard MT", "1.5TD Premium"; the manuals say "TGDi", the feed said "TGDI": pick one, say which).
  Paint, sunroof, sticker packs, accessories are not trims.
- **Power** is PS as quoted in Malaysia. If the manual gives kW, convert (kW x 1.36) and say so in `notes`. If the manual's
  net kW and the quoted PS disagree (128 kW net vs 181 PS quoted), use the quoted PS and write both in `notes`.
- **Tyres.** Manuals often list "Type 1 / Type 2" tyre sizes with no mapping to trims. If the table maps them per trim
  (Saga, Persona, Iriz did), fill them. If not, leave `tyre_front` null and put both sizes in `notes`. Do not guess the mapping.
- **Two engines in one manual with no trim mapping** (Saga: 1332 cc and 1299 cc): pick only if a second source for the
  Malaysian car agrees (the Iriz manual gave the same 1332 cc), set confidence `medium`, and write the other in `notes`.
- **Cylinder count missing** from the manual: take it from a sibling manual that lists the same engine, and say so.
- **Trim engine unknown** (S70 2023 manual listed one engine for all four trims): leave power and torque null, `low`.
- `confidence: "high"` only when you opened the page this session, every figure agrees, and engine, cylinders, power and
  front tyre are all filled. High trims get LOCKED on listings. Everything else is `medium` or `low`.
- No money anywhere, not even the words "price", "deposit", "rebate" in notes (the validator rejects them).

## 3. Years and generations
- One object per generation; generations of one model may not overlap (a generation ending 2024 means the next starts 2025).
- A facelift that changes engine or trims is its own generation. Put the start year as the launch year unless the brand names
  it a later model year ("2026 Saga" launched Nov 2025: start 2026). Say the rule you used in `source_note`.
- Never invent an end year. If you must end a generation, end it the year before the next launch and say so.
- Trim `year_from` / `year_to` stay null unless a source gives them.

## 4. Existing data: do not destroy or silently overwrite it
- A 3.0 batch replaces every existing 2.0 batch row of that model. Hand-curated rows in `src/utils/carSpecs.js` (above the
  generated block) always win in the form, and a 3.0 row that overlaps one is "kept for the catalogue, left out of the prefill".
  So a 3.0 batch alone does NOT change what the form fills. That is why Proton needed a second commit.
- Before writing a model, list its current rows in `carSpecs.js` and `tools/specs/data/*.json`.
- Where your sourced figure disagrees with a hand row (cc, cylinders, power, start year), do not overwrite quietly: put both
  values and both sources in the report. Correct the hand row only when the owner says so, then split rows by year where a
  facelift changed the engine (Proton S70, X90, X50, X70). Any row you add or split must keep `yearFrom` unique per model.
- A generation you have no source for: leave it OUT of the batch, list it under `skipped` with the reason. Never fill it from memory.

## 5. Steps
1. Gather: model list from the brand's site; manuals; trim names. Save raw files in the scratchpad, not the repo.
2. Write a small script that builds the JSON batch (keeps source strings in one table). Save to
   `tools/specs/data/<today>-batch-NN.json` (NN = next number for that day).
3. `npm run specs:build`. Read the written/skipped lines, the warnings, the "Trim catalogue (3.0): N generations, N trims, N lockable"
   line and every `gone` line. Fix only mechanical errors (tyre spacing, stray key, a banned word). A figure problem goes
   back to the source, never to a guess.
4. Add models missing from `src/data/carData.js` (names as the brand writes them).
5. Run: `npm run test:specs`, `specs:check`, `test:modelkey`, `test:chassisspec`, `test:chassisdup`, `test:askcar`,
   `test:listingvalues`. Say which you ran and which you did not (full `npm test` / `npm run build` need dependencies).
6. Write `tools/specs/reports/<brand>.md`: summary table (model, generations, trims, still sold new yes/no), where hand rows
   disagree with the manuals, what is not in the batch and why, which trims are lockable, tyre/power caveats.
   Add a "Compare with Drevo's list" (models we lack, spellings that differ) and a "Not sure" list.
7. Update `BRANDS.md`. Commit on the branch with the trailers the repo asks for. Push the branch only.

## 6. Final message (plain English, short, with file:line references)
What was added, what was skipped and why, what disagreed with existing rows, which trims are lockable, what needs the
owner's call, the branch name, the tests you ran, and one line on security (expected: "nothing new, JSON and a report only").
Nothing hidden. If a step failed or was skipped, say so.
